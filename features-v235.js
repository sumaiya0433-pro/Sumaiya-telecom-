/* =========================================================
 * SUMAIYA TELECOM v235 — Recent changes strip beside the brand (owner only)
 * Shows the latest 2 Add / Edit / Delete entries from the live activity feed
 * (features-v91.js) in the top header, next to the SUMAIYA TELECOM name.
 * Tap the strip to open the Live Activity tab.
 * ========================================================= */
(function () {
  const STRIP_ID = 'stRecentStrip';
  const RETRY_MS = 30000;
  let lastListenerTry = 0;

  function esc(s) {
    return typeof escapeHtml === 'function' ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s);
  }

  function isOwner() {
    return typeof currentRoleContext !== 'undefined' && !!currentRoleContext && !currentRoleContext.isStaff;
  }

  function shellVisible() {
    const shell = document.getElementById('mainAppShell');
    return !!shell && shell.style.display !== 'none';
  }

  // Short time for the compact bar: "5m", "14:20" today, "16 Dec" for older entries
  function shortWhen(d) {
    if (!(d instanceof Date) || isNaN(d)) return '';
    const mins = (Date.now() - d.getTime()) / 60000;
    if (mins < 1) return 'now';
    if (mins < 60) return Math.floor(mins) + 'm';
    const now = new Date();
    const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
    return d.getDate() + ' ' + mon;
  }

  function renderStrip() {
    const el = document.getElementById(STRIP_ID);
    if (!el) return;
    const logs = (typeof actLogs !== 'undefined' && Array.isArray(actLogs)) ? actLogs : [];
    if (!isOwner() || !shellVisible() || !logs.length) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    const recent = logs.slice(0, 2);
    el.innerHTML = recent.map(l => {
      const kind = l.action === 'ADD' ? 'add' : l.action === 'EDIT' ? 'edit' : 'del';
      const badge = l.action === 'ADD' ? 'Add' : l.action === 'EDIT' ? 'Edit' : 'Del';
      const change = (l.action === 'EDIT' && Array.isArray(l.changes) && l.changes[0])
        ? `<span class="st-rc-chg">${esc(l.changes[0].f)}: ${esc(l.changes[0].to)}</span>` : '';
      const when = shortWhen(l.when);
      return `<div class="st-rc-item st-rc-${kind}">` +
        `<span class="st-rc-badge">${badge}</span>` +
        `<span class="st-rc-text"><b>${esc(l.module)}</b> ${esc(l.title)}${change ? ' · ' + change : ''}</span>` +
        `<span class="st-rc-time">${esc(when)}</span></div>`;
    }).join('');
    el.style.display = 'flex';
  }

  // Start the live feed for the owner (the strip needs it even when the Activity tab was never opened).
  // Retries are spaced out so a failing connection is not hammered.
  function ensureFeed() {
    if (!isOwner() || !shellVisible() || typeof ensureActivityListener !== 'function') return;
    if (typeof actUnsub !== 'undefined' && actUnsub) return;
    const now = Date.now();
    if (now - lastListenerTry < RETRY_MS) return;
    lastListenerTry = now;
    try { ensureActivityListener(); } catch (e) { console.warn('[v235] feed start failed', e); }
  }

  // Refresh the strip whenever the activity board re-renders with new data.
  if (typeof renderActivityBoard === 'function') {
    const _origRender = renderActivityBoard;
    renderActivityBoard = function () {
      _origRender.apply(this, arguments);
      renderStrip();
    };
  }

  // Tap the strip to open the Live Activity tab.
  window.openRecentStripActivity = function () {
    if (typeof switchTab === 'function') switchTab('activity');
  };

  setInterval(() => {
    ensureFeed();
    renderStrip();
  }, 3000);

  document.addEventListener('DOMContentLoaded', renderStrip);
})();
