/* ===== v191: Settings > 7. Tools & PIN — 🧰 aur 🔐 buttons ko hide/show karne ka option,
               PIN set/change/remove, aur Settings ka compact, line-by-line layout ===== */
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
      #settingsPaneDisplay, #settingsPaneCustomize, #settingsPaneTools { padding:8px !important; }
      #settingsPaneBackup .form-card, #settingsPaneGdrive .form-card, #settingsPaneRecycle .form-card,
      #settingsPaneTheme .form-card, #settingsPaneDisplay .form-card, #settingsPaneCustomize .form-card,
      #settingsPaneTools .form-card { padding:8px !important; margin-bottom:8px !important; }
      #settingsPaneTools .v191row { display:flex; justify-content:space-between; align-items:center; gap:8px;
        padding:8px 10px; border-bottom:1px solid var(--border-color, rgba(255,255,255,.08)); font-size:12.5px; }
      #settingsPaneTools .v191row:last-child { border-bottom:none; }
      #settingsPaneTools .v191btn { font-size:12px; padding:6px 10px; border-radius:8px; cursor:pointer;
        border:1px solid rgba(251,191,36,.5); background:transparent; color:inherit; white-space:nowrap; }
      #settingsPaneTools .v191title { font-weight:800; font-size:13px; margin:0 0 6px; }
      #settingsPaneTools .v191note { font-size:11px; opacity:.7; margin-top:6px; line-height:1.4; }
    `;
    document.head.appendChild(st);
  }

  // ---------- 2. Hide/show preferences (per owner) ----------
  const PREF_BASE = 'st_fab_prefs_v1';
  function prefKey() {
    const uid = (typeof activeShopOwnerUid !== 'undefined' && activeShopOwnerUid) ? activeShopOwnerUid : 'default';
    return PREF_BASE + '_' + uid;
  }
  function getPrefs() {
    try { return Object.assign({ tools: true, pin: true }, JSON.parse(localStorage.getItem(prefKey()) || '{}')); }
    catch (e) { return { tools: true, pin: true }; }
  }
  function setPref(k, v) {
    const p = getPrefs(); p[k] = !!v;
    try { localStorage.setItem(prefKey(), JSON.stringify(p)); } catch (e) {}
    applyFabVisibility();
  }
  function applyFabVisibility() {
    const p = getPrefs();
    const tools = document.getElementById('v189Btn');
    const pin = document.getElementById('v190PinBtn');
    if (tools) tools.style.display = p.tools ? '' : 'none';
    if (pin) pin.style.display = p.pin ? '' : 'none';
  }

  // ---------- 3. Settings pane "7. Tools & PIN" ----------
  function isStaffNow() { return !!(typeof currentRoleContext !== 'undefined' && currentRoleContext && currentRoleContext.isStaff); }
  function hasPinSet() {
    const uid = (typeof activeShopOwnerUid !== 'undefined' && activeShopOwnerUid) ? activeShopOwnerUid : 'default';
    try { return !!localStorage.getItem('st_pin_hash_v1_' + uid); } catch (e) { return false; }
  }
  function toggleRow(label, key) {
    const on = getPrefs()[key];
    return `<div class="v191row"><span>${label}</span>
      <input type="checkbox" data-pref="${key}" ${on ? 'checked' : ''} style="width:18px;height:18px;"></div>`;
  }
  function renderToolsPane() {
    const pane = document.getElementById('settingsPaneTools');
    if (!pane) return;
    const staff = isStaffNow();
    const pinState = hasPinSet() ? '🔐 PIN set hai' : '🔓 PIN set nahi hai';
    pane.innerHTML = `
      <div class="form-card">
        <div class="v191title">👁️ Buttons dikhayein / chhupayein</div>
        ${toggleRow('🧰 Tools button (Daily closing, Reorder, Ready msg)', 'tools')}
        ${toggleRow('🔐 PIN button', 'pin')}
      </div>
      <div class="form-card">
        <div class="v191title">🔐 PIN lock</div>
        <div class="v191row"><span>${pinState}</span>
          ${staff ? '<span style="opacity:.7;font-size:11px;">Sirf owner</span>'
                  : '<button type="button" class="v191btn" data-act="pin">' + (hasPinSet() ? 'Badlein / Hatayein' : 'PIN banayein') + '</button>'}
        </div>
        <div class="v191note">PIN set hone par cashbook entry delete/edit aur loan, investment, expense delete ke liye PIN maanga jayega.</div>
      </div>`;
    pane.querySelectorAll('input[data-pref]').forEach(cb => cb.addEventListener('change', () => setPref(cb.dataset.pref, cb.checked)));
    const pinBtn = pane.querySelector('[data-act="pin"]');
    if (pinBtn) pinBtn.addEventListener('click', () => {
      const b = document.getElementById('v190PinBtn'); if (b) b.click();
      setTimeout(renderToolsPane, 400);
    });
  }

  function buildToolsSection() {
    const bar = document.querySelector('.settings-sub-bar');
    if (!bar || document.getElementById('settingsPaneTools')) return;
    // Sub-tab button
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'setSubToolsBtn'; btn.className = 'settings-sub-btn';
    btn.textContent = '🧰 7. Tools & PIN';
    btn.onclick = () => switchSettingsSubTab('tools');
    bar.appendChild(btn);
    // Pane — sub-bar ke turant baad
    const pane = document.createElement('div');
    pane.id = 'settingsPaneTools'; pane.className = 'cloud-card'; pane.style.display = 'none';
    bar.parentNode.insertBefore(pane, bar.nextSibling);
  }

  // switchSettingsSubTab ko wrap karke 'tools' sub-tab jodte hain
  function wrapSwitch() {
    const orig = window.switchSettingsSubTab;
    if (typeof orig !== 'function' || orig.__v191) return;
    const wrapped = function (sub) {
      if (sub !== 'tools') {
        const pane = document.getElementById('settingsPaneTools');
        if (pane) pane.style.display = 'none';
        const tb = document.getElementById('setSubToolsBtn');
        if (tb) tb.className = 'settings-sub-btn';
        return orig.apply(this, arguments);
      }
      orig('backup');                                   // baaki sab panes chhupa do
      ['setSubBackupBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.className = 'settings-sub-btn'; });
      document.getElementById('settingsPaneBackup').style.display = 'none';
      const tb = document.getElementById('setSubToolsBtn'); if (tb) tb.className = 'settings-sub-btn active';
      const pane = document.getElementById('settingsPaneTools'); if (pane) pane.style.display = 'block';
      renderToolsPane();
    };
    wrapped.__v191 = true;
    window.switchSettingsSubTab = wrapped;
  }

  function init() {
    try {
      injectCompactCss();
      buildToolsSection();
      wrapSwitch();
      applyFabVisibility();
    } catch (e) { console.error('v191 settings init failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  // Floating buttons baad mein bante hain, isliye kuch der baad bhi visibility lagayein
  setTimeout(applyFabVisibility, 800);
  setTimeout(applyFabVisibility, 2500);
})();
