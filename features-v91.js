/* =========================================================
 * SUMAIYA TELECOM v91 — Live Staff Activities (owner only) + header clock styles
 * Loaded after features-v80.js. Uses globals from app.js (safeSave, userKey, fbDb,
 * getShopCloudDocRef, currentActorStamp, currentRoleContext, clockPrefs, escapeHtml).
 * ========================================================= */

/* ---------- 1. Activity log: diff every local save against the previous saved state ---------- */

const ACT_LOG_SUB = 'activity_logs';
const ACT_SOUND_KEY = 'st_activity_sound_v1';
// Saved localStorage keys that are logged, and the module name shown on the card
const ACT_SOURCES = {
  st_cash_ios_v3: { kind: 'list', module: 'Cashbook' },
  st_jobs_ios_v3: { kind: 'list', module: 'Service' },          // kind === 'TC' rows show as TC Service
  st_stock_ios_v3: { kind: 'list', module: 'Stock' },
  st_parties_ios_v3: { kind: 'parties', module: 'Khata' },
  st_notes_v1: { kind: 'orders', module: 'Order' }
};
const ACT_MODULE_FILTERS = ['Cashbook', 'Stock', 'Khata', 'Order', 'Service', 'TC Service'];
// Bookkeeping fields never shown as changes
const ACT_SKIP_FIELDS = new Set(['id', 'enteredBy', 'enteredByEmail', 'enteredRole', 'enteredAt', 'editedBy', 'editedByEmail',
  'editedRole', 'editedAt', 'createdAt', 'updatedAt', 'photo', 'billPhoto', 'lockValue', 'lockType', 'pattern', 'tcRefId',
  'copiedFromId', 'deliveryCashId', 'advCashId', 'supplierId', 'supplierName', 'refId', 'source', 'linkedJobId', 'autoSource',
  'staffUid', 'ownerUid', 'removeAdvOnDelete', 'paymentMode']);
const ACT_LABELS = {
  amt: 'Amount', mode: 'Mode', type: 'Type', desc: 'Description', date: 'Date', time: 'Time', cost: 'Total Bill',
  adv: 'Advance', pay: 'Payment', svc: 'Service', serviceStatus: 'Status', status: 'Status', name: 'Name', phone: 'Phone',
  model: 'Model', fault: 'Fault', qty: 'Qty', compat: 'Compatible', cat: 'Category', note: 'Note', custName: 'Customer',
  items: 'Items', totalAmount: 'Total', advanceAmount: 'Advance', orderStatus: 'Order Status', delivered: 'Delivered',
  deliveryDate: 'Delivery Date', outcome: 'Outcome', payMode: 'Pay Mode', balMode: 'Balance Mode', collectDate: 'Collection Date',
  note2: 'Note', lowAlertQty: 'Low Alert Qty', sellPrice: 'Sell Price', price: 'Price', title: 'Title', details: 'Details'
};
const ACT_MONEY = new Set(['amt', 'cost', 'adv', 'totalAmount', 'advanceAmount', 'price', 'sellPrice', 'balCash', 'balOnline', 'payCash', 'payOnline']);
const ACT_VALUE_LABELS = {
  pay: { UNPAID: 'Unpaid', ADVANCE: 'Advance Paid', PAID: 'Paid' },
  serviceStatus: { TC_SERVICE: 'Tc Service', PROCESSING: 'Processing', COMPLETE: 'Complete', FAILED: 'Failed' },
  type: { IN: 'IN', OUT: 'OUT', GAVE: 'Gave', GOT: 'Got', RETURN: 'Return' },
  svc: { PICKUP: 'Pickup', DELIVERY: 'Delivery', SUBMIT: 'Submit', COLLECT: 'Collect' },
  mode: { CASH: 'Cash', ONLINE: 'Online', UPI: 'Online / UPI', SPLIT: 'Cash + Online' }
};

let actLogs = [];
let actUnsub = null;
let actFirstSnapDone = false;
let actAudio = null;
let actSoundOn = (function () { try { return localStorage.getItem(ACT_SOUND_KEY) === '1'; } catch (e) { return false; } })();

function actFmtMoney(v) { return '₹' + (Number(v) || 0).toLocaleString('en-IN'); }
function actFmtValue(k, v) {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (ACT_VALUE_LABELS[k] && ACT_VALUE_LABELS[k][v] !== undefined) return ACT_VALUE_LABELS[k][v];
  if (ACT_MONEY.has(k)) return actFmtMoney(v);
  return String(v);
}
function actSummaryText(module, it) {
  if (module === 'Cashbook') {
    const money = it.mode === 'SPLIT' ? `Cash ${actFmtMoney(it.cashAmt)} + Online ${actFmtMoney(it.onlineAmt)}`
      : (it.mode === 'ONLINE' || it.mode === 'UPI') ? `Online ${actFmtMoney(it.amt)}` : `Cash ${actFmtMoney(it.amt)}`;
    return `${it.type === 'IN' ? 'IN' : 'OUT'} · ${money}${it.desc ? ' — ' + it.desc : ''}`;
  }
  if (module === 'Service' || module === 'TC Service') {
    return `${it.fault || 'Service'} · Total ${actFmtMoney(it.cost)}, Adv ${actFmtMoney(it.adv)}, ${ACT_VALUE_LABELS.pay[it.pay] || 'Unpaid'}`;
  }
  if (module === 'Stock') return `Qty ${it.qty ?? '—'} · ${actFmtMoney(it.cost)}${it.cat ? ' · ' + it.cat : ''}`;
  if (module === 'Order') return `Total ${actFmtMoney(it.totalAmount)}, Adv ${actFmtMoney(it.advanceAmount)} · ${it.status || 'Order'}`;
  return '';
}
function actTitleText(module, it) {
  if (module === 'Cashbook') return it.desc || (it.type === 'IN' ? 'Cash IN' : 'Cash OUT');
  if (module === 'Service' || module === 'TC Service') return `${it.name || 'Customer'} — ${it.model || 'Device'}`;
  if (module === 'Stock') return it.name || 'Stock item';
  if (module === 'Order') return `${it.custName || 'Customer'} — ${it.items || it.title || 'Order'}`;
  return it.name || 'Khata';
}

// Flattens one saved value into id -> { module, item, title, detail }
function actFlatten(src, data) {
  const map = new Map();
  if (src.kind === 'list') {
    (Array.isArray(data) ? data : []).forEach(it => {
      if (!it || !it.id) return;
      const module = (src.module === 'Service' && it.kind === 'TC') ? 'TC Service' : src.module;
      map.set(it.id, { module, item: it, title: actTitleText(module, it), detail: actSummaryText(module, it) });
    });
  } else if (src.kind === 'parties') {
    (Array.isArray(data) ? data : []).forEach(p => {
      if (!p || !p.id) return;
      const kind = p.type === 'SUPPLIER' ? 'Supplier' : 'Customer';
      map.set(p.id, { module: 'Khata', item: p, title: p.name || 'Khata account', detail: `${kind} account${p.phone ? ' · ' + p.phone : ''}` });
      (Array.isArray(p.entries) ? p.entries : []).forEach(e => {
        if (!e || !e.id) return;
        map.set('E:' + p.id + '/' + e.id, { module: 'Khata', item: e, title: `${p.name || 'Khata'} — ${ACT_VALUE_LABELS.type[e.type] || e.type || 'Entry'}`,
          detail: `${actFmtMoney(e.amt)}${e.note ? ' · ' + e.note : ''}` });
      });
    });
  } else if (src.kind === 'orders') {
    const orders = data && Array.isArray(data.orders) ? data.orders : [];
    orders.forEach(o => {
      if (!o || !o.id) return;
      map.set(o.id, { module: 'Order', item: o, title: actTitleText('Order', o), detail: actSummaryText('Order', o) });
    });
  }
  return map;
}

// Field-level changes between two versions of the same record (scalar fields only).
function actDiffFields(a, b) {
  const out = [];
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  keys.forEach(k => {
    if (ACT_SKIP_FIELDS.has(k)) return;
    const va = a ? a[k] : undefined, vb = b ? b[k] : undefined;
    if ((va !== null && typeof va === 'object') || (vb !== null && typeof vb === 'object')) return;
    const sa = (va === undefined || va === null) ? '' : String(va);
    const sb = (vb === undefined || vb === null) ? '' : String(vb);
    if (sa === sb) return;
    out.push({ f: ACT_LABELS[k] || k, from: actFmtValue(k, va), to: actFmtValue(k, vb) });
  });
  return out.slice(0, 12);
}

// Called from safeSave() BEFORE the new value is written, so localStorage still holds the previous state.
// Cloud pulls write localStorage directly (not via safeSave), so remote changes are never logged as local actions.
function recordActivityFromSave(key, data) {
  try {
    const src = ACT_SOURCES[key];
    if (!src || !currentUser || !getShopCloudDocRef()) return;
    if (typeof isApplyingRemoteCloudData !== 'undefined' && isApplyingRemoteCloudData) return;
    const raw = window.localStorage.getItem(userKey(key));
    if (raw === null) return; // first ever save on this device: nothing to compare against
    const oldMap = actFlatten(src, JSON.parse(raw));
    const newMap = actFlatten(src, data);
    const out = [];
    newMap.forEach((rec, id) => {
      if (!oldMap.has(id)) out.push({ action: 'ADD', module: rec.module, title: rec.title, detail: rec.detail, changes: [] });
      else {
        const changes = actDiffFields(oldMap.get(id).item, rec.item);
        if (changes.length) out.push({ action: 'EDIT', module: rec.module, title: rec.title, detail: rec.detail, changes });
      }
    });
    oldMap.forEach((rec, id) => {
      if (!newMap.has(id)) out.push({ action: 'DELETE', module: rec.module, title: rec.title, detail: rec.detail, changes: [] });
    });
    out.forEach(e => writeActivityLog(e));
  } catch (e) { console.warn('[activity] diff failed', e); }
}

function writeActivityLog(e) {
  const ref = getShopCloudDocRef();
  if (!ref) return;
  const st = currentActorStamp();
  ref.collection(ACT_LOG_SUB).add({
    ownerUid: activeShopOwnerUid,
    ts: firebase.firestore.FieldValue.serverTimestamp(),
    tsClient: new Date().toISOString(),
    actorName: String(st.enteredBy || 'User').slice(0, 80),
    actorEmail: String(st.enteredByEmail || '').slice(0, 120),
    actorRole: st.enteredRole === 'STAFF' ? 'STAFF' : 'OWNER',
    action: e.action,
    module: e.module,
    title: String(e.title || '').slice(0, 160),
    detail: String(e.detail || '').slice(0, 300),
    changes: (e.changes || []).slice(0, 12).map(c => ({ f: String(c.f).slice(0, 40), from: String(c.from).slice(0, 120), to: String(c.to).slice(0, 120) }))
  }).catch(err => console.warn('[activity] write failed', err));
}

/* ---------- 2. Owner board: live listener, filters, summary, timeline cards ---------- */

function setActConn(text, color) {
  const el = document.getElementById('actConn');
  if (el) { el.innerText = text; el.style.color = color; }
}
function actDateKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function actFmtClock(d) {
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0'); const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12; return `${String(h).padStart(2, '0')}:${m} ${ap}`;
}
function actRel(d) {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  const k = actDateKey(d);
  if (k === actDateKey(new Date())) return 'Today';
  const y = new Date(); y.setDate(y.getDate() - 1);
  return k === actDateKey(y) ? 'Yesterday' : k;
}

function ensureActivityListener() {
  if (actUnsub || !currentRoleContext || currentRoleContext.isStaff) return;
  const ref = getShopCloudDocRef();
  if (!ref) { setActConn('Cloud not connected', '#f59e0b'); return; }
  actUnsub = ref.collection(ACT_LOG_SUB).orderBy('ts', 'desc').limit(400).onSnapshot(snap => {
    if (actFirstSnapDone) {
      snap.docChanges().forEach(ch => {
        if (ch.type === 'added' && ch.doc.data().action === 'DELETE' && actSoundOn) playActivityBeep();
      });
    }
    actLogs = snap.docs.map(d => {
      const x = d.data();
      const when = x.ts && x.ts.toDate ? x.ts.toDate() : new Date(x.tsClient || Date.now());
      return { id: d.id, ...x, when };
    });
    actFirstSnapDone = true;
    setActConn('● Live', '#4ade80');
    renderActivityBoard();
  }, () => {
    setActConn('⚠️ Activity feed unavailable', '#f59e0b');
    actUnsub = null; // allow a retry on the next open
  });
}

function setActivitySound(on) {
  actSoundOn = !!on;
  try { localStorage.setItem(ACT_SOUND_KEY, on ? '1' : '0'); } catch (e) {}
  if (on) playActivityBeep(); // also unlocks audio on this user gesture
}
function playActivityBeep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!actAudio) actAudio = new AC();
    if (actAudio.state === 'suspended') actAudio.resume();
    const t = actAudio.currentTime;
    const o = actAudio.createOscillator(), g = actAudio.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(actAudio.destination);
    o.start(t); o.stop(t + 0.4);
  } catch (e) {}
}

function actPassesFilters(l, f) {
  if (f.staff !== 'ALL' && l.actorName !== f.staff) return false;
  if (f.module !== 'ALL' && l.module !== f.module) return false;
  if (f.action !== 'ALL' && l.action !== f.action) return false;
  if (f.date !== 'ALL') {
    const k = actDateKey(l.when);
    const today = new Date(), yest = new Date(); yest.setDate(yest.getDate() - 1);
    if (f.date === 'TODAY' && k !== actDateKey(today)) return false;
    if (f.date === 'YESTERDAY' && k !== actDateKey(yest)) return false;
    if (f.date === 'CUSTOM' && f.custom && k !== f.custom) return false;
  }
  return true;
}

function actCardHtml(l) {
  const del = l.action === 'DELETE';
  const recent = (Date.now() - l.when.getTime()) < 5 * 60 * 1000;
  const badge = l.action === 'ADD' ? '<span class="act-badge add">+ Added</span>'
    : l.action === 'EDIT' ? '<span class="act-badge edit">⚡ Edited</span>' : '<span class="act-badge del">🗑️ DELETED</span>';
  const who = `<b>${escapeHtml(l.actorName || 'User')}</b> <span class="act-role">(${l.actorRole === 'OWNER' ? 'Owner' : 'Staff'})</span>`;
  const alert = del ? `<div class="act-alert">🚨 CRITICAL ACTION ALERT</div>
      <div class="act-del-item">Deleted Item: ${escapeHtml(l.title || '')}${l.detail ? ' (' + escapeHtml(l.detail) + ')' : ''}</div>` : '';
  const changes = (l.action === 'EDIT' && Array.isArray(l.changes)) ? l.changes.map(c =>
    `<div class="act-chg"><span class="act-f">${escapeHtml(c.f)}:</span> <s>${escapeHtml(c.from)}</s> → <b>${escapeHtml(c.to)}</b></div>`).join('') : '';
  const detailLine = (!del && l.detail) ? `<div class="act-detail">${escapeHtml(l.detail)}</div>` : '';
  return `<div class="act-row">
      <span class="act-dot${del ? ' warn' : ''}">${del ? '⚠️' : ''}</span>
      <div class="act-card${del ? ' is-del' : ''}">
        <div class="act-head">${badge}<span class="act-mod">${escapeHtml(l.module)}</span>
          <span class="act-live${recent ? ' on' : ''}">${recent ? 'LIVE' : ''}</span></div>
        ${alert}
        <div class="act-who">${who}</div>
        ${del ? '' : `<div class="act-title">${escapeHtml(l.title || '')}</div>`}
        ${detailLine}${changes}
        <div class="act-time">${actFmtClock(l.when)} (${actRel(l.when)})</div>
      </div></div>`;
}

function renderActivityBoard() {
  const box = document.getElementById('actBoard');
  if (!box || !currentRoleContext || currentRoleContext.isStaff) return;
  ensureActivityListener();

  // Staff dropdown: keep the current choice when the list is rebuilt
  const staffSel = document.getElementById('actFStaff');
  if (staffSel) {
    const cur = staffSel.value || 'ALL';
    const names = new Map();
    actLogs.forEach(l => { if (!names.has(l.actorName)) names.set(l.actorName, l.actorRole === 'OWNER' ? 'Owner' : 'Staff'); });
    staffSel.innerHTML = '<option value="ALL">All Staffs</option>' +
      Array.from(names.entries()).map(([n, r]) => `<option value="${escapeHtml(n)}">${escapeHtml(n)} (${r})</option>`).join('');
    staffSel.value = names.has(cur) ? cur : 'ALL';
  }
  const custom = document.getElementById('actFCustom');
  const dateSel = document.getElementById('actFDate');
  if (custom) custom.style.display = (dateSel && dateSel.value === 'CUSTOM') ? 'block' : 'none';

  const val = id => { const e = document.getElementById(id); return e ? e.value : 'ALL'; };
  const f = { staff: val('actFStaff'), module: val('actFModule'), action: val('actFAction'), date: val('actFDate'), custom: custom ? custom.value : '' };

  // Summary counts are always for today (independent of filters)
  const todayKey = actDateKey(new Date());
  const today = actLogs.filter(l => actDateKey(l.when) === todayKey);
  const cnt = a => today.filter(l => l.action === a).length;
  const sum = document.getElementById('actSummary');
  if (sum) sum.innerHTML = `<span>Today's Actions: <b>${today.length}</b></span>
    <span class="sb add">Add: <b>${cnt('ADD')}</b></span><span class="sb edit">Edit: <b>${cnt('EDIT')}</b></span>
    <span class="sb del">Delete: <b>${cnt('DELETE')}</b></span>`;

  const rows = actLogs.filter(l => actPassesFilters(l, f)).slice(0, 200);
  box.innerHTML = rows.length ? rows.map(actCardHtml).join('')
    : `<div class="act-empty">No activity for these filters yet. New Add, Edit and Delete actions appear here live.</div>`;
}

/* ---------- 3. Header digital clock (4 styles, set in Clock Customize) ---------- */

const HDR_CLOCK_STYLES = ['pill', 'led', 'stack', 'minimal'];
function updateHeaderClock(now) {
  const el = document.getElementById('headerClock');
  if (!el) return;
  const p = (typeof clockPrefs === 'object' && clockPrefs) ? clockPrefs : {};
  if (p.headerVisible === 'no') { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  const style = HDR_CLOCK_STYLES.includes(p.headerStyle) ? p.headerStyle : 'pill';
  let h = now.getHours(), ap = '';
  if (p.format === '12') { ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; }
  const hh = String(h).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0'), ss = String(now.getSeconds()).padStart(2, '0');
  const time = p.seconds === 'yes' ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const date = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]}`;
  const accent = p.color || '#f59e0b';
  el.className = 'hdr-clock hc-' + style;
  el.style.setProperty('--hc-accent', accent);
  el.innerHTML = `<span class="hc-dot"></span><span class="hc-time">${time}</span>${ap ? `<span class="hc-ap">${ap}</span>` : ''}<span class="hc-date">${date}</span>`;
}

/* ---------- 4. Timers ---------- */
// Refresh relative times ("Just now" -> "3 min ago") and the LIVE badge every 30 seconds
setInterval(() => {
  if (typeof activeTabId !== 'undefined' && activeTabId === 'activity') renderActivityBoard();
}, 30000);

/* Node unit-test export (no effect in the browser) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { actFlatten, actDiffFields, recordActivityFromSave, actSummaryText, actFmtValue };
}
