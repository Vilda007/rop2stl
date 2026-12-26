#!/usr/bin/env node
/**
 * qa-viewer.mjs — automated checks that the 3D viewer of ŘOP2STL actually works.
 *
 * Motivation: GitHub issue #3 ("vizualizace nefunguje") — a dynamic module import
 * failure surfaced to users as "Nepodařilo se spustit 3D prohlížeč: Failed to fetch
 * dynamically imported module". These checks catch that class of breakage BEFORE
 * deploys (static/module-graph/local-runtime) and on the live site (--live).
 *
 * Usage:
 *   node tools/qa-viewer.mjs            # static + local runtime (php -S + headless chromium)
 *   node tools/qa-viewer.mjs --live     # same checks against the live site
 *   node tools/qa-viewer.mjs --no-browser  # static + module-graph only (fast)
 *
 * Exit code 0 = all pass; 1 = at least one FAIL.
 */

import { readFileSync, readdirSync, statSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync, spawn, execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import vm from 'node:vm';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(REPO_ROOT, 'web');
const LIVE_BASE = 'https://klepeto.kuzelovi.cz/rop';
const FALLBACK_TEXT = 'Nepodařilo se spustit 3D prohlížeč';
const ERR_MARKS = /Fatal error|Parse error|Warning<|PHP Warning|Notice</;

const results = [];
const ok = (name) => results.push(['PASS', name]);
const fail = (name, detail) => results.push(['FAIL', name + (detail ? ` — ${detail}` : '')]);
const exitCode = () => results.some(([s]) => s === 'FAIL') ? 1 : 0;

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. STATIC — PHP lint
// ---------------------------------------------------------------------------
function phpFiles() { return walk(WEB).filter(f => f.endsWith('.php')); }

function checkPhpLint() {
  if (!canRunPhp()) {
    if (process.env.CI) {
      fail('php-lint', 'php není v PATH (v CI je povinné)');
    } else {
      console.log('  SKIP php-lint (php není v PATH)');
    }
    return;
  }
  let bad = 0;
  for (const f of phpFiles()) {
    try {
      execFileSync('php', ['-l', f], { stdio: 'pipe' });
    } catch (e) {
      bad++;
      fail('php-lint', `${path.relative(WEB, f)}: ${String(e.stderr || e.message).trim().slice(0, 160)}`);
    }
  }
  if (bad === 0) ok(`php-lint (${phpFiles().length} files)`);
}

function canRunPhp() {
  try {
    execFileSync('php', ['-v'], { stdio: 'pipe' });
    return true;
  } catch (e) {
    if (e && e.code === 'ENOENT') return false;
    return true;
  }
}

// ---------------------------------------------------------------------------
// 1b. STATIC — no hand-bumped cache-buster timestamps (merge-conflict plague)
// ---------------------------------------------------------------------------
// Sources must use the neutral token ?v=LATEST everywhere; a deploy stamp is
// substituted in tools/deploy-ftp.py. Handwritten ?v=<timestamp> made every
// PR that touched import lines conflict with every other branch (PR #5 note).
function checkVersionTokens() {
  const re = /\?v=\d{6,}/;
  const files = walk(WEB).filter(f => /\.(js|php|html|css)$/.test(f));
  const bad = [];
  for (const f of files) {
    try {
      if (re.test(readFileSync(f, 'utf8'))) bad.push(path.relative(WEB, f));
    } catch { /* unreadable/binary — not in this filter, ignore */ }
  }
  if (bad.length) {
    fail('version-tokens', `hand-bumped ?v=<timestamp> in ${bad.length} files — use ?v=LATEST (deploy-ftp.py stamps it): ${bad.join(', ').slice(0, 300)}`);
  } else {
    ok(`version-tokens (?v=LATEST everywhere, ${files.length} files)`);
  }
}

// ---------------------------------------------------------------------------
// 2. STATIC — every JS module parses (ESM syntax, no execution)
// ---------------------------------------------------------------------------
async function checkJsSyntax() {
  const files = walk(path.join(WEB, 'js')).filter(f => f.endsWith('.js'));
  let bad = 0;
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    try {
      await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
    } catch (e) {
      // In node the browser env + bare imports ('three') cannot resolve — those are
      // EXPECTED failures AFTER a successful syntax parse. Only SyntaxError means the
      // file itself does not parse. Top-level DOM/ReferenceErrors = parse OK too.
      if (e instanceof SyntaxError) {
        bad++;
        fail('js-syntax', `${path.relative(WEB, f)}: ${String(e.message).slice(0, 160)}`);
      }
    }
  }
  if (bad === 0) ok(`js-syntax (${files.length} modules parse as ESM)`);
}

// ---------------------------------------------------------------------------
// 3. STATIC — module-graph integrity: every `...js?v=STAMP` reference resolves to a file
// ---------------------------------------------------------------------------
async function checkModuleGraph(base = WEB, label = 'repo') {
  const files = [
    ...walk(base).filter(f => /\.php$|\.html$/.test(f)),
    ...walk(path.join(base, 'js')).filter(f => f.endsWith('.js')),
  ];
  let refs = 0, bad = 0;
  const checked = new Set();
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const dir = path.dirname(f);
    // matches: from '...js?v=...' , import('...js?...') , <script src="...js?...">
    const re = /['"(]((?:\.?\/|https?:\/\/[^'")]+)\/[\w./-]+\.js(?:\?v=([\w-]+))?)/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      refs++;
      let ref = m[1].split('?')[0];
      if (ref.startsWith('http')) {
        // External CDN references — verify availability online (with small cache).
        if (!checked.has(ref)) {
          checked.add(ref);
          let okFetch = false, lastErr = '';
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const r = await fetch(ref, { method: 'GET', signal: AbortSignal.timeout(8000) });
              if (r.status < 400) { okFetch = true; break; }
              lastErr = `HTTP ${r.status} (CDN?)`;
            } catch (e) {
              lastErr = String(e).slice(0, 80);
            }
          }
          if (!okFetch) { bad++; fail('module-graph', `externí ref ${ref} → ${lastErr}`); }
        }
        continue;
      }
      const target = path.resolve(dir, ref);
      if (!existsSync(target)) {
        bad++;
        fail('module-graph', `${path.relative(base, f)} → ${ref} neexistuje (cíl ${path.relative(WEB, target)})`);
      }
    }
  }
  if (bad === 0) ok(`module-graph (${label}: ${refs} JS referencí vše resolvuje)`);
  return { refs, bad };
}

// ---------------------------------------------------------------------------
// 4. STATIC — entry HTML stamps == mirror stamps (mirror-drift detector)
// ---------------------------------------------------------------------------
function checkMirrorSync() {
  const MIRROR = path.join(REPO_ROOT, '..', '..', 'web', 'klepeto', 'rop');
  if (!existsSync(MIRROR)) {
    console.log('  SKIP mirror-sync (lokální mirror ../../web/klepeto/rop není přítomen)');
    return;
  }
  const repoFiles = walk(WEB);
  let diff = 0;
  for (const rf of repoFiles) {
    const rel = path.relative(WEB, rf);
    const mf = path.join(MIRROR, rel);
    if (rf.endsWith('.stl') || rf.endsWith('.png') || rf.endsWith('.jpg')) continue;
    if (!existsSync(mf)) { diff++; fail('mirror-sync', `v mirroru chybí ${rel}`); continue; }
    const a = readFileSync(rf), b = readFileSync(mf);
    if (!a.equals(b)) { diff++; fail('mirror-sync', `${rel} se liší repo ↔ mirror (nasadit/zapsat obě strany shodně)`); }
  }
  if (diff === 0) ok(`mirror-sync (repo web ↔ web/klepeto/rop totožné)`);
}

// ---------------------------------------------------------------------------
// helpers — local php server + headless chromium
// ---------------------------------------------------------------------------
function freePort() {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => resolve(p)); });
  });
}

async function startPhpServer() {
  const port = await freePort();
  const php = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', WEB], { stdio: 'ignore' });
  // wait until serving
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/index.php`);
      if (r.ok) return { php, port };
    } catch (_) {}
    await sleep(100);
  }
  php.kill();
  throw new Error('php -S se nerozběhl');
}

const CHROMIUM_ARGS = [
  '--headless=new',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--virtual-time-budget=25000',
  '--window-size=1280,900',
];

async function fetchText(url) {
  const r = await fetch(url);
  const t = await r.text();
  return { status: r.status, text: t };
}

// ---------------------------------------------------------------------------
// 5. RUNTIME — headless browser loads objekt.php for ready slugs:
//    no fallback text, <canvas> in #scene-3d, diag shows "renderer: OK", no ERR/REJ
// ---------------------------------------------------------------------------
async function readySlugs(base, { ciSample = false } = {}) {
  const { text } = await fetchText(`${base}/data/catalog.json`);
  const cat = JSON.parse(text);
  const items = Array.isArray(cat) ? cat : (cat.objects || Object.values(cat)[0]);
  const ready = items.filter(o => o.status === 'ready');
  if (!ciSample) return ready.map(o => o.id);
  const seen = new Set();
  const sample = [];
  for (const o of ready) {
    const eng = o.engine || o.id;
    if (seen.has(eng)) continue;
    seen.add(eng);
    sample.push(o.id);
  }
  return sample;
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

async function checkViewerRuntime(base, slugs, label) {
  const CHROME = findChromeBinary();
  if (!CHROME) {
    fail(`${label} viewer`, 'Chrome/Chromium binary nenalezen (zkus CHROME_BIN)');
    return 1;
  }
  let failures = 0;
  for (const slug of slugs) {
    const url = `${base}/objekt.php?id=${encodeURIComponent(slug)}&diag=1`;
    const tmpOut = `/tmp/rop-viewer-${slug}-${Date.now()}.html`;
    let stdout = '', stderr = '';
    try {
      const run = { out: '', err: '' };
      const res = await new Promise((resolve) => {
        const p = spawn(CHROME, [...CHROMIUM_ARGS, '--dump-dom', url], { stdio: ['ignore', 'pipe', 'pipe'] });
        let t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (_) {} resolve(1); }, 90000);
        p.stdout.on('data', d => run.out += d);
        p.stderr.on('data', d => run.err += d);
        p.on('close', (code) => { clearTimeout(t); resolve(code ?? 1); });
      });
      stdout = run.out; stderr = run.err;
      const dom = stdout + (existsSync(tmpOut) ? readFileSync(tmpOut, 'utf8') : '');
      try { rmSync(tmpOut, { force: true }); } catch (_) {}

      const name = () => `${label} viewer:${slug}`;
      const diagMatch = dom.match(/id="rop-diag"[^>]*>([\s\S]{0,4000}?)<\/pre>/);
      const diag = diagMatch ? diagMatch[1] : '';
      const canvasCount = (dom.match(/<canvas/g) || []).length;
      const errs = [];
      // Rendered fallback = scene box replaced by the error div → canvas disappears.
      // (The fallback TEXT is also present verbatim inside the inline script source in
      // every DOM dump, so bare text presence is NOT a failure signal.)
      if (canvasCount === 0) {
        const msgMatch = dom.match(/color:#f4a261[^<]*<br><strong>([^<]{0,240})<\/strong>/);
        errs.push('žádný <canvas> —' + (msgMatch ? ` fallback: ${msgMatch[1]}` : ' scéna se neinicializovala'));
      }
      if (diag && !/renderer: OK/.test(diag)) errs.push('diag bez "renderer: OK"');
      const badDiag = [ ...diag.matchAll(/^(ERR|REJ) .*/gm) ].map(x => x[0].slice(0, 120));
      if (badDiag.length) errs.push(`diag chyby: ${badDiag.join(' | ')}`);
      if (/Failed to fetch dynamically imported module/i.test(dom + stderr)) errs.push('failed module import');

      if (errs.length) { failures++; fail(name(), errs.join('; ')); }
      else ok(`${label} viewer:${slug} (canvas+renderer OK, 0 chyb)`);
    } catch (e) {
      failures++; fail(`${label} viewer:${slug}`, String(e).slice(0, 160));
    }
  }
  return failures;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main() {
  const live = process.argv.includes('--live');
  const noBrowser = process.argv.includes('--no-browser');
  const ciSample = process.argv.includes('--ci-sample');

  checkPhpLint();
  await checkJsSyntax();
  checkVersionTokens();
  await checkModuleGraph(WEB, 'repo');
  try { checkMirrorSync(); } catch (e) { fail('mirror-sync', String(e).slice(0, 120)); }

  if (!noBrowser) {
    if (live) {
      const slugs = await readySlugs(LIVE_BASE, { ciSample });
      await checkViewerRuntime(LIVE_BASE, slugs, 'LIVE');
    } else {
      let srv;
      try {
        srv = await startPhpServer();
        const base = `http://127.0.0.1:${srv.port}`;
        const slugs = await readySlugs(base, { ciSample });
        await checkViewerRuntime(base, slugs, 'LOCAL');
      } catch (e) {
        fail('local-server', String(e).slice(0, 160));
      } finally {
        if (srv) try { srv.php.kill('SIGKILL'); } catch (_) {}
      }
    }
  }

  const pass = results.filter(([s]) => s === 'PASS').length;
  const fails = results.filter(([s]) => s === 'FAIL');
  console.log(`\n=== QA VIEWER: PASS=${pass} FAIL=${fails.length} ===`);
  for (const [, d] of fails) console.log(' ✗ ' + d);
  console.log(exitCode() === 0 ? '=== ALL PASS ✓ ===' : '=== FAILURES ⚠ ===');
  process.exit(exitCode());
}

main().catch(e => { console.error('qa-viewer crash:', e); process.exit(1); });
