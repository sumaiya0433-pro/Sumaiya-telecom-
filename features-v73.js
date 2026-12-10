/* =========================================================
 * SUMAIYA TELECOM v73 — Smart Business Features
 * Loaded after app.js. All data is stored inside existing records
 * (jobs, stock, phoneDeals, cash) so the existing Firestore and
 * Google Drive sync carries it with no Firestore rules change.
 * Pure logic (no DOM) is exported for Node unit tests. UI text is English.
 * ========================================================= */

const WARRANTY_OPTIONS = [
  { v: '0', label: 'No Warranty' },
  { v: '7', label: '7 Days' },
  { v: '15', label: '15 Days' },
  { v: '30', label: '1 Month' },
  { v: '90', label: '3 Months' }
];

let jobQuickFilter = 'ALL';          // ALL | TODAY_DELIVERY | FOLLOWUP
let profitState = { kind: 'today', from: '', to: '' };
let _scanStream = null, _scanTimer = null, _scanMode = 'search', _scanBusy = false;

/* ---------- date helpers (ISO YYYY-MM-DD) ---------- */
function addDaysIso(iso, days) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(days || 0));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function daysBetweenIso(a, b) {
  const pa = String(a || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const pb = String(b || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!pa || !pb) return 0;
  return Math.round((Date.UTC(+pb[1], +pb[2] - 1, +pb[3]) - Date.UTC(+pa[1], +pa[2] - 1, +pa[3])) / 86400000);
}
function displayIso(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '—';
}

/* ---------- warranty ---------- */
function warrantyStartIso(job) {
  return chronoDateKey(job.deliveredDate) || chronoDateKey(job.deliveryDate) || chronoDateKey(job.date) || '';
}
function warrantyInfo(job, today) {
  const t = today || getTodayString();
  if (job.warrantyDays === undefined || job.warrantyDays === null || job.warrantyDays === '') {
    return { status: 'unset', days: null, expiry: '', label: 'Warranty not set' };
  }
  const days = Number(job.warrantyDays) || 0;
  if (days <= 0) return { status: 'none', days: 0, expiry: '', label: 'No Warranty' };
  const label = (WARRANTY_OPTIONS.find(o => o.v === String(days)) || { label: days + ' Days' }).label;
  const expiry = addDaysIso(warrantyStartIso(job), days);
  if (!expiry) return { status: 'unset', days, expiry: '', label };
  return { status: t <= expiry ? 'active' : 'expired', days, expiry, label };
}
function warrantyOptionsHtml(selected) {
  const sel = (selected === undefined || selected === null) ? '' : String(selected);
  return `<option value="" ${sel === '' ? 'selected' : ''}>Select Warranty</option>` +
    WARRANTY_OPTIONS.map(o => `<option value="${o.v}" ${sel === o.v ? 'selected' : ''}>${o.label}</option>`).join('');
}
function jobWarrantySlipRows(job) {
  const rows = [];
  if (job.deliveryDate) rows.push(['Expected Delivery', displayIso(chronoDateKey(job.deliveryDate))]);
  const w = warrantyInfo(job);
  let text;
  if (w.status === 'unset') text = 'Not set';
  else if (w.status === 'none') text = 'No Warranty';
  else text = `${w.label} - valid till ${displayIso(w.expiry)} (${w.status === 'active' ? 'ACTIVE' : 'EXPIRED'})`;
  rows.push(['Warranty', text]);
  return rows;
}

/* ---------- job form + edit form wiring ---------- */
function jobWarrantyFromForm() {
  const w = document.getElementById('jWarranty') ? document.getElementById('jWarranty').value : '';
  const d = document.getElementById('jDelivDate') ? document.getElementById('jDelivDate').value : '';
  const tm = document.getElementById('jDelivTime') ? document.getElementById('jDelivTime').value : '';
  const out = {};
  if (w !== '') out.warrantyDays = Number(w);
  if (d) out.deliveryDate = d;
  if (tm) out.deliveryTime = tm;
  return out;
}
function resetJobWarrantyFields() {
  const w = document.getElementById('jWarranty'), d = document.getElementById('jDelivDate');
  const tm = document.getElementById('jDelivTime');
  if (w) w.value = '';
  if (d) d.value = '';
  if (tm) tm.value = '';
}
// v197: warranty / expected delivery / delivery time inline with date+time (small)
function editJobWarrantyInlineHtml(item) {
  return `<div class="svc-mini-dt" title="Warranty Period"><span>🛡️</span><select id="ed_jWarranty" class="svc-mini-sel">${warrantyOptionsHtml(item.warrantyDays)}</select></div>
        <div class="svc-mini-dt" title="Expected Delivery"><span>📦</span><input type="date" id="ed_jDelivDate" class="svc-mini-dt-inp" value="${escapeHtml(chronoDateKey(item.deliveryDate) || '')}"></div>
        <div class="svc-mini-dt" title="Delivery Time"><span>⏰</span><input type="time" id="ed_jDelivTime" class="svc-mini-dt-inp" value="${escapeHtml(item.deliveryTime || '')}"></div>`;
}
function editJobWaRowHtml(item) {
  const due = jobDue(item);
  const name = item.name || 'Customer';
  const model = item.model || 'device';
  const readyMsg = `Hello ${name}, your ${model} repair at SUMAIYA TELECOM is complete and ready for pickup. ` +
    (due > 0 ? `Balance due: ₹${due}.` : 'Fully paid.') + ' Thank you!';
  const dueMsg = `Hello ${name}, this is a polite reminder from SUMAIYA TELECOM. Pending balance for your ${model} repair is ₹${due}. Kindly clear it at your convenience. Thank you!`;
  return `<div class="row-split" style="margin-bottom:8px;">
        ${waBtnHtml('📲 Send Ready Message', '#25D366', item.phone, readyMsg)}
        ${due > 0 ? waBtnHtml('💸 Send Due Reminder', '#f59e0b', item.phone, dueMsg) : '<div></div>'}
      </div>`;
}
function editJobWarrantyRowHtml(item) {
  const due = jobDue(item);
  const name = item.name || 'Customer';
  const model = item.model || 'device';
  const readyMsg = `Hello ${name}, your ${model} repair at SUMAIYA TELECOM is complete and ready for pickup. ` +
    (due > 0 ? `Balance due: ₹${due}.` : 'Fully paid.') + ' Thank you!';
  const dueMsg = `Hello ${name}, this is a polite reminder from SUMAIYA TELECOM. Pending balance for your ${model} repair is ₹${due}. Kindly clear it at your convenience. Thank you!`;
  return `<div class="ed-warr-row">
        <select id="ed_jWarranty" class="select-ctrl">${warrantyOptionsHtml(item.warrantyDays)}</select>
        <input type="date" id="ed_jDelivDate" class="input-ctrl" value="${escapeHtml(chronoDateKey(item.deliveryDate) || '')}">
        <input type="time" id="ed_jDelivTime" class="input-ctrl" value="${escapeHtml(item.deliveryTime || '')}">
      </div>
      <div class="row-split" style="margin-bottom:8px;">
        ${waBtnHtml('📲 Send Ready Message', '#25D366', item.phone, readyMsg)}
        ${due > 0 ? waBtnHtml('💸 Send Due Reminder', '#f59e0b', item.phone, dueMsg) : '<div></div>'}
      </div>`;
}
function applyJobWarrantyFromEdit(t) {
  const w = document.getElementById('ed_jWarranty').value;
  if (w === '') delete t.warrantyDays; else t.warrantyDays = Number(w);
  t.deliveryDate = document.getElementById('ed_jDelivDate').value || '';
  const tm = document.getElementById('ed_jDelivTime');
  if (tm) { if (tm.value) t.deliveryTime = tm.value; else delete t.deliveryTime; }
}
function applyJobDeliveredFromEdit(t) {
  const el = document.getElementById('ed_jDelivered');
  if (!el) return;
  if (el.value === 'YES') {
    if (!t.delivered) { t.delivered = true; t.deliveredDate = getTodayString(); }
  } else {
    delete t.delivered;
    delete t.deliveredDate;
  }
}

/* ---------- WhatsApp helpers ---------- */
function normalizePhone(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) d = '91' + d;
  return d;
}
function whatsAppUrl(phone, text) {
  const d = normalizePhone(phone);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
function waBtnHtml(label, color, phone, msg) {
  return `<button type="button" class="btn-slip" style="background:${color};" data-phone="${escapeHtml(phone || '')}" data-msg="${encodeURIComponent(msg)}" onclick="openWhatsAppFromBtn(this)">${label}</button>`;
}
function openWhatsAppFromBtn(btn) {
  const phone = btn.getAttribute('data-phone') || '';
  const text = decodeURIComponent(btn.getAttribute('data-msg') || '');
  if (!normalizePhone(phone)) showToast('No mobile saved. Pick the customer in WhatsApp.');
  window.open(whatsAppUrl(phone, text), '_blank');
}

/* ---------- job quick filters + card extras ---------- */
function jobQuickMatch(job, f) {
  if (!job || isTcJob(job) || job.kind === 'ORDER') return false;
  const today = getTodayString();
  if (f === 'TODAY_DELIVERY') return !job.delivered && chronoDateKey(job.deliveryDate) === today;
  if (f === 'FOLLOWUP') {
    if (job.delivered) return false;
    if (job.outcome === 'READY') return true;
    return jobDue(job) > 0 && daysBetweenIso(chronoDateKey(job.date), today) >= 3;
  }
  return true;
}
function jobQuickChipsHtml() {
  return ''; // v92: Follow-up button removed from the Service section
}
function setJobQuickFilter(key) {
  jobQuickFilter = (jobQuickFilter === key) ? 'ALL' : key;
  renderJobCards();
}
function jobExtraInfoHtml(job) {
  const w = warrantyInfo(job);
  const wStyle = w.status === 'active'
    ? 'background:rgba(34,197,94,0.16);color:#4ade80;border:1px solid rgba(34,197,94,0.4);'
    : (w.status === 'expired'
      ? 'background:rgba(248,113,113,0.16);color:#f87171;border:1px solid rgba(248,113,113,0.4);'
      : 'background:rgba(148,163,184,0.14);');
  const wText = w.status === 'active' ? `🛡️ Warranty Active till ${displayIso(w.expiry)}`
    : (w.status === 'expired' ? `⛔ Warranty Expired ${displayIso(w.expiry)}`
      : (w.status === 'none' ? '🛡️ No Warranty' : '🛡️ Warranty not set'));
  const dl = job.delivered
    ? `<span class="chip chip-static" style="background:rgba(34,197,94,0.16);color:#4ade80;">✅ Delivered ${displayIso(job.deliveredDate)}</span>`
    : (job.deliveryDate ? `<span class="chip chip-static">📦 Expected ${displayIso(chronoDateKey(job.deliveryDate))}${job.deliveryTime ? ' ⏰ ' + escapeHtml(time24To12(job.deliveryTime)) : ''}</span>` : '');
  return `<div class="chip-row" style="margin-top:4px;">${dl}<span class="chip chip-static" style="${wStyle}">${wText}</span></div>`;
}

/* ---------- khata + orders WhatsApp ---------- */
function partyDueBtnHtml(party) {
  if (!party || party.type !== 'CUSTOMER') return '';
  const bal = calculatePartyBalance(party);
  const net = bal ? Number(bal.net) || 0 : 0;
  if (net >= 0) return '';
  const dueAmt = Math.abs(net);
  const msg = `Hello ${party.name || 'Customer'}, this is a polite reminder from SUMAIYA TELECOM. Your pending balance is ₹${Math.round(dueAmt * 100) / 100}. Kindly clear it at your convenience. Thank you!`;
  return waBtnHtml('💸 Due Reminder', '#f59e0b', party.phone, msg);
}
function orderWaBtnsHtml(o) {
  const total = Number(o.totalAmount) || 0;
  const adv = Number(o.advanceAmount) || 0;
  const due = (o.dueCollected || o.status === 'Complete Order') ? 0 : Math.max(0, total - adv);
  const name = o.custName || 'Customer';
  const items = o.items || o.title || 'your order';
  const readyMsg = `Hello ${name}, your order (${items}) at SUMAIYA TELECOM is ready for pickup.` +
    (due > 0 ? ` Balance due: ₹${due}.` : ' Fully paid.') + ' Thank you!';
  return waBtnHtml('📲 Ready', '#25D366', o.custPhone, readyMsg);
}

/* ---------- stock: barcode, supplier, edit/add wiring ---------- */
function stockFormExtras() {
  const bc = ((document.getElementById('sBarcode') || {}).value || '').trim();
  const sup = ((document.getElementById('sSupplier') || {}).value || '').trim();
  const rateRaw = ((document.getElementById('sSupplierRate') || {}).value || '').trim();
  const out = { barcode: bc };
  if (sup) out.lastSupplier = sup;
  if (rateRaw !== '') out.lastRate = Number(rateRaw) || 0;
  if (sup || rateRaw !== '') {
    out.supplierHistory = [{ supplier: sup, rate: (rateRaw !== '' ? (Number(rateRaw) || 0) : null), date: getTodayString() }];
  }
  return out;
}
function resetStockFormExtras() {
  ['sBarcode', 'sSupplier', 'sSupplierRate'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
}
function stockExtraHtml(item) {
  return '';
}
function stockEditExtrasHtml(item) {
  return '';
}
function applyStockEditExtras(item) {
  const bc = document.getElementById('ed_sBarcode');
  if (!bc || !item) return;
  item.barcode = bc.value.trim();
  const sup = document.getElementById('ed_sSupplier').value.trim();
  const rateRaw = document.getElementById('ed_sSupRate').value.trim();
  if (sup === '' && rateRaw === '') return;
  const rate = rateRaw === '' ? null : (Number(rateRaw) || 0);
  const prevRate = (item.lastRate === undefined) ? null : item.lastRate;
  const changed = sup !== (item.lastSupplier || '') || rate !== prevRate;
  item.lastSupplier = sup;
  item.lastRate = rate;
  if (changed) {
    item.supplierHistory = (item.supplierHistory || []).concat([{ supplier: sup, rate: rate, date: getTodayString() }]).slice(-10);
  }
}
function previousDifferentRate(item) {
  const h = item.supplierHistory || [];
  const cur = (item.lastRate === undefined) ? null : item.lastRate;
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i].rate !== null && h[i].rate !== undefined && h[i].rate !== cur) return h[i].rate;
  }
  return null;
}

/* ---------- barcode scanner ---------- */
function ensureFeatureModals() {
  if (document.getElementById('featScanModal')) return;
  const html = `
  <div class="modal-curtain" id="featScanModal" style="z-index:9000;">
    <div class="modal-box" style="max-width:420px;">
      <h3>📷 Barcode / QR Scanner</h3>
      <div id="featScanStatus" style="font-size:12px;color:var(--text-sub);margin-bottom:8px;">Point the camera at the barcode or QR code.</div>
      <video id="featScanVideo" playsinline muted style="width:100%;border-radius:12px;background:#000;display:none;"></video>
      <div style="display:flex;gap:6px;margin-top:10px;">
        <input type="text" id="featScanManual" class="input-ctrl" placeholder="Or type / paste the code">
        <button type="button" class="btn-customize-mini" onclick="submitScanManual()">Go</button>
      </div>
      <div class="modal-btn-row"><button type="button" class="btn-cancel-close" onclick="closeBarcodeScanner()">Close</button></div>
    </div>
  </div>
  <div class="modal-curtain" id="featStockActModal" style="z-index:9001;">
    <div class="modal-box" style="max-width:380px;">
      <h3 id="featStockActTitle">Spare Part</h3>
      <div id="featStockActBody" style="font-size:12.5px;margin-bottom:10px;"></div>
      <div class="modal-btn-row"><button type="button" class="btn-cancel-close" onclick="closeStockActModal()">Close</button></div>
    </div>
  </div>
  <div class="modal-curtain" id="featListModal" style="z-index:8990;">
    <div class="modal-box" style="max-width:560px;max-height:88vh;overflow:auto;">
      <h3 id="featListTitle"></h3>
      <div id="featListBody"></div>
      <div class="modal-btn-row" id="featListFoot"><button type="button" class="btn-cancel-close" onclick="closeFeatList()">Close</button></div>
    </div>
  </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}
function stopScanCamera() {
  if (_scanTimer) { clearInterval(_scanTimer); _scanTimer = null; }
  if (_scanStream) { _scanStream.getTracks().forEach(t => t.stop()); _scanStream = null; }
  const v = document.getElementById('featScanVideo');
  if (v) { v.srcObject = null; v.style.display = 'none'; }
}
function closeBarcodeScanner() {
  stopScanCamera();
  const m = document.getElementById('featScanModal');
  if (m) m.style.display = 'none';
}
async function openBarcodeScanner(mode) {
  ensureFeatureModals();
  _scanMode = mode === 'add' ? 'add' : 'search';
  _scanBusy = false;
  document.getElementById('featScanManual').value = '';
  document.getElementById('featScanModal').style.display = 'flex';
  const status = document.getElementById('featScanStatus');
  const video = document.getElementById('featScanVideo');
  const canDetect = ('BarcodeDetector' in window) && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
  if (!canDetect) {
    status.textContent = 'Camera scanning is not supported in this browser. Type or paste the code below.';
    return;
  }
  try {
    _scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    video.srcObject = _scanStream;
    video.style.display = 'block';
    await video.play();
    const detector = new BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e'] });
    status.textContent = 'Scanning...';
    _scanTimer = setInterval(async () => {
      if (_scanBusy) return;
      try {
        const found = await detector.detect(video);
        if (found && found.length && found[0].rawValue) handleScanResult(found[0].rawValue);
      } catch (e) { /* keep scanning */ }
    }, 350);
  } catch (err) {
    status.textContent = 'Camera permission denied or unavailable. Type or paste the code below.';
    stopScanCamera();
  }
}
function handleScanResult(raw) {
  if (_scanBusy) return;
  _scanBusy = true;
  const code = String(raw || '').trim();
  closeBarcodeScanner();
  if (!code) { _scanBusy = false; return; }
  if (_scanMode === 'add') {
    const dup = stockData.find(s => (s.barcode || '') === code);
    const el = document.getElementById('sBarcode');
    if (el) el.value = code;
    showToast(dup ? `Code captured, but it is already used by "${dup.name}".` : 'Barcode captured.');
  } else {
    findAndActOnStockCode(code);
  }
  _scanBusy = false;
}
function submitScanManual() {
  const code = (document.getElementById('featScanManual').value || '').trim();
  if (!code) return showToast('Type or paste a code first.');
  _scanBusy = false;
  handleScanResult(code);
}
function findStockIndexByCode(code) {
  const c = String(code || '').trim().toLowerCase();
  if (!c) return -1;
  return stockData.findIndex(s => String(s.barcode || '').trim().toLowerCase() === c);
}
function findAndActOnStockCode(code) {
  const idx = findStockIndexByCode(code);
  if (idx < 0) return showToast(`No spare part with code ${code}. Add it with + Add Spare.`);
  const it = stockData[idx];
  const search = document.getElementById('stockSearchInput');
  if (search) { search.value = it.name || ''; }
  renderStockCards();
  openStockActModal(idx);
}
function openStockActModal(idx) {
  ensureFeatureModals();
  const it = stockData[idx];
  if (!it) return;
  document.getElementById('featStockActTitle').textContent = '📦 ' + (it.name || 'Spare Part');
  const sell = (it.log || []).filter(l => l.type === 'OUT' && l.sellPrice !== undefined && l.sellPrice !== null).slice(-1)[0];
  document.getElementById('featStockActBody').innerHTML = `
    <div style="margin-bottom:8px;">Current stock: <b>${escapeHtml(it.qty)} pcs</b> &bull; Cost: ₹${escapeHtml(it.cost || 0)}${sell ? ' &bull; Last sell: ₹' + escapeHtml(sell.sellPrice) : ''}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      ${(typeof canStockIn === 'function' ? canStockIn() : hasPerm('canEdit')) ? `<button type="button" class="stk-io-btn stk-io-in" onclick="actStockDo(${idx}, 'IN')">+ Stock In</button>` : ''}
      ${(typeof canStockOut === 'function' ? canStockOut() : !currentRoleContext.isStaff) ? `<button type="button" class="stk-io-btn stk-io-out" onclick="actStockDo(${idx}, 'OUT')">- Stock Out</button>` : ''}
      <button type="button" class="btn-slip" style="background:#5856d6;" onclick="actStockDo(${idx}, 'LOG')">📜 History</button>
    </div>`;
  document.getElementById('featStockActModal').style.display = 'flex';
}
function closeStockActModal() {
  const m = document.getElementById('featStockActModal');
  if (m) m.style.display = 'none';
}
function actStockDo(idx, what) {
  closeStockActModal();
  if (what === 'LOG') return openStockLog(idx);
  openStockTxModal(idx, what);
}

/* ---------- fast-moving + smart reorder ---------- */
function computeFastMoving(stock, days, today) {
  const span = days || 30;
  const t = today || getTodayString();
  const from = addDaysIso(t, -span);
  return (stock || []).map((item, idx) => {
    const outQty = (item.log || []).filter(l => l.type === 'OUT').reduce((s, l) => {
      const k = chronoDateKey(l.date);
      return (k && k >= from && k <= t) ? s + (Number(l.qty) || 0) : s;
    }, 0);
    return { item, idx, outQty, perWeek: Math.round((outQty / span) * 7 * 10) / 10 };
  }).filter(r => r.outQty > 0).sort((a, b) => b.outQty - a.outQty);
}
function getItemLowThreshold(item) {
  return (item && item.lowAlertQty !== undefined && item.lowAlertQty !== null && item.lowAlertQty !== '')
    ? Math.max(0, Number(item.lowAlertQty) || 0)
    : 5;
}

function buildReorderList(stock, opts) {
  opts = opts || {};
  const mode = opts.mode || 'LOW_ALERT'; // 'LOW_ALERT' | 'ZERO_ONLY' | 'CUSTOM_UNDER' | 'ALL_STOCK'
  const customUnder = Math.max(1, Number(opts.customUnder) || 10);
  const rows = [];

  (stock || []).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const curQty = Math.max(0, Number(item.qty) || 0);
    const alertQty = getItemLowThreshold(item);

    let include = false;
    let targetQty = alertQty;
    if (mode === 'ZERO_ONLY') {
      include = (curQty === 0);
      targetQty = Math.max(1, alertQty);
    } else if (mode === 'CUSTOM_UNDER') {
      include = (curQty < customUnder);
      targetQty = customUnder;
    } else if (mode === 'ALL_STOCK') {
      include = true;
      targetQty = Math.max(alertQty, curQty);
    } else {
      // Default 'LOW_ALERT': trigger only when curQty < alertQty (e.g. Alert = 5 -> triggers at 4 or below)
      if (alertQty > 0 && curQty < alertQty) {
        include = true;
        targetQty = alertQty;
      }
    }

    if (!include) return;
    const deficit = Math.max(0, targetQty - curQty);
    const suggested = (mode === 'ALL_STOCK') ? deficit : Math.max(1, deficit);
    const hasRate = !(item.lastRate === undefined || item.lastRate === null || item.lastRate === '');
    const costVal = Number(item.cost) || 0;

    rows.push({
      idx,
      id: item.id || '',
      name: item.name || 'Spare Part',
      compat: item.compat || '',
      cat: (item.cat || 'Others').trim() || 'Others',
      qty: curQty,
      alertQty,
      targetQty,
      deficit,
      suggested,
      supplier: (item.lastSupplier || '').trim() || 'Unassigned',
      rate: hasRate ? Number(item.lastRate) : (costVal > 0 ? costVal : null),
      prevRate: previousDifferentRate(item)
    });
  });

  return rows.sort((a, b) => a.cat.localeCompare(b.cat) || (a.qty - b.qty) || a.name.localeCompare(b.name));
}

function openFastMovingList() {
  ensureFeatureModals();
  const fast = computeFastMoving(stockData, 30);
  document.getElementById('featListTitle').textContent = '🔥 Fast-Moving Items (last 30 days)';
  const body = document.getElementById('featListBody');
  if (!fast.length) {
    body.innerHTML = '<div style="color:var(--text-sub);padding:12px;text-align:center;">No stock-out history yet. Items appear here after Stock Out entries are saved.</div>';
  } else {
    body.innerHTML = fast.slice(0, 25).map((r, i) => `
      <div class="stk-log-row">
        <div><b>${i + 1}. ${escapeHtml(r.item.name || 'Spare Part')}</b>
          <div style="font-size:11px;color:var(--text-sub);">${escapeHtml(r.item.cat || 'Others')} • stock ${escapeHtml(r.item.qty)} pcs</div></div>
        <div style="text-align:right;font-weight:800;">${r.outQty} pcs out<div style="font-size:10.5px;color:var(--text-sub);font-weight:600;">≈ ${r.perWeek}/week</div></div>
      </div>`).join('');
  }
  document.getElementById('featListFoot').innerHTML = '<button type="button" class="btn-cancel-close" onclick="closeFeatList()">Close</button>';
  document.getElementById('featListModal').style.display = 'flex';
}

function closeFeatList() {
  const m = document.getElementById('featListModal');
  if (m) m.style.display = 'none';
}

window._reorderState = {
  cat: 'ALL',
  mode: 'LOW_ALERT',
  customUnder: 10,
  query: ''
};

function setReorderCatFilter(cat) {
  window._reorderState.cat = cat || 'ALL';
  renderReorderModalContent();
}

function onReorderFilterChange() {
  const modeEl = document.getElementById('rqModeSelect');
  const underEl = document.getElementById('rqCustomUnderInput');
  const searchEl = document.getElementById('rqSearchInput');
  if (modeEl) window._reorderState.mode = modeEl.value;
  if (underEl) window._reorderState.customUnder = Math.max(1, Number(underEl.value) || 10);
  if (searchEl) window._reorderState.query = searchEl.value || '';
  if (typeof syncClearBtn === 'function' && searchEl) syncClearBtn(searchEl);
  renderReorderModalContent();
}

function openReorderList() {
  ensureFeatureModals();
  window._reorderState = { cat: 'ALL', mode: 'LOW_ALERT', customUnder: 10, query: '', supplier: 'ALL' };
  document.getElementById('featListTitle').textContent = '🧠 Smart Record & Reorder Planner';
  const body = document.getElementById('featListBody');
  body.innerHTML = `
    <div class="rq-filter-bar" style="background:rgba(15,23,42,0.55); border:1px solid var(--border-line); border-radius:12px; padding:9px; margin-bottom:8px;">
      <div class="search-clear-wrap" style="margin-bottom:6px;">
        <input type="text" id="rqSearchInput" class="input-ctrl search-has-clear" style="margin-bottom:0; padding:7px 34px 7px 10px; font-size:12px;"
          placeholder="🔍 Search model, compat, category or supplier..." oninput="onReorderFilterChange()">
        <button type="button" class="search-clear-btn mini" aria-label="Clear" onclick="clearSearchInput('rqSearchInput', onReorderFilterChange)">✕</button>
      </div>
      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
        <select id="rqModeSelect" class="select-ctrl" style="margin-bottom:0; padding:5px 8px; font-size:11px; flex:1; min-width:160px; height:32px;" onchange="onReorderFilterChange()">
          <option value="LOW_ALERT">⚠️ Low Alert Items (Alert se kam)</option>
          <option value="ZERO_ONLY">🚫 Out of Stock Only (0 pcs)</option>
          <option value="CUSTOM_UNDER">🎯 Custom Qty Se Kam (&lt; N pcs)</option>
          <option value="ALL_STOCK">📦 All Stock Items (Dedicated View)</option>
        </select>
        <div id="rqCustomUnderWrap" style="display:none; align-items:center; gap:4px;">
          <span style="font-size:11px; color:var(--text-sub); font-weight:700;">&lt;</span>
          <input type="number" id="rqCustomUnderInput" class="input-ctrl" value="10" min="1" style="width:56px; margin-bottom:0; padding:4px 6px; font-size:11.5px; height:32px; text-align:center;" oninput="onReorderFilterChange()">
          <span style="font-size:10.5px; color:var(--text-sub);">pcs</span>
        </div>
      </div>
      <div id="rqCatPillsBar" class="rq-cat-pills" style="margin-top:6px;"></div>
    </div>

    <div id="rqSummaryStrip" style="background:var(--input-bg); border:1px solid var(--border-line); border-radius:10px; padding:8px 10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11px;"></div>
    <div id="rqResultsContainer"></div>
  `;

  document.getElementById('featListFoot').innerHTML =
    '<button type="button" class="btn-slip" style="background:#25D366;" onclick="sendAllReorderWhatsApp()">📲 WhatsApp</button>' +
    '<button type="button" class="btn-slip" style="background:#0ea5e9;" onclick="sendAllReorderSms()">📩 SMS</button>' +
    '<button type="button" class="btn-slip" style="background:#5856d6;" onclick="downloadReorderPdf()">📄 PDF</button>' +
    '<button type="button" class="btn-cancel-close" onclick="closeFeatList()">Close</button>';

  renderReorderModalContent();
  document.getElementById('featListModal').style.display = 'flex';
}

function stepReorderBuyQty(gi, i, delta) {
  const inp = document.querySelector(`.rq-qty[data-g="${gi}"][data-i="${i}"]`);
  const cb = document.querySelector(`.rq-check[data-g="${gi}"][data-i="${i}"]`);
  if (!inp) return;
  const next = Math.max(0, (Number(inp.value) || 0) + delta);
  inp.value = next;
  if (cb) cb.checked = next > 0;
  updateReorderLiveSummary();
}

function toggleAllReorderChecks(state) {
  document.querySelectorAll('.rq-check').forEach(cb => { cb.checked = !!state; });
  updateReorderLiveSummary();
}

function updateReorderLiveSummary() {
  const rows = collectAllReorderRows();
  const totalPcs = rows.reduce((s, r) => s + (Number(r.orderQty) || 0), 0);
  const estCost = rows.reduce((s, r) => s + ((Number(r.orderQty) || 0) * (Number(r.rate) || 0)), 0);
  const badge = document.getElementById('rqLiveSelectionStats');
  if (badge) {
    badge.innerHTML = `Selected: <b style="color:#4ade80;">${rows.length}</b> items &bull; Order: <b style="color:#fbbf24;">${totalPcs} pcs</b> &bull; Est: <b style="color:#38bdf8;">₹${Math.round(estCost).toLocaleString('en-IN')}</b>`;
  }
}

function quickEditStockFromSmartRecord(stockIdx) {
  closeFeatList();
  if (typeof openEditModal === 'function') openEditModal('stock', stockIdx);
}

function renderReorderModalContent() {
  const st = window._reorderState || { cat: 'ALL', mode: 'LOW_ALERT', customUnder: 10, query: '' };
  const underWrap = document.getElementById('rqCustomUnderWrap');
  if (underWrap) underWrap.style.display = (st.mode === 'CUSTOM_UNDER') ? 'flex' : 'none';

  const allRows = buildReorderList(stockData, { mode: st.mode, customUnder: st.customUnder });
  window._reorderGroups = [];

  const catCounts = {};
  allRows.forEach(r => { catCounts[r.cat] = (catCounts[r.cat] || 0) + 1; });
  const catNames = Object.keys(catCounts).sort();
  if (st.cat !== 'ALL' && !catCounts[st.cat]) st.cat = 'ALL';

  const pillsBar = document.getElementById('rqCatPillsBar');
  if (pillsBar) {
    pillsBar.innerHTML =
      `<button type="button" class="rq-cat-pill${st.cat === 'ALL' ? ' active' : ''}" onclick="setReorderCatFilter('ALL')">All (${allRows.length})</button>` +
      catNames.map(c => `<button type="button" class="rq-cat-pill${st.cat === c ? ' active' : ''}" data-cat="${escapeHtml(c)}" onclick="setReorderCatFilter(this.dataset.cat)">${escapeHtml(c)} (${catCounts[c]})</button>`).join('');
  }

  const q = String(st.query || '').toLowerCase().trim();
  const filtered = allRows.filter(r => {
    if (st.cat !== 'ALL' && r.cat !== st.cat) return false;
    if (!q) return true;
    return r.name.toLowerCase().includes(q) || r.compat.toLowerCase().includes(q) || r.cat.toLowerCase().includes(q) || r.supplier.toLowerCase().includes(q);
  });

  const sumStrip = document.getElementById('rqSummaryStrip');
  if (sumStrip) {
    sumStrip.innerHTML = `
      <div id="rqLiveSelectionStats"></div>
      <div style="display:flex; gap:5px;">
        <button type="button" class="btn-customize-mini" style="padding:3px 7px; font-size:10px;" onclick="toggleAllReorderChecks(true)">☑️ All</button>
        <button type="button" class="btn-customize-mini" style="padding:3px 7px; font-size:10px;" onclick="toggleAllReorderChecks(false)">☐ None</button>
      </div>`;
  }

  const container = document.getElementById('rqResultsContainer');
  if (!container) return;

  if (!filtered.length) {
    container.innerHTML = '<div style="color:var(--text-sub);padding:18px;text-align:center;font-size:12px;">Is filter mein koi item nahi mila. Stock level healthy hai!</div>';
    updateReorderLiveSummary();
    return;
  }

  const groups = {};
  filtered.forEach(r => { (groups[r.cat] = groups[r.cat] || []).push(r); });

  container.innerHTML = Object.keys(groups).map((catName, gi) => {
    const grpRows = groups[catName];
    window._reorderGroups.push(grpRows);
    const lines = grpRows.map((r, i) => {
      const rateTxt = r.rate === null ? 'Cost ₹0' : `₹${r.rate}/pc`;
      const isOut = r.qty === 0;
      const isLow = r.alertQty > 0 && r.qty < r.alertQty;
      const statusBadge = isOut
        ? `<span style="background:rgba(248,113,113,0.16); color:#f87171; padding:1px 6px; border-radius:999px; font-size:9.5px; font-weight:800;">0 Stock</span>`
        : (isLow
            ? `<span style="background:rgba(251,191,36,0.16); color:#fbbf24; padding:1px 6px; border-radius:999px; font-size:9.5px; font-weight:800;">Low (${r.qty}/${r.alertQty})</span>`
            : `<span style="background:rgba(52,211,153,0.14); color:#34d399; padding:1px 6px; border-radius:999px; font-size:9.5px; font-weight:800;">Stock: ${r.qty}</span>`);
      const needBadge = r.deficit > 0
        ? `<span class="rq-badge-need">+${r.deficit} need</span>`
        : '';

      return `<div class="rq-item-card" style="background:rgba(15,23,42,0.45); border:1px solid var(--border-line); border-radius:10px; padding:8px 9px; margin-bottom:6px;">
        <div style="display:flex; align-items:flex-start; gap:8px;">
          <input type="checkbox" class="rq-check" data-g="${gi}" data-i="${i}" ${r.suggested > 0 ? 'checked' : ''} style="margin-top:3px; width:auto;" onchange="updateReorderLiveSummary()">
          <div style="min-width:0; flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
              <div style="font-weight:800; font-size:12.5px; color:var(--text-main, #f8fafc); line-height:1.25;">${escapeHtml(r.name)}</div>
              ${statusBadge}
            </div>
            ${r.compat ? `<div style="font-size:10.5px; color:#38bdf8; margin-top:2px;">📱 ${escapeHtml(r.compat)}</div>` : ''}
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:4px; font-size:10.5px; color:var(--text-sub);">
              <span>💰 <b>${rateTxt}</b></span>
              <span>&bull; 🔔 Alert &lt; <b>${r.alertQty}</b></span>
              ${needBadge ? `<span>&bull; ${needBadge}</span>` : ''}
              ${r.supplier && r.supplier !== 'Unassigned' ? `<span>&bull; 🏭 ${escapeHtml(r.supplier)}</span>` : ''}
            </div>
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:7px; padding-top:6px; border-top:1px dashed rgba(148,163,184,0.18);">
          <button type="button" class="btn-customize-mini" style="padding:3px 7px; font-size:10px;" onclick="quickEditStockFromSmartRecord(${r.idx})">✏️ Edit Part</button>
          <div style="display:flex; align-items:center; gap:4px;">
            <span style="font-size:10px; color:var(--text-sub); font-weight:700; margin-right:2px;">Order Qty:</span>
            <button type="button" class="btn-customize-mini" style="padding:2px 8px; font-size:12px; font-weight:900;" onclick="stepReorderBuyQty(${gi}, ${i}, -1)">−</button>
            <input type="number" class="input-ctrl rq-qty" data-g="${gi}" data-i="${i}" value="${r.suggested}" min="0" style="width:50px; padding:3px 4px; margin-bottom:0; font-size:12px; font-weight:800; text-align:center; height:26px;" oninput="updateReorderLiveSummary()">
            <button type="button" class="btn-customize-mini" style="padding:2px 8px; font-size:12px; font-weight:900;" onclick="stepReorderBuyQty(${gi}, ${i}, 1)">+</button>
          </div>
        </div>
      </div>`;
    }).join('');

    return `<div class="form-card" style="padding:10px; margin-bottom:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:6px;">
        <div style="font-weight:800; font-size:12.5px; color:var(--accent, #fbbf24);">📂 ${escapeHtml(catName)} <span style="font-size:10.5px; color:var(--text-sub);">(${grpRows.length})</span></div>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button type="button" class="btn-slip" style="background:#25D366; padding:3px 8px; font-size:10px;" onclick="sendReorderToSupplier(${gi})">📲 WA</button>
          <button type="button" class="btn-slip" style="background:#0ea5e9; padding:3px 8px; font-size:10px;" onclick="sendReorderSmsGroup(${gi})">📩 SMS</button>
        </div>
      </div>
      ${lines}
    </div>`;
  }).join('');

  updateReorderLiveSummary();
}

function collectReorderRows(gi) {
  const group = (window._reorderGroups || [])[gi] || [];
  const out = [];
  group.forEach((r, i) => {
    const cb = document.querySelector(`.rq-check[data-g="${gi}"][data-i="${i}"]`);
    const qEl = document.querySelector(`.rq-qty[data-g="${gi}"][data-i="${i}"]`);
    if (!cb || !cb.checked) return;
    const orderQty = Math.max(0, Number(qEl && qEl.value) || 0);
    if (orderQty > 0) out.push(Object.assign({}, r, { curStock: Number(r.qty) || 0, qty: orderQty, orderQty }));
  });
  return out;
}

function collectAllReorderRows() {
  const all = [];
  (window._reorderGroups || []).forEach((_, gi) => all.push(...collectReorderRows(gi)));
  return all;
}

function buildReorderMessage(groupTitle, items) {
  const byCat = {};
  items.forEach(r => {
    const catName = (r.cat || groupTitle || 'Others').trim();
    (byCat[catName] = byCat[catName] || []).push(r);
  });

  const sections = [];
  let serial = 1;
  Object.keys(byCat).forEach(catName => {
    sections.push(`📂 ${catName}:`);
    byCat[catName].forEach(r => {
      const buyQty = Number(r.orderQty !== undefined ? r.orderQty : r.qty) || 0;
      const curStk = Number(r.curStock !== undefined ? r.curStock : 0) || 0;
      const rateNum = (r.rate !== null && r.rate !== undefined && !Number.isNaN(Number(r.rate)))
        ? Number(r.rate)
        : 0;
      sections.push(`${serial}. ${r.name}-(stk:${curStk})-₹${rateNum}-order:${buyQty} pcs`);
      serial++;
    });
    sections.push('');
  });

  const totalPcs = items.reduce((s, r) => s + (Number(r.orderQty !== undefined ? r.orderQty : r.qty) || 0), 0);
  return [
    `SUMAIYA TELECOM — Order List`,
    `Date: ${getTodayString()}`,
    '',
    ...sections,
    `Total Items: ${items.length} | Total Order: ${totalPcs} pcs`,
    'Please confirm availability. Thank you.'
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

function sendReorderToSupplier(gi) {
  const group = (window._reorderGroups || [])[gi] || [];
  const items = collectReorderRows(gi);
  if (!items.length) return showToast('Select at least one item with Buy Qty > 0.');
  const catLabel = group.length ? group[0].cat : 'Stock';
  const msg = buildReorderMessage(catLabel, items);
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
}

function sendReorderSmsGroup(gi) {
  const group = (window._reorderGroups || [])[gi] || [];
  const items = collectReorderRows(gi);
  if (!items.length) return showToast('Select at least one item with Buy Qty > 0.');
  const catLabel = group.length ? group[0].cat : 'Stock';
  const msg = buildReorderMessage(catLabel, items);
  window.location.href = `sms:?body=${encodeURIComponent(msg)}`;
}

function sendAllReorderWhatsApp() {
  const items = collectAllReorderRows();
  if (!items.length) return showToast('Select at least one item with Buy Qty > 0.');
  const msg = buildReorderMessage('', items);
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
}

function sendAllReorderSms() {
  const items = collectAllReorderRows();
  if (!items.length) return showToast('Select at least one item with Buy Qty > 0.');
  const msg = buildReorderMessage('', items);
  window.location.href = `sms:?body=${encodeURIComponent(msg)}`;
}

function downloadReorderPdf() {
  const items = collectAllReorderRows();
  if (!items.length) return showToast('Select at least one item with Buy Qty > 0.');
  if (!window.jspdf || !window.jspdf.jsPDF) return showToast('PDF library not loaded. Check internet and try again.');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
  doc.text('SUMAIYA TELECOM - SMART REORDER LIST', 14, 15);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(90);
  doc.text(`Date: ${getTodayString()}   |   Items: ${items.length}`, 14, 21);
  let y = 29;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(20, 24, 31);
  doc.text('#', 14, y); doc.text('Model / Part Name', 22, y); doc.text('Category', 92, y); doc.text('Stock', 132, y); doc.text('Buy Qty', 152, y); doc.text('Cost', 175, y);
  y += 3; doc.setDrawColor(180); doc.line(14, y, 196, y); y += 5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  let pricedTotal = 0;
  items.forEach((r, idx) => {
    if (y > 274) { doc.addPage(); y = 18; }
    const cost = r.rate === null ? '—' : `Rs. ${r.rate * r.qty}`;
    if (r.rate !== null) pricedTotal += r.rate * r.qty;
    doc.text(String(idx + 1), 14, y);
    doc.text(doc.splitTextToSize(r.name, 66)[0], 22, y);
    doc.text(doc.splitTextToSize(r.cat, 36)[0], 92, y);
    doc.text(`${r.qty} pcs`, 132, y);
    doc.text(`${r.qty} pcs`, 152, y);
    doc.text(cost, 175, y);
    y += 6;
  });
  y += 3; doc.line(14, y, 196, y); y += 6;
  doc.setFont('helvetica', 'bold'); doc.setTextColor(20, 24, 31);
  doc.text('Approx. total (priced items): Rs. ' + fmt2(pricedTotal), 14, y);
  doc.save(`Reorder_${getTodayString()}.pdf`);
}

/* ---------- daily profit dashboard ---------- */
function weekStartIso(today) {
  const m = String(today).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return today;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return addDaysIso(today, -((d.getDay() + 6) % 7));
}
function profitRangeFor(kind, from, to, today) {
  const t = today || getTodayString();
  if (kind === 'week') return { from: weekStartIso(t), to: t };
  if (kind === 'month') return { from: t.slice(0, 8) + '01', to: t };
  if (kind === 'custom') {
    let f = from || t, u = to || t;
    if (f > u) { const x = f; f = u; u = x; }
    return { from: f, to: u };
  }
  return { from: t, to: t };
}
function computeProfitBreakdown(range, data) {
  const inR = k => !!k && k >= range.from && k <= range.to;
  const r2 = n => Math.round(n * 100) / 100;

  // 1) Repairing: billed total of repair job sheets dated in range (advances are already inside this total)
  let repairIncome = 0, repairDue = 0, repairCount = 0;
  (data.jobs || []).forEach(j => {
    if (isTcJob(j) || j.kind === 'ORDER') return;
    if (!inR(chronoDateKey(j.date))) return;
    repairCount++;
    repairIncome += Number(j.cost) || 0;
    repairDue += jobDue(j);
  });

  // 2) Spare parts: profit from Stock OUT log entries that carry a sell price
  let spareSales = 0, spareProfit = 0, spareOutCount = 0, spareUnpriced = 0;
  (data.stock || []).forEach(item => (item.log || []).forEach(l => {
    if (l.type !== 'OUT' || !inR(chronoDateKey(l.date))) return;
    const qty = Number(l.qty) || 0;
    spareOutCount++;
    if (l.sellPrice === undefined || l.sellPrice === null || l.sellPrice === '') { spareUnpriced++; return; }
    const sell = Number(l.sellPrice) || 0;
    spareSales += sell * qty;
    if (l.profit !== undefined && l.profit !== null) {
      spareProfit += Number(l.profit) || 0;
    } else {
      const unit = (l.price !== undefined && l.price !== null && l.price !== '') ? Number(l.price) : (Number(item.cost) || 0);
      spareProfit += (sell - unit) * qty;
    }
  }));

  // 3) Old / new phone trading: matched by IMEI, attributed to the SELL date
  const byImei = {};
  let phoneUnmatched = 0;
  (data.phoneDeals || []).forEach(d => {
    const k = String(d.imei1 || '').replace(/\s/g, '');
    if (!k) {
      if (d.txType === 'SELL' && inR(chronoDateKey(d.date))) phoneUnmatched++;
      return;
    }
    (byImei[k] = byImei[k] || []).push(d);
  });
  let phoneProfit = 0, phoneMatched = 0;
  Object.keys(byImei).forEach(k => {
    const list = byImei[k];
    const sell = list.find(d => d.txType === 'SELL');
    if (!sell || !inR(chronoDateKey(sell.date))) return;
    const buy = list.find(d => d.txType === 'BUY');
    if (!buy) { phoneUnmatched++; return; }
    phoneMatched++;
    phoneProfit += (Number(sell.amount) || 0) - (Number(buy.amount) || 0);
  });

  // 4) Shop expenses: Cashbook OUT entries, excluding phone-bill entries (already in phone profit)
  let expenses = 0, expenseCount = 0;
  (data.cash || []).forEach(c => {
    if (c.type !== 'OUT' || !inR(chronoDateKey(c.date))) return;
    if (String(c.desc || '').startsWith('Phone ')) return;
    expenses += Number(c.amt) || 0;
    expenseCount++;
  });

  repairIncome = r2(repairIncome); repairDue = r2(repairDue);
  spareSales = r2(spareSales); spareProfit = r2(spareProfit);
  phoneProfit = r2(phoneProfit); expenses = r2(expenses);
  const net = r2(repairIncome + spareProfit + phoneProfit - expenses);
  return {
    range, repairIncome, repairDue, repairCount,
    spareSales, spareProfit, spareOutCount, spareUnpriced,
    phoneProfit, phoneMatched, phoneUnmatched,
    expenses, expenseCount, net
  };
}
function setProfitRange(kind) {
  profitState.kind = kind;
  renderProfitDashboard();
}
function setProfitCustom() {
  const f = document.getElementById('pfFrom'), t = document.getElementById('pfTo');
  profitState.from = f ? f.value : '';
  profitState.to = t ? t.value : '';
  renderProfitDashboard();
}
function renderProfitDashboard() {
  const host = document.getElementById('dailyProfitDash');
  if (!host) return;
  if (currentRoleContext && currentRoleContext.isStaff) { host.innerHTML = ''; return; }
  const today = getTodayString();
  const range = profitRangeFor(profitState.kind, profitState.from, profitState.to, today);
  const b = computeProfitBreakdown(range, { jobs: jobsData, stock: stockData, cash: cashData, phoneDeals: phoneDealsData });
  const pill = (k, label) => `<button type="button" class="chip-btn${profitState.kind === k ? ' active' : ''}" onclick="setProfitRange('${k}')">${label}</button>`;
  const line = (label, amt, note, neg) => `
    <div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px dashed rgba(148,163,184,0.3);font-size:12.5px;">
      <span>${label}${note ? `<br><span style="font-size:10.5px;color:var(--text-sub);">${note}</span>` : ''}</span>
      <b style="white-space:nowrap;${neg ? 'color:#f87171;' : ''}">${neg ? '− ' : ''}₹${fmt2(amt)}</b>
    </div>`;
  const netColor = b.net >= 0 ? '#34c759' : '#ff3b30';
  const customInputs = profitState.kind === 'custom'
    ? `<div class="row-split" style="margin-top:8px;">
         <input type="date" id="pfFrom" class="input-ctrl" value="${escapeHtml(range.from)}" onchange="setProfitCustom()">
         <input type="date" id="pfTo" class="input-ctrl" value="${escapeHtml(range.to)}" onchange="setProfitCustom()">
       </div>` : '';
  const title = range.from === range.to ? displayIso(range.from) : `${displayIso(range.from)} to ${displayIso(range.to)}`;
  host.innerHTML = `
    <div class="form-card" style="padding:12px;">
      <div style="font-weight:800;font-size:14px;margin-bottom:8px;">📊 Daily Profit Dashboard</div>
      <div class="filter-chips" style="margin-bottom:6px;flex-wrap:wrap;">
        ${pill('today', 'Today')}${pill('week', 'This Week')}${pill('month', 'This Month')}${pill('custom', 'Custom')}
      </div>
      ${customInputs}
      <div style="font-size:11px;color:var(--text-sub);margin:6px 0 2px;">Period: <b>${title}</b></div>
      ${line('Repairing income', b.repairIncome, `${b.repairCount} job sheet(s) billed • due still open ₹${fmt2(b.repairDue)}`)}
      ${line('Spare parts profit', b.spareProfit, `Sales ₹${fmt2(b.spareSales)} from ${b.spareOutCount} stock-out entr${b.spareOutCount === 1 ? 'y' : 'ies'}${b.spareUnpriced ? ` • ${b.spareUnpriced} without sell price` : ''}`)}
      ${line('Old / new phone profit', b.phoneProfit, `${b.phoneMatched} matched by IMEI${b.phoneUnmatched ? ` • ${b.phoneUnmatched} unmatched (not counted)` : ''}`)}
      ${line('Shop expenses', b.expenses, `${b.expenseCount} cashbook OUT entr${b.expenseCount === 1 ? 'y' : 'ies'} (phone bill entries excluded)`, true)}
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0 2px;">
        <span style="font-weight:800;">Total Net Profit</span>
        <b style="font-size:18px;color:${netColor};">₹${fmt2(b.net)}</b>
      </div>
      <div style="font-size:10.5px;color:var(--text-sub);">Net = Repairing income + Spare profit + Phone profit − Shop expenses</div>
    </div>`;
}

/* ---------- startup ---------- */
(function hookFeatures() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return; // Node test run
  const jw = document.getElementById('jWarranty');
  if (jw) jw.innerHTML = warrantyOptionsHtml('');
  // Profit dashboard sits inside the Cashbook report modal; reset to Today and render on every open
  if (typeof openCashbookReportModal === 'function' && !window.__v74ReportHooked) {
    window.__v74ReportHooked = true;
    const origReport = openCashbookReportModal;
    openCashbookReportModal = function () {
      profitState = { kind: 'today', from: '', to: '' };
      const r = origReport.apply(this, arguments);
      try { renderProfitDashboard(); } catch (e) { console.warn('profit dashboard', e); }
      return r;
    };
  }
})();

/* Node unit-test export (no effect in the browser) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    addDaysIso, daysBetweenIso, displayIso, warrantyInfo, jobWarrantySlipRows,
    normalizePhone, whatsAppUrl, jobQuickMatch, previousDifferentRate,
    computeFastMoving, buildReorderList, buildReorderMessage,
    profitRangeFor, computeProfitBreakdown, applyStockEditExtras, stockFormExtras,
    applyJobDeliveredFromEdit, editJobWarrantyRowHtml
  };
}
