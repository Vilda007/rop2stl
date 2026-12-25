#!/usr/bin/env node
// qa-registry-pager.mjs — E2E harness registru ŘOPíků: stránkování + vyhledávání + info "Strana X z Y"
import { readFileSync } from 'node:fs';

let total = 0, fails = 0;
function assert(label, ok, detail = '') {
  total++;
  if (ok) console.log(`  PASS ${label}`);
  else { fails++; console.log(`  FAIL ${label}${detail ? ' — ' + detail : ''}`); }
}

// --- DOM stub ---
const els = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id, value: '', textContent: '', innerHTML: '', style: {},
      listeners: {},
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      appendChild() {}, textContent_get: () => this.textContent,
      get text() { return ''; },
    };
    Object.defineProperty(els[id], 'textContent', { writable: true, value: '' });
  }
  return els[id];
}
globalThis.document = {
  createElement: () => ({ textContent: '', href: '', rel: '', target: '', style: {}, appendChild() {}, setAttribute() {} }),
  getElementById: (id) => el(id),
  addEventListener() {},
};
globalThis.window = globalThis;
globalThis.fetch = async () => ({
  json: async () => JSON.parse(readFileSync(new URL('../web/data/ropiky-index.json', import.meta.url), 'utf8')),
});

// --- načtení modulu ---
const mod = await import('../web/js/ropiky-registry.js').catch((e) => {
  console.log('FATAL import:', e.message); process.exit(1);
});
await mod.initRegistry();

// --- 1) výchozí stav: 12695 řádků → 127 stránek; šipka Další mění label i řádky ---
assert('init: pageinfo "Strana 1 z 127"', el('r-pageinfo').textContent === 'Strana 1 z 127', el('r-pageinfo').textContent);
const firstRowBefore = el('r-tbody')._rows ?? [];
el('r-next').onclick();
assert('po Další: pageinfo "Strana 2 z 127"', el('r-pageinfo').textContent === 'Strana 2 z 127', el('r-pageinfo').textContent);
const s2 = el('r-count').textContent;
assert('po Další: count obsahuje "strana 2/127"', s2.includes('strana 2/127'), s2);
el('r-prev').onclick();
assert('po Předchozí: zpět "Strana 1 z 127"', el('r-pageinfo').textContent === 'Strana 1 z 127', el('r-pageinfo').textContent);

// --- 2) vyhledávání kompletního označení ---
el('r-filter-search').value = 'G3/266/A-120';
for (const fn of el('r-filter-search').listeners.input || []) fn();
const cnt = el('r-count').textContent;
assert('hledání "G3/266/A-120": Nalezeno 1', cnt.includes('Nalezeno 1 z'), cnt);
assert('pageinfo po hledání "Strana 1 z 1"', el('r-pageinfo').textContent === 'Strana 1 z 1', el('r-pageinfo').textContent);

// Další na 1 stránce: pageinfo zůstává "Strana 1 z 1" (clé page clamp) a nechá se zpátky
el('r-next').onclick();
assert('Další na 1 stránce: bez posunu (clamp pages-1)', el('r-pageinfo').textContent === 'Strana 1 z 1', el('r-pageinfo').textContent);

// --- 3) kombinace: filtr typ A-120 (N) — počet stránek update ---
el('r-filter-search').value = '';
el('r-filter-type').value = 'A-120';
for (const fn of el('r-filter-type').listeners.change || []) fn();
const cntType = el('r-count').textContent;
const pagesType = parseInt((el('r-pageinfo').textContent.match(/z (\d+)/) || [])[1], 10);
assert('filtr A-120: pageinfo má správný počet stránek (≥10)', pagesType >= 10, el('r-pageinfo').textContent + ' — ' + cntType);

console.log(fails ? `\n=== registry pager E2E: ${fails}/${total} FAIL ===` : `\n=== registry pager E2E: ALL PASS (${total}) ===`);
process.exit(fails ? 1 : 0);
