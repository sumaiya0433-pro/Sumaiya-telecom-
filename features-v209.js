/* ===== v209: Settings sub-bar mein 9. Tagline ke baad 10 / 11 / 12 (chhote sub-tab buttons) ===== */
(function () {
  'use strict';
  if (window.__v209Loaded) return; window.__v209Loaded = true;

  const $ = (id) => document.getElementById(id);

  function hideClockOn() { const cb = $('chkHideClock'); return !!(cb && cb.checked); }

  function refresh12() {
    const b = $('setNumHideBtn');
    if (!b) return;
    const on = hideClockOn();
    b.classList.toggle('on', on);
    b.textContent = '12. 🕒 Hide ' + (on ? 'On' : 'Off');
  }

  window.setNum12HideClockToggle = function () {
    const cb = $('chkHideClock');
    if (!cb) return;
    cb.checked = !cb.checked;
    if (typeof toggleHideClockFromSettings === 'function') toggleHideClockFromSettings(cb.checked);
    refresh12();
  };

  function mk(id, label, onclick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'settings-sub-btn settings-sub-num';
    b.textContent = label;
    b.onclick = onclick;
    return b;
  }

  function build() {
    const bar = document.querySelector('.settings-sub-bar');
    if (!bar || $('setNumClockBtn')) return;
    const anchor = $('setSubTaglineBtn');
    const btns = [
      mk('setNumClockBtn', '10. 🕒 Clock', () => { if (typeof openClockCustomizeModal === 'function') openClockCustomizeModal(); }),
      mk('setNumUpiBtn', '11. 💳 UPI', () => { if (typeof openUpiSettingsModal === 'function') openUpiSettingsModal(); }),
      mk('setNumHideBtn', '12. 🕒 Hide Off', () => window.setNum12HideClockToggle())
    ];
    let ref = anchor ? anchor.nextSibling : null;
    btns.forEach(b => { if (anchor) anchor.parentNode.insertBefore(b, ref); else bar.appendChild(b); });
    refresh12();
  }

  function init() {
    try { build(); } catch (e) { console.error('v209 build failed', e); }
    setInterval(() => { try { refresh12(); } catch (e) {} }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
