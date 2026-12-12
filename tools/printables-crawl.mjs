// printables-crawl.mjs — CDP crawler for Printables (chromium @127.0.0.1:9222, Vilda's logged-in profile).
// Usage: node printables-crawl.mjs <mode> [args]
//   list <pageUrl> [maxScrolls]  → extract model cards {id, slug, title, likes, dl}
//   detail <modelUrl>            → extract {title, author, license, updated, desc, tags, photos[], files[{name,size,url}]}
//   cookies                      → dump relevant printables cookies as JSON (for server-side downloads)
import fs from 'fs';

const BROWSER_WS = (() => {
  const v = JSON.parse(fs.readFileSync('/tmp/printables-ver.json', 'utf8'));
  return v.webSocketDebuggerUrl;
})();
const WAIT = (ms) => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) { this.wsUrl = wsUrl; this.ctr = 0; this.pending = new Map(); this.evHandlers = []; }
  async attach(targetId) {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = (e) => rej(new Error('ws error')); });
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) { const { res, rej } = this.pending.get(m.id); this.pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
      else if (m.method) this.evHandlers.forEach(f => f(m));
    };
    if (targetId) {
      const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
      this.sessionId = sessionId;
    }
    // keep-alive
    this.ping = setInterval(() => { try { this.ws.send(JSON.stringify({ method: 'PING' })); } catch {} }, 20000);
  }
  send(method, params = {}) {
    const id = ++this.ctr;
    const msg = { id, method, params };
    if (this.sessionId) msg.sessionId = this.sessionId;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify(msg));
    });
  }
}

const NAV = async (c, url) => {
  await c.send('Page.enable');
  const loadDone = new Promise((res) => {
    c.evHandlers.push((m) => { if (m.method === 'Page.loadEventFired') res(); });
  });
  await c.send('Page.navigate', { url });
  await Promise.race([loadDone, WAIT(20000)]);
  await WAIT(2500);
};

const EVAL = (c, expr) => c.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  .then(r => r.result.value);

const EXTRACT_CARDS = `
(() => {
  const out = [];
  document.querySelectorAll('a[href*="/model/"]').forEach(a => {
    const m = a.getAttribute('href').match(/\\/model\\/(\\d+)-([a-z0-9-]+)/i);
    if (!m) return;
    out.push({ id: m[1], slug: m[2], href: 'https://www.printables.com' + a.getAttribute('href'), txt: (a.textContent || '').trim().slice(0, 80) });
  });
  return out;
})()`;

async function modeList(pageUrl, maxScrolls = 15) {
  const c = new CDP(BROWSER_WS);
  await c.attach();
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  await c.attach(targetId);
  await NAV(c, pageUrl);
  const seen = new Map();
  for (let i = 0; i < maxScrolls; i++) {
    await EVAL(c, 'window.scrollBy(0, 2000); 1');
    await WAIT(1200);
    const cards = await EVAL(c, EXTRACT_CARDS) || [];
    for (const k of cards) if (!seen.has(k.id)) seen.set(k.id, k);
    process.stderr.write(`scroll ${i + 1}: ${seen.size} cards\n`);
  }
  const ids = new Set();
  const rows = [];
  for (const [id, k] of seen) {
    if (ids.has(id)) continue; ids.add(id);
    rows.push(k);
  }
  console.log(JSON.stringify(rows, null, 1));
  await c.send('Target.closeTarget', { targetId });
  process.exit(0);
}

async function modeDetail(modelUrl) {
  const c = new CDP(BROWSER_WS);
  await c.attach();
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  await c.attach(targetId);
  await NAV(c, modelUrl);
  const data = await EVAL(c, `
(() => {
  const $title = document.querySelector('#print-detail-view-title, h1');
  const author = document.querySelector('a[href*="/@"]');
  const license = Array.from(document.querySelectorAll('a,span')).map(e=>e.textContent.trim()).find(t => /^(CC0|CC BY|MIT|Licence|License)/i.test(t) && t.length < 60);
  const updated = Array.from(document.querySelectorAll('time')).map(t => t.getAttribute('datetime')).filter(Boolean)[0] || null;
  const desc = Array.from(document.querySelectorAll('.print-model-description, [class*="description"]')).map(e => e.textContent.trim()).join('\\n').slice(0, 1200);
  const photos = Array.from(document.querySelectorAll('img[src*="media.printables.com"]')).map(i => ({src: i.src, alt: (i.alt||'').slice(0,60)})).slice(0, 24);
  // model JSON state (Vue/Next) with files:
  let state = null;
  for (const s of document.scripts) {
    const t = s.textContent || '';
    if (t.includes('"files"') && t.includes('.stl')) {
      const m = t.match(/\\{.*"files".*\\}/s);
      if (m) { try { state = m[0].slice(0, 200000); break; } catch {} }
    }
  }
  return { title: $title ? $title.textContent.trim() : null, url: location.href, author: author ? { name: author.textContent.trim(), href: author.getAttribute('href') } : null, license: license || null, updated, desc, photos, stateProbe: state ? state.slice(0, 3000) : null };
})()`);
  // files via internal API endpoint used by page? try direct: __INITIAL_STATE__
  const filesJson = await EVAL(c, `
(() => {
  const sc = Array.from(document.scripts).map(s => s.textContent || '').join('');
  const out = [];
  const rx = /"(?:gcode|url|file)\\??"\\s*:\\s*"([^"]*(?:download|api\\.printables)[^"]*)"/g;
  let m; while ((m = rx.exec(sc)) && out.length < 40) out.push(m[1]);
  return out;
})()`);
  console.log(JSON.stringify({ ...data, apiHints: filesJson }, null, 1));
  await c.send('Target.closeTarget', { targetId });
  process.exit(0);
}

async function modeCookies() {
  const c = new CDP(BROWSER_WS);
  await c.attach();
  const params = c.sessionId ? { urls: ['https://printables.com', 'https://www.printables.com', 'https://media.printables.com'] } : {};
  const { cookies } = await c.send('Storage.getCookies', params);
  console.log(JSON.stringify(cookies, null, 1));
  process.exit(0);
}

const [mode, arg1, arg2] = process.argv.slice(2);
if (!BROWSER_WS) { console.error('no /tmp/printables-ver.json'); process.exit(1); }
if (mode === 'list') await modeList(arg1, Number(arg2) || 15);
else if (mode === 'detail') await modeDetail(arg1);
else if (mode === 'cookies') await modeCookies();
else { console.error('usage: list <url> | detail <modelUrl> | cookies'); process.exit(1); }
