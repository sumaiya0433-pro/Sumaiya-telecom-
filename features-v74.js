/* ===== v185: Cashbook stock picker fix (effQty scope, modal opens before render) ===== */
/* =========================================================
 * SUMAIYA TELECOM v74 — Stock selection in Cashbook (+ IN)
 * Loaded after features-v73.js.
 *
 * Flow:
 *  - "+ Select Stock" (owner, IN entries only) opens a searchable list of items with qty > 0.
 *  - Each picked item gets Qty (sellQty) and Sell price (unit price). Total = Σ(qty × price)
 *    is written to the calculator amount (#calcDisplayAmount / calcExpr) and the item details
 *    are appended to the details field (#calcNoteInput).
 *  - SAVE: validated against live stock first. If OK, the sold qty is decremented, a stock OUT
 *    history row is logged (with cashId and sell price, so profit is computed), and the cash
 *    entry stores stockLines. Stock and cash are written in the same synchronous step.
 *  - Edit: previous stock links are reversed, then the new lines are applied.
 *  - Delete: stock is restored. Recycle-bin restore re-applies the sale if stock allows.
 * ========================================================= */

let calcStockLines = [];       // [{ stockId, name, qty, sellPrice, unitCost }]
let calcLastDetailsText = '';  // details text currently appended to #calcNoteInput
let _calcStockPending = null;  // computed in calcStockPreSave, consumed in calcStockPostSave
let calcEditLoadedIdx = null;  // v194: index of the cashbook entry whose sale lines were loaded into the picker on Edit

function calcStockLinesTotal(lines) {
  return Math.round(lines.reduce((s, l) => s + l.qty * l.sellPrice, 0) * 100) / 100;
}
function calcStockDetailsText(lines) {
  return lines.map(l => `${l.name} x${l.qty} @ ₹${l.sellPrice}`).join(', ');
}
function stockItemById(id) {
  return stockData.find(s => s.id === id);
}
// Sell price is never pre-filled from earlier sales or cost: the owner types a fresh amount each time.
function defaultSellPrice(it) {
  return '';
}

/* ---------- calculator + details wiring ---------- */
function applyCalcStockLines() {
  const noteEl = document.getElementById('calcNoteInput');
  let cur = noteEl.value || '';
  if (calcLastDetailsText && cur.endsWith(calcLastDetailsText)) {
    cur = cur.slice(0, cur.length - calcLastDetailsText.length).replace(/\s*\|\s*$/, '');
  }
  const details = calcStockDetailsText(calcStockLines);
  noteEl.value = [cur.trim(), details].filter(Boolean).join(' | ');
  calcLastDetailsText = details;
  calcExpr = calcStockLines.length ? String(calcStockLinesTotal(calcStockLines)) : '';
  updateCalcHeaderAndDisplay();
  syncCalcStockButton();
}
function canUseStockPickerNow() {
  if (typeof canSelectStockForSale === 'function') return canSelectStockForSale();
  if (!currentRoleContext || !currentRoleContext.isStaff) return true;
  if (currentRoleContext.accessMode === 'FULL') return true;
  const p = currentRoleContext.permissions || {};
  return !!(p.selectStock || (p.stock && p.canEdit));
}

function syncCalcStockButton() {
  const btn = document.getElementById('calcSelectStockBtn');
  if (!btn) return;
  const allowed = calcTxType === 'IN' && canUseStockPickerNow();
  btn.style.display = allowed ? '' : 'none';
  btn.querySelector('span').textContent = '📦 + Select Stock' + (calcStockLines.length ? ` (${calcStockLines.length})` : '');
}

/* ---------- picker modal ---------- */
let _spSelectedCat = 'ALL';

function onStockPickerFilterChange() {
  if (typeof _secStockContext !== 'undefined' && _secStockContext !== 'CASHBOOK') {
    renderSectionStockPicker();
  } else {
    renderStockPicker();
  }
}

function setStockPickerCategory(cat) {
  _spSelectedCat = cat || 'ALL';
  onStockPickerFilterChange();
}

function renderStockPickerCategoryBar(allCandidateItems) {
  const bar = document.getElementById('spCatBar');
  if (!bar) return;
  const counts = {};
  (allCandidateItems || []).forEach(it => {
    const c = (String(it.cat || 'Others').trim() || 'Others');
    counts[c] = (counts[c] || 0) + 1;
  });
  const orderedCats = [];
  if (typeof stockCategoriesConfig !== 'undefined' && Array.isArray(stockCategoriesConfig)) {
    stockCategoriesConfig.forEach(c => {
      if (counts[c]) orderedCats.push(c);
    });
  }
  Object.keys(counts).sort().forEach(c => {
    if (!orderedCats.includes(c)) orderedCats.push(c);
  });
  if (_spSelectedCat !== 'ALL' && !counts[_spSelectedCat]) {
    _spSelectedCat = 'ALL';
  }
  const pills = [
    `<button type="button" class="chip-btn${_spSelectedCat === 'ALL' ? ' active' : ''}" style="padding:4px 9px; font-size:11px; white-space:nowrap;" onclick="setStockPickerCategory('ALL')">All (${allCandidateItems.length})</button>`
  ].concat(orderedCats.map(c =>
    `<button type="button" class="chip-btn${_spSelectedCat === c ? ' active' : ''}" style="padding:4px 9px; font-size:11px; white-space:nowrap;" data-cat="${escapeHtml(c)}" onclick="setStockPickerCategory(this.getAttribute('data-cat'))">${escapeHtml(c)} (${counts[c]})</button>`
  ));
  bar.innerHTML = pills.join('');
}

function matchStockPickerSearch(it, q) {
  if (!q) return true;
  const hay = [it.name, it.compat, it.cat, it.barcode].map(v => String(v || '').toLowerCase()).join(' ');
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every(tok => hay.includes(tok));
}

function ensureStockPickerModal() {
  if (document.getElementById('stockPickerModal')) return;
  document.body.insertAdjacentHTML('beforeend', `
  <div class="modal-curtain" id="stockPickerModal" style="z-index:9500;">
    <div class="modal-box" style="max-width:540px; max-height:90vh; display:flex; flex-direction:column;">
      <h3 id="spModalHeading">📦 Select Stock</h3>
      <div class="search-clear-wrap" style="margin-bottom:6px;">
        <input type="text" id="spSearch" class="input-ctrl search-has-clear" style="margin-bottom:0;" placeholder="Search item, model, category or barcode" oninput="onStockPickerFilterChange(); if(typeof syncClearBtn==='function') syncClearBtn(this);">
        <button type="button" class="search-clear-btn mini" aria-label="Clear search" onclick="document.getElementById('spSearch').value=''; onStockPickerFilterChange();">✕</button>
      </div>
      <div id="spCatBar" class="filter-chips" style="display:flex; gap:5px; overflow-x:auto; margin-bottom:6px; padding-bottom:2px; flex-shrink:0;"></div>
      <div id="spSelected" style="margin:4px 0 8px 0;"></div>
      <div id="spList" style="overflow:auto; flex:1; min-height:120px; max-height:50vh;"></div>
      <div class="modal-btn-row"><button type="button" class="btn-save-confirm" onclick="closeStockPicker()">Done</button></div>
    </div>
  </div>`);
}
function openStockPicker() {
  if (!canUseStockPickerNow()) return showToast('🔒 Select Stock ke liye Owner ki permission zaroori hai.');
  if (calcTxType !== 'IN') return showToast('Stock selection is only for IN entries.');
  ensureStockPickerModal();
  _spSelectedCat = 'ALL';
  const hd = document.getElementById('spModalHeading');
  if (hd) hd.textContent = '📦 Select Stock Sold';
  let changed = false;
  stockData.forEach(it => { if (!it.id) { it.id = genId('STK'); changed = true; } });
  if (changed) safeSave('st_stock_ios_v3', stockData);
  document.getElementById('spSearch').value = '';
  // v185: open the modal first, so a render problem can never leave the button doing nothing.
  document.getElementById('stockPickerModal').style.display = 'flex';
  try { renderStockPicker(); } catch (e) { console.error('Stock picker render failed', e); showToast('Stock list load nahi hui. Page refresh karke try karein.'); }
}
function closeStockPicker() {
  const m = document.getElementById('stockPickerModal');
  if (m) m.style.display = 'none';
}
function renderStockPicker() {
  // v185: cashbook picker has no held quantities, so available qty is just the stock qty.
  // (effQty was only defined inside the section picker, which made this function throw.)
  const effQty = it => Number(it.qty) || 0;
  const q = (document.getElementById('spSearch').value || '').toLowerCase().trim();
  const baseItems = (Array.isArray(stockData) ? stockData : [])
    .filter(it => it && Number(it.qty) > 0);
  renderStockPickerCategoryBar(baseItems);
  const items = baseItems
    .filter(it => _spSelectedCat === 'ALL' || (String(it.cat || 'Others').trim() || 'Others') === _spSelectedCat)
    .filter(it => matchStockPickerSearch(it, q))
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

  const sel = document.getElementById('spSelected');
  sel.innerHTML = calcStockLines.length
    ? calcStockLines.map(l => `
        <div class="stk-log-row">
          <span>${escapeHtml(l.name)} × ${escapeHtml(l.qty)} @ ₹${escapeHtml(l.sellPrice)} = <b>₹${fmt2(l.qty * l.sellPrice)}</b></span>
          <button type="button" class="btn-del" onclick="removeCalcStockLine('${escapeHtml(l.stockId)}')">✕</button>
        </div>`).join('') + `<div style="text-align:right; font-weight:800; margin-top:4px;">Total ₹${fmt2(calcStockLinesTotal(calcStockLines))}</div>`
    : '<div style="font-size:12px; color:var(--text-sub);">No items selected yet.</div>';

  const list = document.getElementById('spList');
  list.innerHTML = items.length ? items.map(it => {
    const inSale = calcStockLines.find(l => l.stockId === it.id);
    const qtyDef = inSale ? inSale.qty : '';
    const priceDef = inSale ? inSale.sellPrice : defaultSellPrice(it);
    return `
      <div class="record-card" style="padding:8px; margin-bottom:6px;">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:800;">${escapeHtml(it.name || 'Spare Part')}</div>
          <div style="font-size:11px; color:var(--text-sub);">${escapeHtml(it.cat || '')} • available <b>${escapeHtml(effQty(it))}</b> pcs • cost ₹${escapeHtml(it.cost || 0)}</div>
          <div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap;">
            <input type="number" id="spq_${escapeHtml(it.id)}" class="input-ctrl" min="1" max="${effQty(it)}" value="${qtyDef}" placeholder="Qty" style="width:80px;">
            <input type="number" id="spp_${escapeHtml(it.id)}" class="input-ctrl" min="0" value="${priceDef}" placeholder="Sell price ₹" style="width:120px;">
            <button type="button" class="btn-save-confirm" style="padding:6px 12px;" onclick="addCalcStockLine('${escapeHtml(it.id)}')">${inSale ? 'Update' : 'Add'}</button>
          </div>
        </div>
      </div>`;
  }).join('') : '<div style="text-align:center; color:var(--text-sub); padding:12px;">No items with stock available.</div>';
}
function addCalcStockLine(id) {
  const it = stockItemById(id);
  if (!it) return showToast('Item not found.');
  const qEl = document.getElementById('spq_' + id), pEl = document.getElementById('spp_' + id);
  const qty = Number(qEl.value);
  if (!Number.isInteger(qty) || qty < 1) return showToast('Enter a valid quantity (whole number).');
  if (qty > Number(it.qty)) return showToast(`Only ${it.qty} pcs of ${it.name} in stock.`);
  if (pEl.value === '' || !(Number(pEl.value) >= 0)) return showToast('Enter the sell price.');
  const line = { stockId: id, name: it.name || 'Spare Part', qty, sellPrice: Number(pEl.value), unitCost: Number(it.cost) || 0 };
  const i = calcStockLines.findIndex(l => l.stockId === id);
  if (i >= 0) calcStockLines[i] = line; else calcStockLines.push(line);
  applyCalcStockLines();
  renderStockPicker();
  showToast('Added to sale. Amount updated.');
}
function removeCalcStockLine(id) {
  calcStockLines = calcStockLines.filter(l => l.stockId !== id);
  applyCalcStockLines();
  renderStockPicker();
}

/* ---------- SAVE: validate first, then commit stock + cash together ---------- */
// Returns an error message, or null when the save may proceed.
function calcStockPreSave(editIdxStr) {
  const isEdit = editIdxStr !== '' && cashData[Number(editIdxStr)];
  const prev = (isEdit && Array.isArray(cashData[Number(editIdxStr)].stockLines)) ? cashData[Number(editIdxStr)].stockLines : [];
  let newLines = (calcTxType === 'IN' && canUseStockPickerNow()) ? calcStockLines.slice() : [];
  // v194: Edit without the picker having loaded this entry's sale lines must keep the old sale.
  // Before this, the picker was empty here, so the sale was reversed and never re-applied
  // (stock went back up, the Stock OUT log vanished, and the entry was saved as \"Edited\").
  if (isEdit && prev.length && String(calcEditLoadedIdx) !== String(editIdxStr)) {
    newLines = prev.map(l => ({ ...l }));
  }

  // Availability as if the previous sale of this entry were already reversed
  const avail = {};
  stockData.forEach(it => { avail[it.id] = Number(it.qty) || 0; });
  prev.forEach(l => { if (avail[l.stockId] !== undefined) avail[l.stockId] += Number(l.qty) || 0; });

  for (const l of newLines) {
    const it = stockItemById(l.stockId);
    if (!it) return `"${l.name}" is no longer in stock. Remove it and try again.`;
    if (l.qty > avail[l.stockId]) return `Only ${Math.max(0, avail[l.stockId])} pcs of ${l.name} available.`;
  }
  _calcStockPending = { prev, newLines };
  return null;
}

// Called after the cash entry is saved in memory (entry = the saved cash record).
function calcStockPostSave(editIdxStr, entry) {
  const pending = _calcStockPending;
  _calcStockPending = null;
  if (!pending || !entry) return;
  const { prev, newLines } = pending;
  if (!prev.length && !newLines.length) return;

  // 1) Reverse the previous sale of this entry (restores qty, drops its OUT logs)
  prev.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it) return;
    it.qty = (Number(it.qty) || 0) + (Number(l.qty) || 0);
    it.log = (it.log || []).filter(x => x.cashId !== entry.id);
  });

  // 2) Apply the new sale: decrement qty and log a linked stock-out (profit = sell − cost)
  const applied = [];
  newLines.forEach(l => {
    const it = stockItemById(l.stockId);
    it.qty = (Number(it.qty) || 0) - l.qty;
    stockLogPush(it, 'OUT', l.qty, 'Sold via Cashbook', it.cost, entry.date, l.sellPrice);
    const lg = it.log[it.log.length - 1];
    if (lg) lg.cashId = entry.id;
    stampEditActor(it);
    applied.push({ stockId: l.stockId, name: it.name, qty: l.qty, sellPrice: l.sellPrice, unitCost: Number(it.cost) || 0 });
  });

  if (applied.length) entry.stockLines = applied; else delete entry.stockLines;
  safeSave('st_stock_ios_v3', stockData);
  safeSave('st_cash_ios_v3', cashData);
  try { renderStockCards(); } catch (e) { /* list not visible */ }
}

/* ---------- DELETE / RECYCLE-BIN RESTORE ---------- */
function calcStockReverseForEntry(entry) {
  if (!entry || !Array.isArray(entry.stockLines) || !entry.stockLines.length) return;
  entry.stockLines.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it) return;
    it.qty = (Number(it.qty) || 0) + (Number(l.qty) || 0);
    it.log = (it.log || []).filter(x => x.cashId !== entry.id);
  });
  safeSave('st_stock_ios_v3', stockData);
  try { renderStockCards(); } catch (e) { /* list not visible */ }
}
function calcStockReapplyForRestore(entry) {
  if (!entry || !Array.isArray(entry.stockLines) || !entry.stockLines.length) return;
  const kept = [], skipped = [];
  entry.stockLines.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it || (Number(it.qty) || 0) < l.qty) { skipped.push(l.name); return; }
    it.qty = (Number(it.qty) || 0) - l.qty;
    stockLogPush(it, 'OUT', l.qty, 'Sold via Cashbook (restored)', it.cost, entry.date, l.sellPrice);
    const lg = it.log[it.log.length - 1];
    if (lg) lg.cashId = entry.id;
    kept.push(l);
  });
  entry.stockLines = kept;
  if (!kept.length) delete entry.stockLines;
  safeSave('st_stock_ios_v3', stockData);
  try { renderStockCards(); } catch (e) { /* list not visible */ }
  if (skipped.length) showToast('Stock not re-deducted (not enough stock): ' + skipped.join(', '));
}

/* ---------- Stock tab: search-first layout ---------- */
let _stockWasSearching = false;
function syncStockSearchMode() {
  if (typeof document === 'undefined') return;
  const inp = document.getElementById('stockSearchInput');
  if (inp && !inp.__stInstantSearchBound) {
    inp.__stInstantSearchBound = true;
    ['input', 'keyup', 'search', 'change'].forEach(evt => {
      inp.addEventListener(evt, () => {
        if (typeof syncClearBtn === 'function') syncClearBtn(inp);
        if (typeof renderStockCards === 'function' && !inp.__stRendering) {
          inp.__stRendering = true;
          try { renderStockCards(); } finally { inp.__stRendering = false; }
        }
      });
    });
  }
  const q = ((inp || {}).value || '').trim();
  const searching = q.length > 0;
  const chrome = document.getElementById('stockTopChrome');
  const header = document.getElementById('stockActiveOptionHeader');
  if (chrome) chrome.style.display = searching ? 'none' : '';
  if (header) header.style.display = '';
  const sortBar = document.getElementById('stockHeaderSortBar');
  if (sortBar) sortBar.style.display = 'flex';
  // Starting a search: if the user had scrolled down, bring the results block to the top at once
  if (searching && !_stockWasSearching) {
    const pane = document.getElementById('paneStock');
    if (pane && inp && inp.getBoundingClientRect().top < 0) {
      inp.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }
  _stockWasSearching = searching;
}
(function hookStockSearch() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (typeof renderStockCards === 'function' && !window.__v75StockHooked) {
    window.__v75StockHooked = true;
    const origRender = renderStockCards;
    renderStockCards = function () {
      const r = origRender.apply(this, arguments);
      syncStockSearchMode();
      return r;
    };
    syncStockSearchMode();
  }
})();

/* ---------- calculator open / edit / close hooks ---------- */
(function hookCalcStock() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return; // Node test run
  if (typeof openCashbookCalcModal === 'function' && !window.__v74CalcHooked) {
    window.__v74CalcHooked = true;
    const origOpen = openCashbookCalcModal;
    openCashbookCalcModal = function (type) {
      calcStockLines = [];
      calcLastDetailsText = '';
      calcEditLoadedIdx = null;
      const r = origOpen.apply(this, arguments);
      syncCalcStockButton();
      return r;
    };
    const origEdit = openEditCashbookCalc;
    openEditCashbookCalc = function (realIndex) {
      const r = origEdit.apply(this, arguments);
      const tx = cashData[realIndex];
      calcStockLines = (tx && Array.isArray(tx.stockLines)) ? tx.stockLines.map(l => Object.assign({}, l)) : [];
      calcEditLoadedIdx = String(realIndex);
      calcLastDetailsText = calcStockLines.length ? calcStockDetailsText(calcStockLines) : '';
      syncCalcStockButton();
      return r;
    };
    const origClose = closeCashbookCalcModal;
    closeCashbookCalcModal = function () {
      calcStockLines = [];
      calcLastDetailsText = '';
      calcEditLoadedIdx = null;
      closeStockPicker();
      return origClose.apply(this, arguments);
    };
  }
})();

/* Node unit-test export (no effect in the browser) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calcStockPreSave, calcStockPostSave, calcStockReverseForEntry, calcStockReapplyForRestore,
    calcStockLinesTotal, calcStockDetailsText, defaultSellPrice,
    _state: () => ({ calcStockLines, _calcStockPending }),
    _set: (lines) => { calcStockLines = lines; }
  };
}


/* =========================================================
 * UNIVERSAL SECTION STOCK-SALE BRIDGE (Service, Order & Khata)
 * Lets Owner & permitted Staff pick spare parts (e.g. Y20 LCD) inside
 * Service, Order, or Customer Khata, collect payment -> automatically
 * registers in Cashbook AND deducts Stock OUT!
 * ========================================================= */
let _secStockContext = 'CASHBOOK'; // 'CASHBOOK' | 'SERVICE_ADD' | 'SERVICE_EDIT' | 'ORDER_ADD' | 'KHATA_ENTRY'
let _secStockDrafts = { SERVICE_ADD: [], SERVICE_EDIT: [], ORDER_ADD: [], KHATA_ENTRY: [] };

function getSecStockList(ctx) {
  if (ctx === 'CASHBOOK') return calcStockLines;
  if (!_secStockDrafts[ctx]) _secStockDrafts[ctx] = [];
  return _secStockDrafts[ctx];
}

function setSecStockList(ctx, lines) {
  if (ctx === 'CASHBOOK') { calcStockLines = lines; return; }
  _secStockDrafts[ctx] = lines;
}

function openSectionStockPicker(ctx) {
  if (!canUseStockPickerNow()) return showToast('🔒 Select Stock ke liye Owner ki permission zaroori hai.');
  _secStockContext = ctx || 'CASHBOOK';
  if (_secStockContext === 'CASHBOOK') {
    openStockPicker();
    return;
  }
  ensureStockPickerModal();
  _spSelectedCat = 'ALL';
  let changed = false;
  (Array.isArray(stockData) ? stockData : []).forEach(it => {
    if (it && !it.id) { it.id = genId('STK'); changed = true; }
  });
  if (changed) safeSave('st_stock_ios_v3', stockData);
  const hd = document.getElementById('spModalHeading');
  if (hd) {
    hd.textContent = isSupplierKhataContext(_secStockContext) ? '📦 Select Stock (Supplier)' : '📦 Select Stock';
  }
  document.getElementById('spSearch').value = '';
  renderSectionStockPicker();
  document.getElementById('stockPickerModal').style.display = 'flex';
}

function isSupplierKhataContext(ctx) {
  if (ctx !== 'KHATA_ENTRY' || typeof partiesData === 'undefined' || typeof activePartyId === 'undefined') return false;
  const p = partiesData.find(x => x && x.id === activePartyId);
  return !!(p && p.type === 'SUPPLIER');
}

function renderSectionStockPicker() {
  const ctx = _secStockContext;
  if (ctx === 'CASHBOOK') return renderStockPicker();
  const lines = getSecStockList(ctx);
  const q = (document.getElementById('spSearch').value || '').toLowerCase().trim();
  const prevHeldMap = {};
  if (ctx === 'SERVICE_EDIT' && typeof jobsData !== 'undefined' && typeof activeEditIndex !== 'undefined' && jobsData[activeEditIndex]) {
    (jobsData[activeEditIndex].stockLines || []).forEach(l => {
      prevHeldMap[l.stockId] = (prevHeldMap[l.stockId] || 0) + (Number(l.qty) || 0);
    });
  } else if (ctx === 'KHATA_ENTRY' && typeof isEditingEntry !== 'undefined' && isEditingEntry && typeof partiesData !== 'undefined') {
    const p = partiesData.find(x => x && x.id === activePartyId);
    const e = p && p.entries && p.entries[activeEditingEntryIndex];
    if (e && Array.isArray(e.stockLines)) {
      e.stockLines.forEach(l => {
        prevHeldMap[l.stockId] = (prevHeldMap[l.stockId] || 0) + (Number(l.qty) || 0);
      });
    }
  }

  const isSupplierCtx = isSupplierKhataContext(ctx);
  const effQty = it => (Number(it.qty) || 0) + (prevHeldMap[it.id] || 0);
  const baseItems = (Array.isArray(stockData) ? stockData : [])
    .filter(it => it && (isSupplierCtx ? true : effQty(it) > 0));
  renderStockPickerCategoryBar(baseItems);
  const items = baseItems
    .filter(it => _spSelectedCat === 'ALL' || (String(it.cat || 'Others').trim() || 'Others') === _spSelectedCat)
    .filter(it => matchStockPickerSearch(it, q))
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

  const sel = document.getElementById('spSelected');
  sel.innerHTML = lines.length
    ? lines.map(l => `
        <div class="stk-log-row">
          <span>${escapeHtml(l.name)} × ${escapeHtml(l.qty)} @ ₹${escapeHtml(l.sellPrice)} = <b>₹${fmt2(l.qty * l.sellPrice)}</b></span>
          <button type="button" class="btn-del" onclick="removeSectionStockLine('${escapeHtml(l.stockId)}')">✕</button>
        </div>`).join('') + `<div style="text-align:right; font-weight:800; margin-top:4px;">Total ₹${fmt2(calcStockLinesTotal(lines))}</div>`
    : '<div style="font-size:12px; color:var(--text-sub);">No spare parts selected yet.</div>';

  const list = document.getElementById('spList');
  list.innerHTML = items.length ? items.map(it => {
    const inSale = lines.find(l => l.stockId === it.id);
    const qtyDef = inSale ? inSale.qty : '';
    const priceDef = inSale ? inSale.sellPrice : '';
    return `
      <div class="record-card" style="padding:8px; margin-bottom:6px; cursor:pointer;"
           onclick="if(!event.target.closest('input,button')) quickSelectSectionStock('${escapeHtml(it.id)}')">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:800;">${escapeHtml(it.name || 'Spare Part')}</div>
          <div style="font-size:11px; color:var(--text-sub);">${escapeHtml(it.cat || '')} • in stock <b>${escapeHtml(it.qty)}</b> pcs • cost ₹${escapeHtml(it.cost || 0)}</div>
          <div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap;">
            <input type="number" id="spq_${escapeHtml(it.id)}" class="input-ctrl" min="1" ${isSupplierCtx ? '' : `max="${Number(it.qty)}"`} value="${qtyDef}" placeholder="Qty" style="width:80px;">
            <input type="number" id="spp_${escapeHtml(it.id)}" class="input-ctrl" min="0" value="${priceDef}" placeholder="${isSupplierCtx ? 'Purchase price ₹' : 'Sell price ₹'}" style="width:120px;">
            <button type="button" class="btn-save-confirm" style="padding:6px 12px;" onclick="addSectionStockLine('${escapeHtml(it.id)}')">${inSale ? 'Update' : 'Add'}</button>
          </div>
        </div>
      </div>`;
  }).join('') : '<div style="text-align:center; color:var(--text-sub); padding:12px;">No items available.</div>';
}

function quickSelectSectionStock(id) {
  const qEl = document.getElementById('spq_' + id);
  const pEl = document.getElementById('spp_' + id);
  if (qEl && (!qEl.value || Number(qEl.value) <= 0)) {
    qEl.focus();
    return;
  }
  if (pEl && (pEl.value === '' || !(Number(pEl.value) >= 0))) {
    pEl.focus();
    return;
  }
  addSectionStockLine(id);
}

function addSectionStockLine(id) {
  const ctx = _secStockContext;
  if (ctx === 'CASHBOOK') return addCalcStockLine(id);
  const it = stockItemById(id);
  if (!it) return showToast('Item not found.');
  const qEl = document.getElementById('spq_' + id), pEl = document.getElementById('spp_' + id);
  const isSupplierCtx = isSupplierKhataContext(ctx);
  if (!qEl || qEl.value === '' || !Number.isInteger(Number(qEl.value)) || Number(qEl.value) < 1) {
    if (qEl) qEl.focus();
    return showToast('Enter quantity.');
  }
  const qty = Number(qEl.value);
  let heldQty = 0;
  if (ctx === 'SERVICE_EDIT' && typeof jobsData !== 'undefined' && typeof activeEditIndex !== 'undefined' && jobsData[activeEditIndex]) {
    (jobsData[activeEditIndex].stockLines || []).forEach(l => { if (l.stockId === id) heldQty += (Number(l.qty) || 0); });
  } else if (ctx === 'KHATA_ENTRY' && typeof isEditingEntry !== 'undefined' && isEditingEntry && typeof partiesData !== 'undefined') {
    const p = partiesData.find(x => x && x.id === activePartyId);
    const e = p && p.entries && p.entries[activeEditingEntryIndex];
    if (e && Array.isArray(e.stockLines)) {
      e.stockLines.forEach(l => { if (l.stockId === id) heldQty += (Number(l.qty) || 0); });
    }
  }
  const maxAvail = (Number(it.qty) || 0) + heldQty;
  if (!isSupplierCtx && qty > maxAvail) return showToast(`Only ${maxAvail} pcs of ${it.name} available.`);
  if (!pEl || pEl.value === '' || !(Number(pEl.value) >= 0)) {
    if (pEl) pEl.focus();
    return showToast(isSupplierCtx ? 'Enter purchase price.' : 'Enter sell price.');
  }
  const line = { stockId: id, name: it.name || 'Spare Part', qty, sellPrice: Number(pEl.value), unitCost: Number(it.cost) || 0 };
  const list = getSecStockList(ctx).slice();
  const i = list.findIndex(l => l.stockId === id);
  if (i >= 0) list[i] = line; else list.push(line);
  setSecStockList(ctx, list);
  applySectionStockToForm(ctx);
  renderSectionStockPicker();
  showToast('Added! Qty & Price updated.');
}

function removeSectionStockLine(id) {
  const ctx = _secStockContext;
  if (ctx === 'CASHBOOK') return removeCalcStockLine(id);
  const list = getSecStockList(ctx).filter(l => l.stockId !== id);
  setSecStockList(ctx, list);
  applySectionStockToForm(ctx);
  renderSectionStockPicker();
}

function applySectionStockToForm(ctx) {
  const lines = getSecStockList(ctx);
  const tot = calcStockLinesTotal(lines);
  const summary = calcStockDetailsText(lines);

  if (ctx === 'SERVICE_ADD') {
    const badge = document.getElementById('jSelStockCount');
    if (badge) badge.textContent = lines.length ? ` (${lines.length})` : '';
    const costEl = document.getElementById('jCost');
    if (costEl && lines.length) {
      costEl.value = tot;
      if (typeof recalcJobAddDue === 'function') recalcJobAddDue();
    }
    const noteEl = document.getElementById('jNote');
    if (noteEl && summary) {
      const base = (noteEl.value || '').replace(/\s*\|\s*Parts:.*$/, '').trim();
      noteEl.value = [base, 'Parts: ' + summary].filter(Boolean).join(' | ');
    }
  } else if (ctx === 'ORDER_ADD') {
    const badge = document.getElementById('ordSelStockCount');
    if (badge) badge.textContent = lines.length ? ` (${lines.length})` : '';
    const itemsEl = document.getElementById('orderItems');
    if (itemsEl && summary) {
      const base = (itemsEl.value || '').replace(/\s*\|\s*Stock:.*$/, '').trim();
      itemsEl.value = [base, 'Stock: ' + summary].filter(Boolean).join(' | ');
    }
    const totEl = document.getElementById('orderTotalAmt');
    if (totEl && lines.length) {
      totEl.value = tot;
      if (typeof recalcOrderBalance === 'function') recalcOrderBalance();
    }
  } else if (ctx === 'SERVICE_EDIT') {
    const badge = document.getElementById('ed_jSelStockCount');
    if (badge) badge.textContent = lines.length ? ` (${lines.length})` : '';
    const sumEl = document.getElementById('ed_jAddInSummary');
    if (sumEl) sumEl.textContent = lines.length ? summary : 'Select stock items & price';
    const costEl = document.getElementById('ed_jCost');
    if (costEl && lines.length) {
      costEl.value = tot;
      if (typeof recalcEditJobDue === 'function') recalcEditJobDue();
    }
    const noteEl = document.getElementById('ed_jNote');
    if (noteEl) {
      const base = (noteEl.value || '').replace(/\s*\|\s*Parts:.*$/, '').trim();
      noteEl.value = summary ? [base, 'Parts: ' + summary].filter(Boolean).join(' | ') : base;
    }
  } else if (ctx === 'KHATA_ENTRY') {
    const badge = document.getElementById('entSelStockCount');
    if (badge) badge.textContent = lines.length ? ` (${lines.length})` : '';
    const amtEl = document.getElementById('entAmt');
    if (amtEl) {
      amtEl.value = lines.length ? tot : '';
    }
    const noteEl = document.getElementById('entNote');
    if (noteEl) {
      const base = (noteEl.value || '').replace(/\s*\|\s*Stock:.*$/, '').trim();
      noteEl.value = summary ? [base, 'Stock: ' + summary].filter(Boolean).join(' | ') : base;
    }
  }
}

function commitSectionStockDeduction(ctx, sourceLabel, dateStr, refId, extraCashInfo, stockDirection) {
  const lines = getSecStockList(ctx).slice();
  if (!lines.length) return [];
  const dir = stockDirection === 'IN' ? 'IN' : 'OUT';
  const applied = [];
  lines.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it) return;
    if (dir === 'IN') {
      const addQty = Math.max(1, Number(l.qty) || 1);
      it.qty = (Number(it.qty) || 0) + addQty;
      if (Number(l.sellPrice) > 0) it.cost = Number(l.sellPrice);
      stockLogPush(it, 'IN', addQty, sourceLabel, Number(l.sellPrice) || it.cost, dateStr || getTodayString());
      const lg = it.log[it.log.length - 1];
      if (lg && refId) lg.refId = refId;
      stampEditActor(it);
      applied.push({ stockId: l.stockId, name: it.name, qty: addQty, sellPrice: l.sellPrice, unitCost: Number(it.cost) || 0, direction: 'IN' });
    } else {
      const sellQty = Math.min(Math.max(1, Number(l.qty) || 1), Math.max(0, Number(it.qty) || 0));
      if (sellQty <= 0) return;
      it.qty = (Number(it.qty) || 0) - sellQty;
      stockLogPush(it, 'OUT', sellQty, sourceLabel, it.cost, dateStr || getTodayString(), l.sellPrice);
      const lg = it.log[it.log.length - 1];
      if (lg && refId) lg.refId = refId;
      stampEditActor(it);
      applied.push({ stockId: l.stockId, name: it.name, qty: sellQty, sellPrice: l.sellPrice, unitCost: Number(it.cost) || 0, direction: 'OUT' });
    }
  });
  if (applied.length) {
    safeSave('st_stock_ios_v3', stockData);
    try { renderStockCards(); } catch (e) {}
  }

  // Only register in Cashbook when extraCashInfo is explicitly passed (never for Supplier Khata!)
  if (extraCashInfo && Number(extraCashInfo.amt) > 0 && typeof cashData !== 'undefined') {
    const isStaff = !!(currentRoleContext && currentRoleContext.isStaff);
    const cashEntry = {
      ...(isStaff ? {} : currentActorStamp()),
      id: genId('TX'),
      date: extraCashInfo.date || getTodayString(),
      time: getCurrentTime12H(),
      type: 'IN',
      mode: 'CASH',
      amt: Number(extraCashInfo.amt),
      desc: extraCashInfo.desc || sourceLabel,
      stockLines: applied
    };
    if (isStaff && typeof currentUser !== 'undefined' && currentUser) {
      cashEntry.ownerUid = activeShopOwnerUid;
      cashEntry.staffUid = currentUser.uid;
      cashEntry.staffEmail = (currentUser.email || '').toLowerCase();
      cashEntry.staffName = currentRoleContext.staffName || currentUser.name || 'Staff';
      cashEntry.createdAt = new Date().toISOString();
    }
    cashData.unshift(cashEntry);
    if (typeof syncCashEntryToCloud === 'function') syncCashEntryToCloud(cashEntry, false);
    if (!isStaff) safeSave('st_cash_ios_v3', cashData);
    try { renderCashCards(); } catch (e) {}
  }

  setSecStockList(ctx, []);
  applySectionStockToForm(ctx);
  return applied;
}

(function hookUniversalSectionStock() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const wrap = (name, make) => {
    if (typeof window[name] !== 'function' || window['__v148_' + name]) return;
    window['__v148_' + name] = true;
    window[name] = make(window[name]);
  };

  // Show/hide section Select Stock buttons based on permission
  const refreshSecStockBtns = () => {
    const show = canUseStockPickerNow();
    ['jSelectStockBtn', 'ordSelectStockBtn', 'entSelectStockBtn'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.style.display = show ? '' : 'none';
    });
  };
  setTimeout(refreshSecStockBtns, 250);
  wrap('applyRolePermissionsToUI', orig => function () {
    const r = orig.apply(this, arguments);
    refreshSecStockBtns();
    return r;
  });

  // Service Add -> deduct selected parts on save (Cashbook already receives payment via recordJobAdvanceCash / settleJobBalanceCash)
  wrap('saveNewJobTicket', orig => function () {
    const before = jobsData.length;
    const r = orig.apply(this, arguments);
    if (jobsData.length > before && getSecStockList('SERVICE_ADD').length) {
      const job = jobsData[0];
      const used = commitSectionStockDeduction('SERVICE_ADD', `Service: ${job.model || ''} (${job.name || ''})`, job.date, job.id, null, 'OUT');
      if (used.length) {
        job.stockLines = used;
        safeSave('st_jobs_ios_v3', jobsData);
      }
    }
    return r;
  });

  // Order Add -> deduct selected parts on save (Cashbook already receives advance/payment via syncCustomerOrderToCashbook)
  wrap('saveNoteForm', orig => function () {
    const isOrder = (typeof noteSubTab !== 'undefined' && noteSubTab === 'ORDERS');
    const wasNew = !activeNoteId;
    const before = (notesData && Array.isArray(notesData.orders)) ? notesData.orders.length : 0;
    const r = orig.apply(this, arguments);
    if (isOrder && wasNew && notesData.orders.length > before && getSecStockList('ORDER_ADD').length) {
      const ord = notesData.orders[0];
      const used = commitSectionStockDeduction('ORDER_ADD', `Order: ${ord.custName || 'Customer'}`, ord.paymentDate || ord.date, ord.id, null, 'OUT');
      if (used.length) {
        ord.stockLines = used;
        saveNotesData();
      }
    }
    return r;
  });

  // Khata Transaction (Add & Edit) -> handle stock items & register strictly in Supplier Khata (never Cashbook for Suppliers!)
  wrap('submitLedgerEntry', orig => function () {
    const party = (typeof partiesData !== 'undefined') ? partiesData.find(p => p.id === activePartyId) : null;
    const wasEditing = isEditingEntry;
    const editIdx = activeEditingEntryIndex;
    const entryTypeNow = activeEntryType;
    const amtNow = Math.round((Number((document.getElementById('entAmt') || {}).value) || 0) * 100) / 100;
    const dateNow = (document.getElementById('entDate') || {}).value || getTodayString();
    const linesBefore = getSecStockList('KHATA_ENTRY').slice();
    const prevEntry = (wasEditing && party && Array.isArray(party.entries)) ? party.entries[editIdx] : null;
    const prevLines = (prevEntry && Array.isArray(prevEntry.stockLines)) ? prevEntry.stockLines.map(l => ({ ...l })) : [];
    const isSupplier = !!(party && party.type === 'SUPPLIER');

    const r = orig.apply(this, arguments);

    if (party && Array.isArray(party.entries) && party.entries.length) {
      const targetEntry = wasEditing ? party.entries[editIdx] : party.entries[party.entries.length - 1];
      if (targetEntry) {
        if (wasEditing && prevLines.length) {
          prevLines.forEach(l => {
            const it = stockItemById(l.stockId);
            if (!it) return;
            const prevDir = l.direction || (isSupplier && (prevEntry.type === 'GOT') ? 'IN' : 'OUT');
            if (prevDir === 'IN') {
              it.qty = Math.max(0, (Number(it.qty) || 0) - (Number(l.qty) || 0));
            } else {
              it.qty = (Number(it.qty) || 0) + (Number(l.qty) || 0);
            }
            it.log = (it.log || []).filter(x => x.refId !== targetEntry.id);
          });
          safeSave('st_stock_ios_v3', stockData);
        }

        if (linesBefore.length) {
          // For Supplier Khata: GOT (purchase/bill) adds stock IN; GAVE/RETURN deducts stock OUT; NEVER touch Cashbook!
          const stockDir = isSupplier ? (entryTypeNow === 'GOT' ? 'IN' : 'OUT') : 'OUT';
          const payInfo = (!isSupplier && !wasEditing && party.type === 'CUSTOMER' && entryTypeNow === 'GOT' && amtNow > 0)
            ? { amt: amtNow, date: dateNow, desc: `Khata Sale (${party.name}): ${calcStockDetailsText(linesBefore)}` }
            : null;
          const applied = commitSectionStockDeduction('KHATA_ENTRY', `Khata (${party.name})`, dateNow, targetEntry.id, payInfo, stockDir);
          if (applied.length) targetEntry.stockLines = applied;
          else delete targetEntry.stockLines;
        } else {
          delete targetEntry.stockLines;
          setSecStockList('KHATA_ENTRY', []);
        }
        safeSave('st_parties_ios_v3', partiesData);
        if (typeof refreshLedgerView === 'function') refreshLedgerView();
        if (typeof renderKhataCards === 'function') renderKhataCards();
      }
    }
    return r;
  });

  wrap('openAddEntryModal', orig => function () {
    setSecStockList('KHATA_ENTRY', []);
    applySectionStockToForm('KHATA_ENTRY');
    refreshSecStockBtns();
    return orig.apply(this, arguments);
  });

  wrap('openEditLedgerEntry', orig => function (entryIndex) {
    const r = orig.apply(this, arguments);
    const party = (typeof partiesData !== 'undefined') ? partiesData.find(p => p.id === activePartyId) : null;
    const entry = party && Array.isArray(party.entries) ? party.entries[entryIndex] : null;
    const existingLines = (entry && Array.isArray(entry.stockLines)) ? entry.stockLines.map(l => ({ ...l })) : [];
    setSecStockList('KHATA_ENTRY', existingLines);
    const badge = document.getElementById('entSelStockCount');
    if (badge) badge.textContent = existingLines.length ? ` (${existingLines.length})` : '';
    refreshSecStockBtns();
    return r;
  });
})();


function applyServiceEditAddInStock(job) {
  if (!job || (typeof isTcJob === 'function' && isTcJob(job))) return;
  const prev = Array.isArray(job.stockLines) ? job.stockLines.map(l => ({ ...l })) : [];
  const next = getSecStockList('SERVICE_EDIT').slice();
  if (!prev.length && !next.length) return;

  // 1) Reverse previous stock deductions for this service job
  prev.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it) return;
    it.qty = (Number(it.qty) || 0) + (Number(l.qty) || 0);
    it.log = (it.log || []).filter(x => x.refId !== job.id);
  });

  // 2) Deduct newly selected stock quantities & record OUT log
  const applied = [];
  next.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it) return;
    const sellQty = Math.min(Math.max(1, Number(l.qty) || 1), Math.max(0, Number(it.qty) || 0));
    if (sellQty <= 0) return;
    it.qty = (Number(it.qty) || 0) - sellQty;
    stockLogPush(it, 'OUT', sellQty, `Service Add-In: ${job.model || ''} (${job.name || ''})`, it.cost, job.addInDate || job.date || getTodayString(), l.sellPrice);
    const lg = it.log[it.log.length - 1];
    if (lg) lg.refId = job.id;
    stampEditActor(it);
    applied.push({ stockId: l.stockId, name: it.name, qty: sellQty, sellPrice: l.sellPrice, unitCost: Number(it.cost) || 0 });
  });

  if (applied.length) job.stockLines = applied;
  else delete job.stockLines;

  // 3) Sync Cashbook IN entry for the Add-In amount when job is not yet PAID/ADVANCE (PAID/ADVANCE already records to Cashbook)
  const addInTotal = calcStockLinesTotal(applied);
  const existingAddIn = job.addInCashId ? cashData.find(x => x && x.id === job.addInCashId) : null;
  if (addInTotal > 0 && svcPayNorm(job.pay) === 'UNPAID') {
    const desc = `Service Add-In: ${job.model || ''} (${job.name || ''}) | ${calcStockDetailsText(applied)}`;
    if (existingAddIn) {
      setCashEntryFields(existingAddIn, {
        type: 'IN', mode: 'CASH', amt: addInTotal,
        date: job.addInDate || job.date || getTodayString(), time: job.addInTime || job.time || getCurrentTime12H(),
        desc, linkedJobId: job.id, stockLines: applied
      });
      Object.assign(existingAddIn, currentActorStamp());
      syncCashEntryToCloud(existingAddIn, false);
    } else {
      const tx = {
        ...currentActorStamp(),
        id: genId('TX'), linkedJobId: job.id,
        date: job.addInDate || job.date || getTodayString(), time: job.addInTime || job.time || getCurrentTime12H(),
        type: 'IN', mode: 'CASH', amt: addInTotal, desc, stockLines: applied
      };
      cashData.unshift(tx);
      job.addInCashId = tx.id;
      syncCashEntryToCloud(tx, false);
    }
  } else if (existingAddIn) {
    removeCashEntry(job.addInCashId);
    job.addInCashId = '';
  }

  safeSave('st_stock_ios_v3', stockData);
  try { renderStockCards(); } catch (e) {}
  setSecStockList('SERVICE_EDIT', []);
}
