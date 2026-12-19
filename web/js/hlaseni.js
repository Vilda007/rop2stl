// ŘOP2STL — odesílání hlášení chyb (formulář na kartách s 3D modelem)
async function initHlaseni() {
  const form = document.getElementById('hlaseni-form');
  if (!form) return;
  const st = document.getElementById('hlaseni-status');

  // Předvyplnění „co“ údaji objektu a zvolených parametrů (při prvním fokusnutí textarea)
  const coTa = form.querySelector('textarea[name=co]');
  let prefillDone = false;
  if (coTa) {
    coTa.addEventListener('focus', () => {
      if (prefillDone || coTa.value.trim()) return;
      prefillDone = true;
      const title = ((document.getElementById('obj-title') || {}).textContent || '').trim();
      const subtitle = ((document.getElementById('obj-subtitle') || {}).textContent || '').trim();
      const qp = new URLSearchParams(location.search);
      const skip = new Set(['id', 'diag', 'token', 'ts0']);
      const bits = [];
      for (const [k, raw] of qp) {
        const v = String(raw);
        if (skip.has(k) || !v) continue;
        if (k === 'scale') { bits.push('měřítko 1:' + v); continue; }
        if (k === 'prov') { bits.push('provedení ' + v); continue; }
        if (k === 'mode') { bits.push('zobrazení ' + (v === 'exterior' ? 'exterior (bez vnitřku)' : v)); continue; }
        if (k === 'slope') { bits.push(v === 'll' ? 'lomený levý (ll)' : 'lomený pravý (lp)'); continue; }
        if (k === 'base') bits.push('základ: stepped');
        else if (k === 'forma' || k === 'leco' || k === 'lego' || k === 'mold') bits.push((k === 'mold' ? ' forma (odlévací)' : 'LEČO podložka') + ': zapnuto');
        else if (k === 'viewroof') bits.push(v === 'open' ? 'střecha otevřená' : (v === 'hidden' ? 'střecha skrytá' : ''));
        else if (k === 'koty') bits.push('kóty');
        else if (k === 'pancir') bits.push('pancíř: zobrazený');
        else if (k === 'strilny') bits.push('samostatné střílny: zapnuto');
        else bits.push(k + '=' + v);            // obecné switchery enginů (typ/side/side2/grade…)
      }
      const ctx = (title ? (subtitle ? title + ' — ' + subtitle : title) : (form.dataset.objText || ''));
      coTa.value = 'Objekt: ' + (ctx || '—') + ' · parametry: ' + (bits.filter(Boolean).join(', ') || 'výchozí') + '\nChyba: ';
      if (typeof coTa.setSelectionRange === 'function') {
        const pos = coTa.value.length;
        try { coTa.setSelectionRange(pos, pos); } catch (e) {}
      }
    });
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    if (st) { st.textContent = '… odesílám'; }
    try {
      const fd = new FormData(form);
      const body = new URLSearchParams();
      for (const [k, v] of fd.entries()) body.append(k, String(v));
      body.append('action', 'chyba');
      body.append('ts0', form.querySelector('input[name=ts0]').value);
      body.append('token', form.querySelector('input[name=token]').value);
      body.append('cid', form.querySelector('input[name=cid]').value);
      const bInp = form.querySelector('input[name=build]');
      let buildVal = (bInp && bInp.value) ? bInp.value.trim() : '';
      if (!buildVal || buildVal.indexOf('__ROP_BUILD_') === 0) {
        const ft = ((document.querySelector('.build-meta, .build-info') || {}).textContent || '').trim();
        buildVal = (ft && ft.indexOf('__ROP_BUILD_') !== 0) ? ft : '';
      }
      if (buildVal) body.set('build', buildVal);
      const res = await fetch('formular-api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
        body: body.toString(),
      });
      const txt = await res.text();
      const data = JSON.parse(txt);
      if (data && data.status === 'ok') {
        if (st) {
          st.innerHTML = '';
          const s = document.createElement('span');
          s.textContent = '✅ Děkujeme! Hlášení má číslo #' + data.n + ' — zpracujeme ho, stav i oprava se objeví na stránce „Hlášení chyb“.';
          st.appendChild(s);
        }
        try { window.alert('Hlášení odesláno ✅\n\nVaše hlášení má číslo #' + data.n + '.\nDěkujeme — stav opravy uvidíte na stránce „Hlášení chyb“.'); } catch (e) {}
        form.reset();
        prefillDone = false;        // další hlášení se zpředvyplní znovu
      } else if (st) {
        st.innerHTML = '';
        const s = document.createElement('span');
        s.textContent = '⚠️ ' + ((data && data.msg) || 'Odeslání se nepovedlo.');
        st.appendChild(s);
      }
    } catch (e) {
      if (st) st.textContent = '⚠️ Síťová chyba — zkus to prosím později.';
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

export { initHlaseni };
