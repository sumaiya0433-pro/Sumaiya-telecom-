/* v250: Settings > Backup mein "App Version" card.
   - Running build (build-info.js) kab apply hua, yeh device par record hota hai.
   - Latest deployed build (version.json, GitHub Action se) ko check karta hai.
   - Status: up-to-date / update available / not stamped / offline. */
(function () {
  'use strict';
  const APPLIED_KEY = 'st_build_applied_v1';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmt(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function runningBuild() {
    return window.SUMAIYA_BUILD || { version: 'unknown', commit: 'unknown', builtAt: '' };
  }

  // Pehli baar jab yeh build chali, us waqt ka timestamp save karo
  function recordApplied() {
    const cur = runningBuild();
    let rec = {};
    try { rec = JSON.parse(localStorage.getItem(APPLIED_KEY) || '{}') || {}; } catch (e) {}
    if (rec.version !== cur.version || rec.commit !== cur.commit) {
      rec = { version: cur.version, commit: cur.commit, builtAt: cur.builtAt, appliedAt: new Date().toISOString() };
      try { localStorage.setItem(APPLIED_KEY, JSON.stringify(rec)); } catch (e) {}
    }
    return rec;
  }

  async function fetchLatest() {
    try {
      const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return { state: 'notstamped' };
      const j = await r.json();
      return { state: 'ok', latest: j };
    } catch (e) {
      return { state: 'offline' };
    }
  }

  function statusOf(cur, res) {
    if (res.state === 'offline') return { kind: 'offline', text: '⚠️ Abhi check nahi ho paya (internet ya server).' };
    if (res.state === 'notstamped') return { kind: 'notstamped', text: 'ℹ️ Server par version info nahi hai (GitHub stamp abhi nahi chala).' };
    const L = res.latest || {};
    if (cur.commit === 'manual' || cur.commit === 'unknown') {
      return { kind: 'update', text: '🟡 Ye build GitHub se stamp nahi hai. Latest: ' + esc(L.version) + ' (' + esc(L.commit) + '). Page reload karein.' };
    }
    if (L.commit && L.commit !== cur.commit) {
      return { kind: 'update', text: '🟡 Naya version deploy hua hai (' + esc(L.version) + ' · ' + esc(L.commit) + '). Reload karein.' };
    }
    return { kind: 'ok', text: '✅ Latest version par chal raha hai.' };
  }

  function render(rec, res) {
    const card = document.getElementById('appVersionCard');
    if (!card) return;
    const cur = runningBuild();
    const st = statusOf(cur, res);
    const L = res.latest || {};
    const color = st.kind === 'ok' ? '#2e7d32' : st.kind === 'update' ? '#b26a00' : '#666';
    card.innerHTML =
      '<div style="font-weight:800; margin-bottom:6px;">🚀 App Version</div>' +
      '<div style="font-size:13px; line-height:1.6;">' +
      '<div>Chal raha hai: <b>' + esc(cur.version) + '</b> · commit <code>' + esc(cur.commit) + '</code></div>' +
      '<div>Apply hua: <b>' + esc(fmt(rec.appliedAt)) + '</b></div>' +
      '<div>Latest deploy: <b>' + esc(L.version || '—') + '</b> · commit <code>' + esc(L.commit || '—') + '</code></div>' +
      '<div>Deploy time: ' + esc(fmt(L.builtAt)) + '</div>' +
      '</div>' +
      '<div style="margin-top:8px; padding:6px 8px; border-radius:8px; font-weight:700; color:' + color + ';">' + st.text + '</div>' +
      '<div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap;">' +
      '<button type="button" class="btn-customize-mini" id="appVerCheckBtn">🔄 Check Again</button>' +
      (st.kind === 'update' ? '<button type="button" class="btn-customize-mini" id="appVerReloadBtn">⬇️ Reload Now</button>' : '') +
      '</div>';
    const b1 = document.getElementById('appVerCheckBtn');
    if (b1) b1.onclick = refresh;
    const b2 = document.getElementById('appVerReloadBtn');
    if (b2) b2.onclick = () => location.reload();
  }

  async function refresh() {
    const rec = recordApplied();
    const res = await fetchLatest();
    render(rec, res);
  }

  function mountCard() {
    const pane = document.getElementById('settingsPaneBackup');
    if (!pane || document.getElementById('appVersionCard')) return;
    const card = document.createElement('div');
    card.id = 'appVersionCard';
    card.className = 'form-card';
    card.style.cssText = 'padding:10px; margin-bottom:12px;';
    // App Version card sabse upar (Cloud Sync Log uske neeche rehta hai)
    pane.insertBefore(card, pane.firstChild);
    refresh();
  }

  window.addEventListener('DOMContentLoaded', () => {
    recordApplied();
    setTimeout(mountCard, 800);
    // Settings > Backup tab kholne par status dobara check ho
    document.addEventListener('click', e => {
      if (e.target && e.target.closest && e.target.closest('#setSubBackupBtn')) setTimeout(refresh, 150);
    });
    setInterval(refresh, 5 * 60 * 1000);
  });
})();
