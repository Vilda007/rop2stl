// printables-download.mjs — trusted-click batch downloader for Printables /files pages.
// Usage: node printables-download.mjs <urlListFile> <outRoot>
// Clicks [data-testid=download-all-model] on each /files page via Input.dispatchMouseEvent (trusted).
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const BWS = JSON.parse(fs.readFileSync('/tmp/printables-ver.json', 'utf8')).webSocketDebuggerUrl;
const WAIT = (ms) => new Promise(r => setTimeout(r, ms));
const [listFile, outRoot] = process.argv.slice(2);
fs.mkdirSync(outRoot, { recursive: true });

class CDP {
  constructor() { this.ctr = 0; this.pending = new Map(); this.ev = []; this.sessionId = null; }
  async attach(targetId) {
    this.ws = new WebSocket(BWS);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('ws error')); });
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
      else if (m.method) this.ev.push(m);
    };
    if (targetId) { const s = await this.send('Target.attachToTarget', { targetId, flatten: true }); this.sessionId = s.sessionId; }
  }
  send(method, params = {}) {
    const id = ++this.ctr; const msg = { id, method, params };
    if (this.sessionId) msg.sessionId = this.sessionId;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify(msg)); });
  }
}

function dlDirSnapshot() {
  try { return execSync(`stat -c "%n|%s|%Y" /home/vildadmin/printables-dl/* 2>/dev/null`).toString().trim().split('\n').filter(Boolean).map(l => l.split('|')); } catch { return []; }
}

const browser = new CDP(); await browser.attach();
await browser.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: '/home/vildadmin/printables-dl', eventsEnabled: true });

const urls = fs.readFileSync(listFile, 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
console.error(`downloader: ${urls.length} models`);
let seq = 0;
for (const mu of urls) {
  const id = (mu.match(/\/model\/(\d+-?)?/)[0] || '').replace('/model/', '').replace(/-$/, '') || String(++seq);
  const mnum = (mu.match(/\/model\/(\d+)/) || [])[1];
  const outPerModel = path.join(outRoot, mnum || id);
  if (fs.existsSync(outPerModel) && fs.readdirSync(outPerModel).length) { console.error(`skip ${mnum}: done`); continue; }
  fs.mkdirSync(outPerModel, { recursive: true });
  try {
    const before = new Set(dlDirSnapshot().map(s => s[0]));
    const c = new CDP(); await c.attach();
    const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
    await c.attach(targetId);
    await c.send('Page.enable');
    await c.send('Page.navigate', { url: mu + '/files' });
    await WAIT(4200);
    // scroll to make button render + get rect
    let clicked = false;
    let rr = null;
    for (let p = 0; p < 6; p++) {
      rr = (await c.send('Runtime.evaluate', {
        expression: `(()=>{const b=document.querySelector('[data-testid="download-all-model"]');if(!b)return null;const r=b.getBoundingClientRect();return r.height>0?{x:r.x+r.width/2,y:r.y+r.height/2,txt:(b.textContent||'').trim().slice(0,40)}:null;})()`,
        returnByValue: true,
      })).result?.value;
      if (rr) {
        c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rr.x, y: rr.y }).catch(() => {});
        await WAIT(150);
        await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rr.x, y: rr.y, button: 'left', buttons: 1, clickCount: 1 }).catch(() => {});
        await WAIT(100);
        await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rr.x, y: rr.y, button: 'left', buttons: 0, clickCount: 1 }).catch(() => {});
        clicked = true; break;
      }
      await c.send('Runtime.evaluate', { expression: 'window.scrollBy(0, 1300);1' }).catch(() => {});
      await WAIT(500);
    }
    console.error(`${mnum}: click=${clicked} txt=${rr ? rr.txt : '(none)'}`);
    // wait for stable new file (up to 45 s)
    let got = null;
    for (let t = 0; t < 18 && !got; t++) {
      await WAIT(2500);
      const snap = dlDirSnapshot();
      const nu = snap.filter(s => !before.has(s[0]) && Number(s[1]) > 0);
      if (nu.length) got = nu[0];
    }
    if (!got && clicked) { // fallback: wait for any nonzero new file regardless
      for (let t = 0; t < 10 && !got; t++) { await WAIT(3000); const snap = dlDirSnapshot(); const nu = snap.filter(s => !before.has(s[0]) && Number(s[1]) > 0); if (nu.length) got = nu[0]; }
    }
    if (got) {
      execSync(`mv "${got[0]}" "${outPerModel}/all-files${path.extname(got[1]) || '.zip'}"`);
      fs.writeFileSync(path.join(outPerModel, 'source.txt'), mu + '\n');
      execSync(`rm -f /home/vildadmin/printables-dl/${got[0].split('/').pop()}.crdownload 2>/dev/null`);
      console.error(`  saved ${got[1]} (${got[2]} B)`);
    } else console.error(`  NO DOWNLOAD`);
    await c.send('Target.closeTarget', { targetId }).catch(() => {});
  } catch (e) { console.error(`${mnum} ERR`, String(e).slice(0, 150)); }
  await WAIT(600);
}
process.exit(0);
