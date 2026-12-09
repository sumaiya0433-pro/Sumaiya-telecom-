/* ===== v193: Edit form ka date/time LIVE rahe (jab tak user khud na badle) ===== */
(function () {
  'use strict';
  if (window.__v193Loaded) return; window.__v193Loaded = true;

  const pad = n => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const nowHHMM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  // User khud date/time badle to live update band (wo value hi rahegi)
  document.addEventListener('input', e => {
    const el = e.target;
    if (el && el.dataset && el.dataset.live === '1') el.dataset.userSet = '1';
  }, true);
  document.addEventListener('change', e => {
    const el = e.target;
    if (el && el.dataset && el.dataset.live === '1') el.dataset.userSet = '1';
  }, true);

  function tick() {
    document.querySelectorAll('input[data-live="1"]').forEach(el => {
      if (el.dataset.userSet === '1') return;          // user ne badla hai
      if (document.activeElement === el) return;       // focus mein ho to disturb na karein
      if (el.type === 'date') { const v = todayISO(); if (el.value !== v) el.value = v; }
      else if (el.type === 'time') { const v = nowHHMM(); if (el.value !== v) el.value = v; }
    });
  }
  // Form render hone par naya element user-set flag ke bina aata hai, isliye har second check
  setInterval(tick, 1000);
})();
