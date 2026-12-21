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
  // v248 fix: popup sirf un lines ke liye aata hai jo abhi tak stock se link/kam nahi hue
  // aur jinka OK/Cancel pehle se settle nahi hua. Har line ka flag alag store hota hai,
  // isliye naye sale add hone par purani settled entries dubara popup mein nahi aati.
  const FLAG_KEY = 'st_v194_stock_flags';
  const DAYS_BACK = 7;

  function readFlags() {
    try { return JSON.parse(localStorage.getItem(FLAG_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeFlags(f) {
    try { localStorage.setItem(FLAG_KEY, JSON.stringify(f)); } catch (e) {}
  }
  // Har cashbook stock line ki unique key: entry id + stock id + qty
  function lineKey(txId, line) { return txId + '|' + line.stockId + '|' + line.qty; }

  function recentCutoff() {
    const d = new Date();
    d.setDate(d.getDate() - DAYS_BACK);
    return d.toISOString().slice(0, 10);
  }

  // Un cashbook stock-sale lines ko dhoondo jinke liye Stock ka OUT log (cashId ke saath) nahi hai
  // aur jo pehle se settle (fixed / dismissed) nahi hui
  function findPendingSales(flags) {
    const cash = (typeof cashData !== 'undefined' && Array.isArray(cashData)) ? cashData : [];
    const stock = (typeof stockData !== 'undefined' && Array.isArray(stockData)) ? stockData : [];
    const cutoff = recentCutoff();
    const out = [];
    cash.forEach(tx => {
      if (!tx || !tx.id || !Array.isArray(tx.stockLines) || !tx.stockLines.length) return;
      if (!tx.date || tx.date < cutoff) return;
      tx.stockLines.forEach(line => {
        if (flags[lineKey(tx.id, line)]) return;      // already fixed / dismissed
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

  // AUTO: kya ye sale ka stock pehle hi kisi OUT log mein kat chuka hai (bina cashId ke)?
  // Same item, same qty, same date (aur sell price) wala unlinked OUT mil jaye to wahi is sale ka hai:
  // sirf link karo, dobara stock mat kato (double deduction se bachav).
  function findExistingOut(it, tx, line) {
    const q = Number(line.qty) || 0;
    return (it.log || []).find(x =>
      x && x.type === 'OUT' && !x.cashId &&
      x.date === tx.date && Number(x.qty) === q &&
      (line.sellPrice == null || Number(x.sellPrice) === Number(line.sellPrice))
    ) || null;
  }

  // Stock sync: har pending line ke liye auto decision. Stock kabhi negative nahi hota.
  function autoFixStock(items) {
    const results = [];
    items.forEach(({ tx, line, it }) => {
      const key = lineKey(tx.id, line);
      const q = Number(line.qty) || 0;
      if (!(q > 0)) { results.push({ key, status: 'skip' }); return; }
      try {
        const existing = findExistingOut(it, tx, line);
        if (existing) {
          existing.cashId = tx.id;
          results.push({ key, status: 'linked', name: line.name, qty: q });
          return;
        }
        const have = Math.max(0, Number(it.qty) || 0);
        const take = Math.min(q, have);
        if (take > 0) {
          stockLogPush(it, 'OUT', take, 'Sold via Cashbook (auto stock sync)', it.cost, tx.date, line.sellPrice);
          const lg = it.log[it.log.length - 1];
          if (lg) lg.cashId = tx.id;
          it.qty = have - take;
          stampEditActor(it);
        }
        results.push({ key, status: take < q ? 'partial' : 'fixed', name: line.name, qty: take, short: q - take });
      } catch (e) {
        // Error par flag nahi lagta: agli baar phir koshish hogi
        console.error('v194 auto stock sync failed for', line.name, e);
        results.push({ key, status: 'error' });
      }
    });
    if (results.some(r => ['linked', 'fixed', 'partial'].includes(r.status))) {
      safeSave('st_stock_ios_v3', stockData);
      try { renderStockCards(); } catch (e) {}
    }
    return results;
  }

  function checkOwnerStockLinks() {
    if (isStaff()) return;
    if (typeof cashData === 'undefined' || typeof stockData === 'undefined') return;
    const items = findPendingSales(readFlags());
    if (!items.length) return;

    const results = autoFixStock(items);
    const flags = readFlags();
    const now = new Date().toISOString();
    results.forEach(r => {
      if (r.status === 'error' || r.status === 'skip') return;
      flags[r.key] = { stockDeducted: true, mode: r.status, autoAt: now, ...(r.short ? { shortBy: r.short } : {}) };
    });
    writeFlags(flags);

    const done = results.filter(r => ['fixed', 'partial', 'linked'].includes(r.status));
    if (done.length && typeof showToast === 'function') {
      const short = done.filter(r => r.short).map(r => `${r.name} (${r.short} kam)`);
      let msg = `✅ Stock auto-sync: ${done.length} sale(s) update hui`;
      if (short.length) msg += ` | Stock kam tha: ${short.join(', ')}`;
      showToast(msg);
    }
  }

  function init() {
    try { injectStaffCss(); syncStaffClass(); } catch (e) { console.error('v194 staff hide failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setInterval(() => { try { syncStaffClass(); } catch (e) {} }, 1000);
  // Data load hone ke baad owner check (ek baar)
  setTimeout(() => { try { checkOwnerStockLinks(); } catch (e) { console.error('v194 stock check failed', e); } }, 6000);
})();
