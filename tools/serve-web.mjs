#!/usr/bin/env node
// serve-web.mjs — Lightweight local dev server for web/ (serves .php as HTML locally without needing PHP).
// Usage: node tools/serve-web.mjs [port]

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(__dirname, '..');
const WEB_DIR = path.resolve(__dirname, '..', 'web');
const PORT = Number(process.argv[2]) || 8080;

function getLocalBuildInfoHtml() {
  let lecoPart = '';
  try {
    const vPath = path.join(WEB_DIR, 'js', 'leco-core', 'VERSION.json');
    if (fs.existsSync(vPath)) {
      const m = JSON.parse(fs.readFileSync(vPath, 'utf8'));
      const lr = m.ahead > 0 ? `${m.release}+${m.ahead}` : (m.release || 'dev');
      const ls = m.shortCommit ? ` (<code>${m.shortCommit}</code>)` : '';
      lecoPart = ` · leco-core ${lr}${ls}`;
    }
  } catch (_) { /* ignore */ }
  try {
    const desc = execFileSync('git', ['describe', '--tags', '--long', '--always'], { cwd: REPO_DIR, encoding: 'utf8' }).trim();
    const m = desc.match(/^(.+)-(\d+)-g([0-9a-f]+)$/);
    const rel = m ? (Number(m[2]) > 0 ? `${m[1]}+${m[2]}` : m[1]) : 'dev';
    const sha = m ? m[3] : (desc || 'dev');
    return `Release ${rel} · build <code>${sha}</code>${lecoPart} (lokální vývoj)`;
  } catch (_) {
    return `Release dev${lecoPart} · lokální vývoj`;
  }
}
const LOCAL_BUILD_INFO = getLocalBuildInfoHtml();
const LOCAL_BUILD_INFO_PLAIN = LOCAL_BUILD_INFO.replace(/<[^>]+>/g, '');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.php':  'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg':  'image/svg+xml; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.stl':  'application/octet-stream',
  '.wasm': 'application/wasm',
};

const server = http.createServer((req, res) => {
  const urlPath = new URL(req.url, `http://127.0.0.1:${PORT}`).pathname;
  let rel = urlPath === '/' ? '/index.php' : urlPath;
  const full = path.resolve(WEB_DIR, '.' + decodeURIComponent(rel));
  if (!full.startsWith(WEB_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found: ' + rel);
    return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  if (ext === '.php') {
    const html = fs.readFileSync(full, 'utf8')
      .replace(/^<\?php[\s\S]*?\?>\s*/m, '')
      .replaceAll('__ROP_BUILD_INFO_PLAIN__', LOCAL_BUILD_INFO_PLAIN)
      .replaceAll('__ROP_BUILD_INFO__', LOCAL_BUILD_INFO);
    res.end(html);
  } else {
    fs.createReadStream(full).pipe(res);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ŘOP2STL lokální server běží na http://127.0.0.1:${PORT}/index.php`);
  console.log(`Karta A-180: http://127.0.0.1:${PORT}/objekt.php?id=lo-vz-37-a`);
});
