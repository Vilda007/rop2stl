// printables-batch.mjs — batch: detail extraction + download clicks + URL capture for Printables models.
// Usage: node printables-batch.mjs <outDir> <urlList-file>
// Output: <outDir>/<id>.detail.json → { title, author, license, updated, desc, photos[urls], downloads: [{url, filename}] }
// Browser downloads land in /home/vildadmin/printables-dl (allowAndName).
import fs from 'fs';
import path from 'path';

const BWS = JSON.parse(fs.readFileSync('/tmp/printables-ver.json', 'utf8')).webSocketDebuggerUrl;
const WAIT = (ms) => new Promise(r => setTimeout(r, ms));
const [outDir, listFile] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });

class CDP {
  constructor() { this.ctr = 0; this.pending = new Map(); this.ev = []; this.sessionId = null; }
  async attach(targetId) {
    this.ws = new WebSocket(BWS);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('ws error')); });
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
      else if (m.method) this.ev.forEach(f => f(m));
    };
    if (targetId) { const s = await this.send('Target.attachToTarget', { targetId, flatten: true }); this.sessionId = s.sessionId; }
  }
  send(method, params = {}) {
    const id = ++this.ctr; const msg = { id, method, params };
    if (this.sessionId) msg.sessionId = this.sessionId;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify(msg)); });
  }
}

const browser = new CDP();
await browser.attach();
await browser.send('Target.setDiscoverTargets', { discover: true });
const downloads = []; // {url, filename, guid}
browser.ev.push((m) => {
  if (m.method === 'Browser.downloadWillBegin') downloads.push({ url: m.params.url, filename: m.params.suggestedFilename, guid: m.params.guid });
});
await browser.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: '/home/vildadmin/printables-dl', eventsEnabled: true });

const urls = fs.readFileSync(listFile, 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
console.error(`batch: ${urls.length} models`);
for (const mu of urls) {
  const id = (mu.match(/\/model\/(\d+)-?/) || [])[1] || mu.slice(-20);
  const already = fs.existsSync(path.join(outDir, id + '.detail.json'));
  const c = new CDP(); await c.attach();
  let result = null;
  try {
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    await c.attach(targetId);
    await c.send('Page.enable');
    await c.send('Page.navigate', { url: mu });
    await WAIT(3600);
    for (let i = 0; i < 14; i++) { await c.send('Runtime.evaluate', { expression: 'window.scrollBy(0,1400);1' }); await WAIT(300); }
    // trigger all download buttons (click, brief pause between)
    const dlBtns = await c.send('Runtime.evaluate', {
      expression: `(() => { const bs = Array.from(document.querySelectorAll('button,a')).filter(b => /download/i.test(b.textContent) && b.offsetParent); return bs.length; })()`,
      returnByValue: true,
    });
    for (let k = 0; k < Math.min(dlBtns.result?.value || 0, 6); k++) {
      await c.send('Runtime.evaluate', {
        expression: `(() => { const bs = Array.from(document.querySelectorAll('button,a')).filter(b => /download/i.test(b.textContent) && b.offsetParent); if (bs[0]) { bs[0].click(); return 1; } return 0; })()`,
        returnByValue: true,
      }).catch(() => {});
      await WAIT(1400);
      // close possible format menu: press Escape
      await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }).catch(() => {});
      await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }).catch(() => {});
      await WAIT(500);
    }
    const ev = await EVALWAIT(c, WAIT);
    result = ev;
    await c.send('Target.closeTarget', { targetId }).catch(() => {});
  } catch (e) { result = { error: String(e).slice(0, 200) }; }
  fs.writeFileSync(path.join(outDir, id + '.detail.json'), JSON.stringify({ url: mu, ...result, dlCaptures: downloads.filter(d => !d._used), _ts: Date.now() }, null, 1));
  downloads.forEach(d => d._used = true);
  console.error(`done ${id}: lic=${result?.license || '-'} photos=${result?.photos?.length || 0} dl=${downloads.filter(d => d._used && d.url.includes(id)).length} already=${already}`);
  await WAIT(800);
}

async function EVALWAIT(c, WAIT) {
  return (await c.send('Runtime.evaluate', {
    awaitPromise: true, returnByValue: true,
    expression: `(() => {
      const t = document.querySelector('#print-detail-view-title, h1');
      const author = document.querySelector('a[href*="/@"]');
      const licSel = Array.from(document.querySelectorAll('a[href*="creativecommons.org"], img[alt*="CC"]')).map(e => e.getAttribute('href') || e.getAttribute('alt')).filter(Boolean)[0] || null;
      const updated = Array.from(document.querySelectorAll('time')).map(t => t.getAttribute('datetime')).filter(Boolean)[0] || null;
      const descEl = Array.from(document.querySelectorAll('h2')).find(h => /description/i.test(h.textContent));
      let desc = '';
      if (descEl) { let n = descEl.nextElementSibling, hops = 0; while (n && hops < 4 && n.tagName !== 'H2') { desc += (n.textContent || '').trim() + '\\n'; n = n.nextElementSibling; hops++; } }
      const photos = Array.from(document.querySelectorAll('img[src*="media.printables.com"]')).map(i => i.src).filter((v, i, a) => a.indexOf(v) === i).slice(0, 20);
      const likes = Array.from(document.querySelectorAll('*')).find && null;
      return { title: t ? t.textContent.trim() : null, author: author ? { name: (author.textContent || '').trim().slice(0, 60), href: author.getAttribute('href') } : null, license: licSel, updated, desc: desc.slice(0, 1500), photos };
    })()`,
  })).result.value;
}
process.exit(0);
