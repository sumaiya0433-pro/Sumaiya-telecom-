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

  // Who made the change: owner name, or staff name marked "(Staff)"
  function whoLabel(l) {
    const name = String(l.actorName || 'User').trim() || 'User';
    return l.actorRole === 'STAFF' ? (name + ' (Staff)') : name;
  }

  function renderStrip() {
    const el = document.getElementById(STRIP_ID);
    if (!el) return;
    // Owner only; the strip itself is always shown while the owner is inside the app
    if (!isOwner() || !shellVisible()) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    const logs = (typeof actLogs !== 'undefined' && Array.isArray(actLogs)) ? actLogs : [];
    const feedReady = typeof actFirstSnapDone !== 'undefined' && !!actFirstSnapDone;
    el.style.display = 'flex';

    if (!logs.length) {
      const msg = feedReady ? 'No activity yet' : 'Connecting to live feed…';
      el.innerHTML = '<div class="st-rc-item st-rc-empty"><span class="st-rc-text">' + esc(msg) + '</span></div>';
      return;
    }

    // Newest first (feed is ordered by time desc). Shows the latest entry from owner OR staff.
    const recent = logs.slice(0, 2);
    el.innerHTML = recent.map(l => {
      const kind = l.action === 'ADD' ? 'add' : l.action === 'EDIT' ? 'edit' : 'del';
      const badge = l.action === 'ADD' ? 'Add' : l.action === 'EDIT' ? 'Edit' : 'Del';
      const change = (l.action === 'EDIT' && Array.isArray(l.changes) && l.changes[0])
        ? '<span class="st-rc-chg">' + esc(l.changes[0].f) + ': ' + esc(l.changes[0].to) + '</span>' : '';
      const when = shortWhen(l.when);
      return '<div class="st-rc-item st-rc-' + kind + '">' +
        '<span class="st-rc-badge">' + badge + '</span>' +
        '<span class="st-rc-text"><span class="st-rc-who">' + esc(whoLabel(l)) + '</span> · <b>' + esc(l.module) + '</b> ' +
        esc(l.title) + (change ? ' · ' + change : '') + '</span>' +
        '<span class="st-rc-time">' + esc(when) + '</span></div>';
    }).join('');
  }

  // Small style for the actor name (kept here so no CSS file change is needed)
  (function injectWhoStyle() {
    if (document.getElementById('stRcWhoStyle')) return;
    const st = document.createElement('style');
    st.id = 'stRcWhoStyle';
    st.textContent = '.st-rc-who { font-weight: 800; color: #fbbf24; }' +
      '.st-rc-empty .st-rc-text { color: var(--text-sub); font-style: italic; }' +
      '.act-recent-bar { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; padding: 8px 10px; border-radius: 12px; background: #11161e; border: 1px solid #2a3140; }' +
      '.act-recent-bar .st-rc-item { font-size: 12px; }';
    (document.head || document.documentElement).appendChild(st);
  })();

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

  // Live Activity tab: small bar above the counts showing the latest 1-2 entries (owner OR staff).
  // Independent of the filters below it, so the newest change is always visible.
  function renderRecentBar() {
    const host = document.getElementById('actSummary');
    if (!host) return;
    let bar = document.getElementById('actRecentBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'actRecentBar';
      bar.className = 'act-recent-bar';
      host.parentNode.insertBefore(bar, host);
    }
    const logs = (typeof actLogs !== 'undefined' && Array.isArray(actLogs)) ? actLogs : [];
    if (!logs.length) {
      const feedReady = typeof actFirstSnapDone !== 'undefined' && !!actFirstSnapDone;
      bar.innerHTML = '<div class="st-rc-item st-rc-empty"><span class="st-rc-text">' +
        esc(feedReady ? 'No recent changes yet' : 'Connecting to live feed…') + '</span></div>';
      return;
    }
    bar.innerHTML = logs.slice(0, 2).map(l => {
      const kind = l.action === 'ADD' ? 'add' : l.action === 'EDIT' ? 'edit' : 'del';
      const badge = l.action === 'ADD' ? 'Add' : l.action === 'EDIT' ? 'Edit' : 'Del';
      const change = (l.action === 'EDIT' && Array.isArray(l.changes) && l.changes[0])
        ? '<span class="st-rc-chg">' + esc(l.changes[0].f) + ': ' + esc(l.changes[0].to) + '</span>' : '';
      return '<div class="st-rc-item st-rc-' + kind + '">' +
        '<span class="st-rc-badge">' + badge + '</span>' +
        '<span class="st-rc-text"><span class="st-rc-who">' + esc(whoLabel(l)) + '</span> · <b>' + esc(l.module) + '</b> ' +
        esc(l.title) + (change ? ' · ' + change : '') + '</span>' +
        '<span class="st-rc-time">' + esc(shortWhen(l.when)) + '</span></div>';
    }).join('');
  }

  // Refresh the strip whenever the activity board re-renders with new data.
  if (typeof renderActivityBoard === 'function') {
    const _origRender = renderActivityBoard;
    renderActivityBoard = function () {
      _origRender.apply(this, arguments);
      renderStrip();
      renderRecentBar();
    };
  }

  // Tap the strip to open the Live Activity tab.
  window.openRecentStripActivity = function () {
    if (typeof switchTab === 'function') switchTab('activity');
  };

  setInterval(() => {
    ensureFeed();
    renderStrip();
    renderRecentBar();
  }, 3000);

  document.addEventListener('DOMContentLoaded', renderStrip);
})();
