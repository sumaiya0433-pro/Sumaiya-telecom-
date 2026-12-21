/* ===== v191: Settings ka compact, line-by-line layout (Tools & PIN v251 mein hata diye gaye) ===== */
(function () {
  'use strict';
  if (window.__v191Loaded) return; window.__v191Loaded = true;

  // ---------- 1. Compact CSS (sirf Settings ke andar) ----------
  function injectCompactCss() {
    if (document.getElementById('v191Compact')) return;
    const st = document.createElement('style');
    st.id = 'v191Compact';
    st.textContent = `
      .settings-sub-bar { display:grid !important; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)) !important; gap:4px !important; }
      .settings-sub-btn { font-size:11.5px !important; padding:6px 4px !important; line-height:1.25 !important; white-space:normal !important; }
      #settingsPaneBackup, #settingsPaneGdrive, #settingsPaneRecycle, #settingsPaneTheme,
      #settingsPaneDisplay, #settingsPaneCustomize { padding:8px !important; }
      #settingsPaneBackup .form-card, #settingsPaneGdrive .form-card, #settingsPaneRecycle .form-card,
      #settingsPaneTheme .form-card, #settingsPaneDisplay .form-card, #settingsPaneCustomize .form-card { padding:8px !important; margin-bottom:8px !important; }
        border:1px solid rgba(251,191,36,.5); background:transparent; color:inherit; white-space:nowrap; }
    `;
    document.head.appendChild(st);
  }

  // ---------- 2. PIN lock hata diya gaya: purane local PIN keys saaf karo ----------
  function removePinLeftovers() {
    try {
      const dead = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('st_pin_hash_v1') === 0) dead.push(k);
      }
      dead.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }

  function init() {
    try { removePinLeftovers(); injectCompactCss(); }
    catch (e) { console.error('v191 init failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
