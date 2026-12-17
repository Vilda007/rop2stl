// ŘOP2STL — odesílání hlášení chyb (formulář na kartách s 3D modelem)
async function initHlaseni() {
  const form = document.getElementById('hlaseni-form');
  if (!form) return;
  const st = document.getElementById('hlaseni-status');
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
        form.reset();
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
