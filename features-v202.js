/* ===== v202: Settings → 8. ⚡ Quick Settings (one-tap controls) and 9. 🏷️ Tagline ===== */
(function () {
  'use strict';
  if (window.__v202Loaded) return; window.__v202Loaded = true;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const THEMES = [
    { id: 'amber', name: 'Amber', c: '#f59e0b' },
    { id: 'cyan', name: 'Cyan', c: '#06b6d4' },
    { id: 'green', name: 'Green', c: '#10b981' },
    { id: 'purple', name: 'Purple', c: '#a855f7' },
    { id: 'cyber', name: 'Neon', c: '#f472b6' },
    { id: 'light', name: 'Light', c: '#e2e8f0' }
  ];
  const LAYOUTS = [{ id: 'auto', label: '🔄 Auto' }, { id: 'mobile', label: '📱 Mobile' }, { id: 'desktop', label: '🖥️ Desktop' }];

  // ---------- helpers that read the live app state ----------
  const curTheme = () => (document.body && document.body.getAttribute('data-theme')) || 'amber';
  const curLayout = () => { const s = $('displayLayoutModeSelect'); return s ? s.value : 'auto'; };
  const tagState = () => (typeof getShopTagline === 'function') ? getShopTagline() : { text: '', emoji: '', anim: true };
  const binCount = () => { const b = $('recycleCountBadge'); return b ? (b.textContent || '0').trim() : '0'; };
  const safeCall = (fn) => { try { if (typeof fn === 'function') return fn(); } catch (e) { console.error('v202', e); } };

  // ---------- actions ----------
  function go(sub) { if (typeof switchSettingsSubTab === 'function') switchSettingsSubTab(sub); }
  function pickTheme(id) { safeCall(() => setTheme(id)); renderQuick(); }
  function pickLayout(id) {
    const s = $('displayLayoutModeSelect');
    if (s) { s.value = id; safeCall(() => saveDisplayPreferencesFromUI()); }
    renderQuick();
  }
  function toggleAnim() {
    const cb = $('shopTagAnimInp');
    if (!cb) return;
    cb.checked = !tagState().anim;
    // Pehle text input ko current value se bharo, phir normal save (cloud sync bhi hoga)
    if (!$('shopTagTextInp').value) $('shopTagTextInp').value = tagState().text;
    safeCall(() => saveShopTagline());
    renderQuick();
  }

  // ---------- 8. Quick Settings pane ----------
  function renderQuick() {
    const pane = $('settingsPaneQuick');
    if (!pane) return;
    const t = curTheme(), L = curLayout(), tag = tagState(), bins = binCount();
    const themeName = (THEMES.find(x => x.id === t) || { name: t }).name;

    pane.innerHTML = `
      <div class="qs-hero">
        <div class="qs-hero-top">
          <span class="qs-badge">⚡ 8</span>
          <div>
            <div class="qs-title">Quick Settings</div>
            <div class="qs-sub">Zaroori controls ek hi jagah</div>
          </div>
        </div>
        <div class="qs-chips">
          <span class="qs-chip">🎨 ${esc(themeName)}</span>
          <span class="qs-chip">🖥️ ${esc(LAYOUTS.find(x => x.id === L)?.label || L)}</span>
          <span class="qs-chip">${esc(tag.emoji)} ${esc(tag.text)}</span>
        </div>
      </div>

      <div class="qs-label">🎨 Theme</div>
      <div class="qs-swatches">
        ${THEMES.map(th => `
          <button type="button" class="qs-swatch${th.id === t ? ' on' : ''}" onclick="qsPickTheme('${th.id}')">
            <span class="qs-dot" style="background:${th.c};"></span>
            <span>${esc(th.name)}</span>
          </button>`).join('')}
      </div>

      <div class="qs-label">🖥️ Layout</div>
      <div class="qs-seg">
        ${LAYOUTS.map(l => `<button type="button" class="qs-seg-btn${l.id === L ? ' on' : ''}" onclick="qsPickLayout('${l.id}')">${l.label}</button>`).join('')}
      </div>

      <div class="qs-label">⚡ Actions</div>
      <div class="qs-tiles">
        <button type="button" class="qs-tile" onclick="qsGo('tagline')">
          <span class="qs-ico" style="--c:#f59e0b;">🏷️</span>
          <span class="qs-tile-t">Tagline</span>
          <span class="qs-tile-s">${esc(tag.text)}</span>
        </button>
        <button type="button" class="qs-tile" onclick="qsGo('tools')">
          <span class="qs-ico" style="--c:#38bdf8;">🧰</span>
          <span class="qs-tile-t">Tools &amp; PIN</span>
          <span class="qs-tile-s">Buttons &amp; lock</span>
        </button>
        <button type="button" class="qs-tile" onclick="qsGo('recycle')">
          <span class="qs-ico" style="--c:#f87171;">♻️</span>
          <span class="qs-tile-t">Recycle Bin</span>
          <span class="qs-tile-s">${esc(bins)} item(s)</span>
        </button>
        <button type="button" class="qs-tile" onclick="qsGo('gdrive')">
          <span class="qs-ico" style="--c:#34d399;">☁️</span>
          <span class="qs-tile-t">Drive</span>
          <span class="qs-tile-s">Cloud backup</span>
        </button>
        <button type="button" class="qs-tile" onclick="qsAnim()">
          <span class="qs-ico" style="--c:#a78bfa;">🏃</span>
          <span class="qs-tile-t">Running</span>
          <span class="qs-tile-s"><span class="qs-switch${tag.anim ? ' on' : ''}"></span></span>
        </button>
        <button type="button" class="qs-tile" onclick="qsBackup()">
          <span class="qs-ico" style="--c:#fbbf24;">💾</span>
          <span class="qs-tile-t">Backup file</span>
          <span class="qs-tile-s">Download now</span>
        </button>
        <button type="button" class="qs-tile" onclick="qsSyncLog()">
          <span class="qs-ico" style="--c:#94a3b8;">🩺</span>
          <span class="qs-tile-t">Sync log</span>
          <span class="qs-tile-s">Copy for support</span>
        </button>
      </div>

      <div class="qs-label">🧭 Sab sections</div>
      <div class="qs-jump">
        ${[['backup', '1 Backup'], ['gdrive', '2 Drive'], ['recycle', '3 Bin'], ['display', '4 Display'], ['theme', '5 Theme'], ['customize', '6 Customize'], ['tools', '7 Tools'], ['quick', '8 Quick'], ['tagline', '9 Tagline']]
          .map(([k, l]) => `<button type="button" class="qs-jump-btn" onclick="qsGo('${k}')">${l}</button>`).join('')}
      </div>`;
  }

  // ---------- 9. Tagline pane: preview + moved tagline card ----------
  function renderTagPreview() {
    const box = $('qsTagPreview');
    if (!box) return;
    const text = ($('shopTagTextInp') || {}).value || tagState().text;
    const custom = (($('shopTagEmojiInp') || {}).value || '').trim();
    const emoji = custom || ((typeof shopTagDraft !== 'undefined' && shopTagDraft && shopTagDraft.emoji) || tagState().emoji);
    const anim = ($('shopTagAnimInp') || {}).checked;
    box.innerHTML = `<span class="qs-tag-ico${anim ? ' run' : ''}">${esc(emoji)}</span><span class="qs-tag-txt">${esc(text)}</span>`;
  }

  function buildTagPane() {
    const pane = $('settingsPaneTagline');
    const card = document.querySelector('.shop-tag-set');
    if (!pane || !card) return;
    pane.innerHTML = `
      <div class="qs-hero qs-hero-tag">
        <div class="qs-hero-top">
          <span class="qs-badge">🏷️ 9</span>
          <div>
            <div class="qs-title">Tagline</div>
            <div class="qs-sub">Photo ke neeche dikhne wali line</div>
          </div>
        </div>
        <div id="qsTagPreview" class="qs-tag-preview"></div>
      </div>`;
    pane.appendChild(card);
    ['shopTagTextInp', 'shopTagEmojiInp', 'shopTagAnimInp'].forEach(id => {
      const el = $(id);
      if (el) el.addEventListener('input', renderTagPreview);
      if (el) el.addEventListener('change', renderTagPreview);
    });
    document.querySelectorAll('.shop-tag-emo-btn').forEach(b => b.addEventListener('click', () => setTimeout(renderTagPreview, 0)));
    renderTagPreview();
  }

  // ---------- sub-tab buttons and panes ----------
  function buildPanes() {
    const bar = document.querySelector('.settings-sub-bar');
    if (!bar || $('setSubQuickBtn')) return;
    const mk = (id, label, sub) => {
      const b = document.createElement('button');
      b.type = 'button'; b.id = id; b.className = 'settings-sub-btn';
      b.textContent = label; b.onclick = () => switchSettingsSubTab(sub);
      return b;
    };
    bar.appendChild(mk('setSubQuickBtn', '⚡ 8. Quick', 'quick'));
    bar.appendChild(mk('setSubTaglineBtn', '🏷️ 9. Tagline', 'tagline'));
    bar.style.gridTemplateColumns = 'repeat(auto-fit, minmax(82px, 1fr))';

    const q = document.createElement('div');
    q.id = 'settingsPaneQuick'; q.className = 'cloud-card qs-pane'; q.style.display = 'none';
    const t = document.createElement('div');
    t.id = 'settingsPaneTagline'; t.className = 'cloud-card qs-pane'; t.style.display = 'none';
    bar.parentNode.insertBefore(q, bar.nextSibling);
    bar.parentNode.insertBefore(t, q.nextSibling);
    buildTagPane();
  }

  // switchSettingsSubTab ko wrap karte hain: 8 aur 9 ke panes ko chhupao / dikhao
  function wrapSwitch() {
    const orig = window.switchSettingsSubTab;
    if (typeof orig !== 'function' || orig.__v202) return;
    const wrapped = function (sub) {
      if (sub !== 'quick' && sub !== 'tagline') {
        ['settingsPaneQuick', 'settingsPaneTagline'].forEach(id => { const p = $(id); if (p) p.style.display = 'none'; });
        ['setSubQuickBtn', 'setSubTaglineBtn'].forEach(id => { const b = $(id); if (b) b.className = 'settings-sub-btn'; });
        return orig.apply(this, arguments);
      }
      orig('backup');                                   // baaki sab panes chhupa do
      ['setSubBackupBtn', 'setSubToolsBtn'].forEach(id => { const b = $(id); if (b) b.className = 'settings-sub-btn'; });
      ['settingsPaneBackup', 'settingsPaneTools'].forEach(id => { const p = $(id); if (p) p.style.display = 'none'; });
      const pane = $(sub === 'quick' ? 'settingsPaneQuick' : 'settingsPaneTagline');
      const btn = $(sub === 'quick' ? 'setSubQuickBtn' : 'setSubTaglineBtn');
      if (btn) btn.className = 'settings-sub-btn active';
      if (pane) pane.style.display = 'block';
      if (sub === 'quick') renderQuick(); else { loadTagUi(); }
    };
    wrapped.__v202 = true;
    window.switchSettingsSubTab = wrapped;
  }
  function loadTagUi() {
    safeCall(() => loadShopTaglineSettingsUI());
    renderTagPreview();
  }

  // ---------- Global handlers used by the buttons ----------
  window.qsGo = go;
  window.qsPickTheme = pickTheme;
  window.qsPickLayout = pickLayout;
  window.qsAnim = toggleAnim;
  window.qsBackup = () => safeCall(() => exportFullBackupFile());
  window.qsSyncLog = () => safeCall(() => copySyncLog());

  function init() {
    try {
      buildPanes();
      wrapSwitch();
    } catch (e) { console.error('v202 settings init failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
