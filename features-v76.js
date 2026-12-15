/* =========================================================
 * SUMAIYA TELECOM v76 — Supplier khata integration + Note upgrades
 * Loaded after features-v74.js.
 *
 * Supplier khata rules (uses the existing ledger types):
 *   GOT    = we owe the supplier (purchase / service bill). Service/Order collect creates one.
 *   GAVE   = we paid the supplier (payment).
 *   RETURN = goods returned to the supplier (reduces what we owe).
 * Supplier due = GOT - GAVE - RETURN (unchanged formula in calculatePartyBalance).
 *
 * Bill status (PAID / PARTIAL / DUE) is DERIVED from the ledger, never stored, so it
 * can't drift: GAVE + RETURN settle GOT bills oldest-first.
 * ========================================================= */

const BILLED_ORDER_STATUSES = ['Collect Order', 'Complete Order'];
let noteFormPhoto = '';

/* ---------- supplier select ---------- */
function supplierOptionsHtml(selectedId) {
  const list = Array.isArray(partiesData) ? partiesData : [];
  const sups = list.filter(p => p && p.type === 'SUPPLIER')
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  return '<option value="">🏭 No supplier</option>' + sups.map(p =>
    `<option value="${escapeHtml(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${escapeHtml(p.name || 'Supplier')}</option>`
  ).join('');
}
function fillSupplierSelect(id, selectedId) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = supplierOptionsHtml(selectedId || '');
}

/* ---------- billed state + collect sync ---------- */
// kind: 'TC' (Service/TC job) or 'ORDER' (Note order)
function isBilledRecord(rec, kind) {
  if (!rec) return false;
  if (kind === 'ORDER') return BILLED_ORDER_STATUSES.includes(rec.status);
  return rec.svc === 'COLLECT'; // Update Supplier Khata only in COLLECT mode
}
function billedAmount(rec, kind) {
  return Number(kind === 'ORDER' ? rec.totalAmount : rec.cost) || 0;
}
function collectNoteText(rec, kind) {
  const what = kind === 'ORDER'
    ? (rec.items || rec.title || 'Order')
    : (rec.model || 'Device') + (rec.fault ? ' - ' + rec.fault : '');
  const who = kind === 'ORDER' ? (rec.custName || '') : (rec.name || '');
  return `Collect: ${what}${who ? ' (' + who + ')' : ''}`;
}
// Creates / updates / removes the GOT entry for one billed record on its supplier khata.
function syncSupplierCollect(rec, kind) {
  if (kind === 'TC') {
    if (typeof syncTcSupplierPayments === 'function') syncTcSupplierPayments(rec);
    return;
  }
  if (!rec || !rec.supplierId) return;
  const party = partiesData.find(p => p.id === rec.supplierId && p.type === 'SUPPLIER');
  if (!party) return;
  party.entries = party.entries || [];
  const billed = isBilledRecord(rec, kind);
  const amt = billedAmount(rec, kind);
  const existing = party.entries.find(e => e.refId === rec.id);
  if (billed && amt > 0) {
    if (!existing) {
      party.entries.push({
        ...currentActorStamp(),
        id: genId('E'), refId: rec.id, source: 'SERVICE_COLLECT',
        date: chronoDateKey(rec.date) || getTodayString(), time: getCurrentTime12H(),
        type: 'GOT', amt, note: collectNoteText(rec, kind), photo: ''
      });
    } else if (existing.type === 'GOT') {
      // If the owner changed this line to RETURN/GAVE, it is left alone.
      existing.amt = amt;
      existing.note = collectNoteText(rec, kind);
      if (rec.date) existing.date = chronoDateKey(rec.date) || existing.date;
    }
  } else if (existing && existing.source === 'SERVICE_COLLECT' && existing.type === 'GOT') {
    party.entries = party.entries.filter(e => e !== existing);
  }
  safeSave('st_parties_ios_v3', partiesData);
}
// Removes auto collect lines whose bill was deleted or is no longer billed.
function sweepSupplierCollects() {
  const live = new Map();
  (jobsData || []).forEach(j => { if (j.kind === 'TC' && j.supplierId) live.set(j.id, { rec: j, kind: 'TC' }); });
  ((notesData && notesData.orders) || []).forEach(o => { if (o.supplierId) live.set(o.id, { rec: o, kind: 'ORDER' }); });
  let changed = false;
  (partiesData || []).forEach(p => {
    if (p.type !== 'SUPPLIER' || !p.entries) return;
    const before = p.entries.length;
    p.entries = p.entries.filter(e => {
      if (e.source === 'TC_SERVICE') {
        const baseId = String(e.refId || '').replace(/#TC$/, '');
        const l = live.get(baseId);
        return !!l && l.kind === 'TC' && l.rec.svc === 'COLLECT';
      }
      if (e.source !== 'SERVICE_COLLECT') return true;
      const l = live.get(e.refId);
      return !!l && isBilledRecord(l.rec, l.kind);
    });
    if (p.entries.length !== before) changed = true;
  });
  if (changed) safeSave('st_parties_ios_v3', partiesData);
}

/* ---------- derived bill status: GAVE + RETURN settle GOT bills oldest-first ---------- */
function supplierBillStatus(rec, kind) {
  const party = rec && rec.supplierId ? (partiesData || []).find(p => p.id === rec.supplierId) : null;
  if (!party || !isBilledRecord(rec, kind)) return null;
  const entries = party.entries || [];
  const settled = entries.filter(e => e.type === 'GAVE' || e.type === 'RETURN')
    .reduce((s, e) => s + (Number(e.amt) || 0), 0);
  const bills = entries.map((e, i) => ({ e, i })).filter(x => x.e.type === 'GOT')
    .sort((a, b) => String(a.e.date || '').localeCompare(String(b.e.date || '')) || a.i - b.i)
    .map(x => x.e);
  let left = settled;
  for (const b of bills) {
    const a = Number(b.amt) || 0;
    const cov = Math.min(a, Math.max(0, left));
    left -= cov;
    if (b.refId === rec.id) return cov >= a ? 'PAID' : (cov > 0 ? 'PARTIAL' : 'DUE');
  }
  return null;
}
function supplierStatusChipHtml(job) {
  const st = supplierBillStatus(job, 'TC');
  if (!st) return '';
  const name = escapeHtml(job.supplierName || 'Supplier');
  const style = {
    PAID: ['✅ Paid to ', 'background:rgba(34,197,94,0.16);color:#4ade80;'],
    PARTIAL: ['🟡 Partly paid to ', 'background:rgba(245,158,11,0.16);color:#f59e0b;'],
    DUE: ['⏳ Due to ', 'background:rgba(248,113,113,0.16);color:#f87171;']
  }[st];
  return `<div class="chip-row" style="margin-top:4px;"><span class="chip chip-static" style="${style[1]}">${style[0]}${name}</span></div>`;
}

/* ---------- Khata: transaction type switch (Gave / Got / Return) in the entry modal ---------- */
function ensureLedgerTypeRow() {
  const inp = document.getElementById('entPhotoFile');
  if (!inp || document.getElementById('ledgerTypeRow')) return;
  const anchor = inp.closest('label');
  if (!anchor) return;
  anchor.insertAdjacentHTML('beforebegin', `
    <div id="ledgerTypeRow" style="margin:4px 0 10px;">
      <label style="font-size:11px; color:var(--text-sub);">Transaction Type</label>
      <div style="display:flex; gap:6px; margin-top:4px;">
        <button type="button" class="ltype-btn" data-t="GAVE" onclick="setLedgerEntryType('GAVE')">💸 Gave</button>
        <button type="button" class="ltype-btn" data-t="GOT" onclick="setLedgerEntryType('GOT')">📥 Got / Due</button>

      </div>
    </div>`);
}
function setLedgerEntryType(t) {
  const norm = String(t || '').toUpperCase().trim();
  if (!['GAVE', 'GOT', 'RETURN'].includes(norm)) return;
  activeEntryType = norm;
  refreshLedgerTypeRow();
}
function refreshLedgerTypeRow() {
  const row = document.getElementById('ledgerTypeRow');
  if (row) {
    row.style.display = (typeof isEditingEntry !== 'undefined' && isEditingEntry) ? 'none' : 'block';
  }
  const heading = document.getElementById('addEntryHeading');
  const saveBtn = document.getElementById('btnSaveEntryConfirm');
  if (heading && saveBtn && !(typeof isEditingEntry !== 'undefined' && isEditingEntry)) {
    if (activeEntryType === 'GAVE') {
      heading.innerText = '🔴 You Gave (Debit -)';
      heading.style.color = '#ff3b30';
      saveBtn.style.background = '#ff3b30';
      saveBtn.style.color = '#ffffff';
      saveBtn.innerText = 'Save Debit (-)';
    } else if (activeEntryType === 'GOT') {
      heading.innerText = '🟢 You Got (Credit +)';
      heading.style.color = '#34c759';
      saveBtn.style.background = '#34c759';
      saveBtn.style.color = '#ffffff';
      saveBtn.innerText = 'Save Credit (+)';
    } else if (activeEntryType === 'RETURN') {
      heading.innerText = '🟠 Return';
      heading.style.color = '#ff9f0a';
      saveBtn.style.background = '#ff9f0a';
      saveBtn.style.color = '#000000';
      saveBtn.innerText = 'Save Return';
    }
  }
  document.querySelectorAll('#ledgerTypeRow .ltype-btn').forEach(b => {
    const t = b.getAttribute('data-t');
    if (t === 'RETURN') {
      b.style.display = (typeof isEditingEntry !== 'undefined' && isEditingEntry) ? 'none' : '';
    }
    const on = t === activeEntryType;
    let activeBg = 'var(--accent)';
    let activeColor = '#000';
    let borderCol = 'var(--border-line)';
    if (t === 'GAVE') {
      activeBg = '#ff3b30';
      activeColor = '#ffffff';
      borderCol = on ? '#ff3b30' : 'rgba(255, 59, 48, 0.45)';
    } else if (t === 'GOT') {
      activeBg = '#34c759';
      activeColor = '#ffffff';
      borderCol = on ? '#34c759' : 'rgba(52, 199, 89, 0.45)';
    } else if (t === 'RETURN') {
      activeBg = '#ff9f0a';
      activeColor = '#000000';
      borderCol = on ? '#ff9f0a' : 'rgba(255, 159, 10, 0.45)';
    }
    b.style.background = on ? activeBg : 'var(--input-bg)';
    b.style.color = on ? activeColor : (t === 'GAVE' ? '#ff6b6b' : (t === 'GOT' ? '#4ade80' : 'var(--text-main)'));
    b.style.border = `1.5px solid ${borderCol}`;
    b.style.fontWeight = '800';
    b.style.flex = '1';
    b.style.padding = '8px 4px';
    b.style.borderRadius = '10px';
  });
}

/* ---------- Note: SMS slip ---------- */
function sendOrderSlipSms(orderId) {
  const o = ((notesData && notesData.orders) || []).find(x => x.id === orderId);
  if (!o) return showToast('Order not found.');
  const phone = normalizePhone(o.custPhone);
  if (!phone) return showToast('No mobile number saved for this customer.');
  const total = Number(o.totalAmount) || 0;
  const adv = Number(o.advanceAmount) || 0;
  const due = Math.max(0, total - adv);
  const text = [
    'SUMAIYA TELECOM - Order Slip',
    `Customer: ${o.custName || '-'}`,
    `Items: ${o.items || o.title || '-'}`,
    `Total: Rs. ${total} | Advance: Rs. ${adv} | Due: Rs. ${due}`,
    `Status: ${o.status || 'Order Book'}`,
    'Thank you!'
  ].join('\n');
  window.location.href = `sms:+${phone}?body=${encodeURIComponent(text)}`;
}

/* ---------- Note: photo attach (gallery + camera) for Order / Note edit ---------- */
function compressImageToDataUrl(file, maxDim = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = e => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > h && w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
        else if (h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
function handleNoteFormPhoto(input) {
  const file = input && input.files ? input.files[0] : null;
  if (!file) return;
  compressImageToDataUrl(file).then(url => {
    noteFormPhoto = url;
    renderNoteFormPhoto();
    showToast('📸 Photo attached!');
  }).catch(() => showToast('Could not read this photo.'));
}
function removeNoteFormPhoto() {
  noteFormPhoto = '';
  renderNoteFormPhoto();
}
function renderNoteFormPhoto() {
  const row = document.getElementById('noteFormPhotoPreview');
  const img = document.getElementById('noteFormPhotoThumb');
  if (!row || !img) return;
  row.style.display = noteFormPhoto ? 'flex' : 'none';
  img.src = noteFormPhoto || '';
}
function ensureNoteFormPhotoRow() {
  const modal = document.getElementById('noteFormModal');
  if (!modal || document.getElementById('noteFormPhotoRow')) return;
  const anchor = modal.querySelector('.modal-box .modal-btn-row');
  if (!anchor) return;
  anchor.insertAdjacentHTML('beforebegin', `
    <div id="noteFormPhotoRow" style="margin:8px 0 10px;">
      <label class="file-wrapper" style="margin-bottom:8px;">
        <span>🖼️ Attach Photo from Gallery</span>
        <input type="file" accept="image/*" onchange="handleNoteFormPhoto(this)" style="display:none;">
      </label>
      <button type="button" class="cam-btn" style="margin-bottom:8px;" onclick="openLiveCamera('note')">📸 Take Live Photo (Camera)</button>
      <div id="noteFormPhotoPreview" style="display:none; align-items:center; justify-content:space-between; background:var(--input-bg); padding:6px 10px; border-radius:8px;">
        <img id="noteFormPhotoThumb" src="" alt="" style="width:44px; height:44px; border-radius:6px; object-fit:cover;">
        <button type="button" onclick="removeNoteFormPhoto()" style="background:none; border:none; color:#dc2626; font-weight:800; cursor:pointer;">Remove</button>
      </div>
    </div>`);
}

/* ---------- startup: markup + hooks (browser only) ---------- */
(function hookV76() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return; // Node test run

  ensureLedgerTypeRow();
  ensureNoteFormPhotoRow();
  if (typeof CAM_HANDLERS === 'object') CAM_HANDLERS.note = f => handleNoteFormPhoto(f);
  if (typeof CAM_TITLES === 'object') CAM_TITLES.note = '📸 Note / Order Photo';

  const wrap = (name, make) => {
    if (typeof window[name] !== 'function' || window['__v76_' + name]) return;
    window['__v76_' + name] = true;
    window[name] = make(window[name]);
  };
  // Note: these reassign global function declarations; app.js calls resolve to the wrapper.
  wrap('openAddEntryModal', orig => function () { const r = orig.apply(this, arguments); refreshLedgerTypeRow(); return r; });
  wrap('openEditLedgerEntry', orig => function () { const r = orig.apply(this, arguments); refreshLedgerTypeRow(); return r; });
  wrap('refreshLedgerView', orig => function () { sweepSupplierCollects(); return orig.apply(this, arguments); });
  wrap('toggleTcForm', orig => function () {
    const r = orig.apply(this, arguments);
    fillSupplierSelect('tcSupplier', '');
    return r;
  });
  wrap('openNoteForm', orig => function (id) {
    if (typeof activeTabId !== 'undefined') {
      if (activeTabId === 'note') noteSubTab = 'NOTES';
      else if (activeTabId === 'orders') noteSubTab = 'ORDERS';
    }
    const r = orig.apply(this, arguments);
    const isOrder = noteSubTab === 'ORDERS';
    const arr = isOrder ? notesData.orders : notesData.notes;
    const n = activeNoteId ? arr.find(x => x.id === activeNoteId) : null;
    noteFormPhoto = (n && n.photo) || '';
    const extraPhotoRow = document.getElementById('noteFormPhotoRow');
    if (extraPhotoRow) extraPhotoRow.style.display = isOrder ? 'none' : 'block';
    renderNoteFormPhoto();
    return r;
  });
  wrap('saveNoteForm', orig => function () {
    if (typeof activeTabId !== 'undefined') {
      if (activeTabId === 'note') noteSubTab = 'NOTES';
      else if (activeTabId === 'orders') noteSubTab = 'ORDERS';
    }
    const isOrder = noteSubTab === 'ORDERS';
    if (isOrder && (!hasPerm('orders') || (activeNoteId ? !hasPerm('canEdit') : !hasPerm('canAdd')))) return;
    if (!isOrder && currentRoleContext && currentRoleContext.isStaff) return;
    const arr = isOrder ? notesData.orders : notesData.notes;
    const editingId = activeNoteId;
    const beforeIds = new Set(arr.map(x => x.id));
    const selEl = document.getElementById('orderSupplier');
    const supplierId = (isOrder && selEl) ? selEl.value : '';
    const r = orig.apply(this, arguments);
    const modal = document.getElementById('noteFormModal');
    const closed = !modal || modal.style.display === 'none';
    if (closed) {
      const rec = editingId ? arr.find(x => x.id === editingId) : arr.find(x => !beforeIds.has(x.id));
      if (rec) {
        const finalPhoto = isOrder
          ? (typeof pendingOrderPhoto !== 'undefined' && pendingOrderPhoto !== null ? pendingOrderPhoto : (rec.photo || ''))
          : (noteFormPhoto || rec.photo || '');
        if (finalPhoto) {
          rec.photo = finalPhoto;
          delete rec.photoRemoved;
        } else if ((isOrder && pendingOrderPhoto === '') || (!isOrder && noteFormPhoto === '' && rec.photoRemoved)) {
          delete rec.photo;
          rec.photoRemoved = true;
        }
        if (isOrder) {
          const sup = supplierId ? (partiesData || []).find(p => p.id === supplierId && p.type === 'SUPPLIER') : null;
          if (sup) { rec.supplierId = sup.id; rec.supplierName = sup.name || 'Supplier'; }
          else { delete rec.supplierId; delete rec.supplierName; }
        }
        saveNotesData();
        if (isOrder) { syncSupplierCollect(rec, 'ORDER'); sweepSupplierCollects(); }
        if (typeof renderNotePane === 'function') renderNotePane();
      }
    }
    return r;
  });
  wrap('saveNewTcTicket', orig => function () {
    const sel = document.getElementById('tcSupplier');
    const supId = sel ? sel.value : '';
    const before = jobsData.length;
    const r = orig.apply(this, arguments);
    if (jobsData.length > before) {
      const job = jobsData[0];
      if (supId && !job.supplierId) {
        const p = (partiesData || []).find(x => x.id === supId && x.type === 'SUPPLIER');
        if (p) { job.supplierId = p.id; job.supplierName = p.name || 'Supplier'; safeSave('st_jobs_ios_v3', jobsData); }
      }
      if (typeof syncTcSupplierPayments === 'function') syncTcSupplierPayments(job);
      sweepSupplierCollects();
      if (sel) sel.value = '';
    }
    return r;
  });
  wrap('submitEditForm', orig => function () {
    const tgt = activeEditTarget, idx = activeEditIndex;
    const r = orig.apply(this, arguments);
    if (tgt === 'job' && jobsData[idx] && jobsData[idx].kind === 'TC') {
      syncSupplierCollect(jobsData[idx], 'TC');
      sweepSupplierCollects();
    }
    return r;
  });
  // Job card: supplier bill status chip (display only)
  wrap('jobExtraInfoHtml', orig => function (job) { return orig.apply(this, arguments) + supplierStatusChipHtml(job); });

  // Ensure the supplier dropdowns exist on the TC and Order forms
  fillSupplierSelect('tcSupplier', '');
  
})();

/* Node unit-test export (no effect in the browser) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    isBilledRecord, billedAmount, collectNoteText, syncSupplierCollect, sweepSupplierCollects,
    supplierBillStatus
  };
}
