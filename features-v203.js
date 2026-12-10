/* ===== v203: Header ke cloud sync status ke saath chhota ⚙️ — click par seedha Settings ===== */
(function () {
  'use strict';
  if (window.__v203Loaded) return; window.__v203Loaded = true;

  // Staff jiske paas Settings ki permission nahi, unhe gear ki zaroorat nahi
  function canOpenSettings() {
    try { return typeof hasPerm === 'function' ? !!hasPerm('settings') : true; } catch (e) { return true; }
  }
  function syncGearVisibility() {
    const b = document.getElementById('syncGearBtn');
    if (!b) return;
    b.style.display = canOpenSettings() ? '' : 'none';
  }

  window.openSettingsFromGear = function () {
    if (!canOpenSettings()) { if (typeof showToast === 'function') showToast('Settings ki permission nahi hai.'); return; }
    if (typeof switchTab === 'function') switchTab('settings');
  };

  function init() {
    syncGearVisibility();
    setInterval(syncGearVisibility, 1500); // login ke baad role badalta hai, isliye bar-bar check
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
