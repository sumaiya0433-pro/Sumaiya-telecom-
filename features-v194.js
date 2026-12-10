/* ===== v194: (1) Staff page par 🧰 Tools aur 🔐 PIN buttons/settings chhupa do.
               (2) Owner ke liye: recent Cashbook stock-sales check karo — jin sales mein stock
                   kam nahi hua, unhe ek confirm ke baad stock se kam karo. ===== */
(function () {
  'use strict';
  if (window.__v194Loaded) return; window.__v194Loaded = true;

  const isStaff = () => !!(typeof currentRoleContext !== 'undefined' && currentRoleContext && currentRoleContext.isStaff);

  // ---------- 1. Staff: Tools & PIN hide (CSS se, taaki timing ka koi asar na ho) ----------
  function injectStaffCss() {
    if (document.getElementById('v194StaffCss')) return;
    const st = document.createElement('style');
    st.id = 'v194StaffCss';
    st.textContent = `
      body.v194-staff #v189Btn,
      body.v194-staff #v190PinBtn,
      body.v194-staff #setSubToolsBtn,
      body.v194-staff #settingsPaneTools { display: none !important; }
    `;
    document.head.appendChild(st);
  }
  function syncStaffClass() {
    const staff = isStaff();
    if (document.body) document.body.classList.toggle('v194-staff', staff);
    // Staff par kisi bhi Tools/Settings pane ko khula na rehne do
    if (staff) {
      const pane = document.getElementById('settingsPaneTools');
      if (pane && pane.style.display !== 'none') pane.style.display = 'none';
    }
  }

  // ---------- 2. Owner: recent cashbook stock-sales ka link check ----------
  const DONE_KEY = 'st_v194_stocklink_done';
  const DAYS_BACK = 7;

  function recentCutoff() {
    const d = new Date();
    d.setDate(d.getDate() - DAYS_BACK);
    return d.toISOString().slice(0, 10);
  }

  // Un cashbook stock-sale lines ko dhoondo jinke liye Stock ka OUT log (cashId ke saath) nahi hai
  function findUnlinkedSales() {
    const cash = (typeof cashData !== 'undefined' && Array.isArray(cashData)) ? cashData : [];
    const stock = (typeof stockData !== 'undefined' && Array.isArray(stockData)) ? stockData : [];
    const cutoff = recentCutoff();
    const out = [];
    cash.forEach(tx => {
      if (!tx || !tx.id || !Array.isArray(tx.stockLines) || !tx.stockLines.length) return;
      if (!tx.date || tx.date < cutoff) return;
      tx.stockLines.forEach(line => {
        const it = stock.find(s => s && s.id === line.stockId);
        if (!it) return;
        // Agar log bhar gaya ho (cap 300) to purane sales ka pata nahi chalta: false alarm se bachne ke liye skip
        if ((it.log || []).length >= 300) return;
        const linked = (it.log || []).some(x => x && x.type === 'OUT' && x.cashId === tx.id);
        if (!linked) out.push({ tx, line, it });
      });
    });
    return out;
  }

  function applyLinkFix(items) {
    const applied = [], skipped = [];
    items.forEach(({ tx, line, it }) => {
      const q = Number(line.qty) || 0;
      if (!(q > 0) || (Number(it.qty) || 0) < q) { skipped.push(line.name); return; }
      try {
        // Pehle log, phir qty: agar log likhne mein error aaye to stock adhoora nahi badlega
        stockLogPush(it, 'OUT', q, 'Sold via Cashbook (v194 link fix)', it.cost, tx.date, line.sellPrice);
        const lg = it.log[it.log.length - 1];
        if (lg) lg.cashId = tx.id;
        it.qty = (Number(it.qty) || 0) - q;
        stampEditActor(it);
        applied.push(`${line.name} x${q}`);
      } catch (e) {
        console.error('v194 link fix failed for', line.name, e);
        skipped.push(line.name);
      }
    });
    if (applied.length) {
      safeSave('st_stock_ios_v3', stockData);
      try { renderStockCards(); } catch (e) {}
    }
    return { applied, skipped };
  }

  function signatureOf(items) {
    return items.map(({ tx, line }) => tx.id + ':' + line.stockId + ':' + line.qty).sort().join('|');
  }

  function checkOwnerStockLinks() {
    if (isStaff()) return;
    if (typeof cashData === 'undefined' || typeof stockData === 'undefined') return;
    const items = findUnlinkedSales();
    if (!items.length) return;
    const sig = signatureOf(items);
    let done = '';
    try { done = localStorage.getItem(DONE_KEY) || ''; } catch (e) {}
    if (done === sig) return;                       // yeh set pehle hi confirm/cancel ho chuka hai

    const lines = items.map(({ tx, line, it }) =>
      `• ${tx.date} — ${line.name} x${line.qty} (stock abhi ${it.qty} pcs)`).join('\n');
    const ok = window.confirm(
      'Cashbook mein ye stock sales hain par stock se qty kam nahi hui:\n\n' + lines +
      '\n\nAbhi stock se ye qty kam karein?\n(OK = haan, Cancel = nahi)');
    try { localStorage.setItem(DONE_KEY, sig); } catch (e) {}
    if (!ok) { if (typeof showToast === 'function') showToast('Stock check skip kiya gaya.'); return; }

    const { applied, skipped } = applyLinkFix(items);
    let msg = applied.length ? `✅ Stock kam kiya: ${applied.join(', ')}` : 'Koi stock kam nahi hua.';
    if (skipped.length) msg += ` | Stock kam nahi tha: ${skipped.join(', ')}`;
    if (typeof showToast === 'function') showToast(msg);
  }

  function init() {
    try { injectStaffCss(); syncStaffClass(); } catch (e) { console.error('v194 staff hide failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setInterval(() => { try { syncStaffClass(); } catch (e) {} }, 1000);
  // Data load hone ke baad owner check (ek baar)
  setTimeout(() => { try { checkOwnerStockLinks(); } catch (e) { console.error('v194 stock check failed', e); } }, 6000);
})();
