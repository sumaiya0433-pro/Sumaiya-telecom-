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
function syncCalcStockButton() {
  const btn = document.getElementById('calcSelectStockBtn');
  if (!btn) return;
  const allowed = calcTxType === 'IN' && (!(currentRoleContext && currentRoleContext.isStaff) || (hasPerm('selectStock') && hasPerm('canEdit')));
  btn.style.display = allowed ? '' : 'none';
  btn.querySelector('span').textContent = '📦 + Select Stock' + (calcStockLines.length ? ` (${calcStockLines.length})` : '');
}

/* ---------- picker modal ---------- */
function ensureStockPickerModal() {
  if (document.getElementById('stockPickerModal')) return;
  document.body.insertAdjacentHTML('beforeend', `
  <div class="modal-curtain" id="stockPickerModal" style="z-index:9500;">
    <div class="modal-box" style="max-width:540px; max-height:90vh; display:flex; flex-direction:column;">
      <h3>📦 Select Stock Sold</h3>
      <input type="text" id="spSearch" class="input-ctrl" placeholder="Search item, model, category or barcode" oninput="renderStockPicker()">
      <div id="spSelected" style="margin:8px 0;"></div>
      <div id="spList" style="overflow:auto; flex:1; min-height:120px; max-height:52vh;"></div>
      <div class="modal-btn-row"><button type="button" class="btn-save-confirm" onclick="closeStockPicker()">Done</button></div>
    </div>
  </div>`);
}
function openStockPicker() {
  if (currentRoleContext && currentRoleContext.isStaff && !(hasPerm('selectStock') && hasPerm('canEdit'))) return showToast('Select Stock needs owner permission (Select Stock + Can Edit).');
  if (calcTxType !== 'IN') return showToast('Stock selection is only for IN entries.');
  ensureStockPickerModal();
  let changed = false;
  stockData.forEach(it => { if (!it.id) { it.id = genId('STK'); changed = true; } });
  if (changed) safeSave('st_stock_ios_v3', stockData);
  document.getElementById('spSearch').value = '';
  renderStockPicker();
  document.getElementById('stockPickerModal').style.display = 'flex';
}
function closeStockPicker() {
  const m = document.getElementById('stockPickerModal');
  if (m) m.style.display = 'none';
}
function renderStockPicker() {
  const q = (document.getElementById('spSearch').value || '').toLowerCase().trim();
  const items = stockData
    .filter(it => Number(it.qty) > 0)
    .filter(it => !q || [it.name, it.compat, it.cat, it.barcode].some(v => String(v || '').toLowerCase().includes(q)))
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
    const qtyDef = inSale ? inSale.qty : 1;
    const priceDef = inSale ? inSale.sellPrice : defaultSellPrice(it);
    return `
      <div class="record-card" style="padding:8px; margin-bottom:6px;">
        <div style="flex:1; min-width:0;">
          <div style="font-weight:800;">${escapeHtml(it.name || 'Spare Part')}</div>
          <div style="font-size:11px; color:var(--text-sub);">${escapeHtml(it.cat || '')} • in stock <b>${escapeHtml(it.qty)}</b> pcs • cost ₹${escapeHtml(it.cost || 0)}</div>
          <div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap;">
            <input type="number" id="spq_${escapeHtml(it.id)}" class="input-ctrl" min="1" max="${Number(it.qty)}" value="${qtyDef}" placeholder="Qty" style="width:80px;">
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
  const newLines = (calcTxType === 'IN' && !(currentRoleContext && currentRoleContext.isStaff)) ? calcStockLines.slice() : [];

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
  const q = ((document.getElementById('stockSearchInput') || {}).value || '').trim();
  const searching = q.length > 0;
  const chrome = document.getElementById('stockTopChrome');
  const header = document.getElementById('stockActiveOptionHeader');
  if (chrome) chrome.style.display = searching ? 'none' : '';
  if (header) header.style.display = searching ? 'none' : '';
  const sortBar = document.getElementById('stockHeaderSortBar');
  if (sortBar) sortBar.style.display = 'flex';
  // Starting a search: if the user had scrolled down, bring the results block to the top at once
  if (searching && !_stockWasSearching) {
    const pane = document.getElementById('paneStock');
    const search = document.getElementById('stockSearchInput');
    if (pane && search && search.getBoundingClientRect().top < 0) {
      search.scrollIntoView({ block: 'start', behavior: 'auto' });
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
      const r = origOpen.apply(this, arguments);
      syncCalcStockButton();
      return r;
    };
    const origEdit = openEditCashbookCalc;
    openEditCashbookCalc = function (realIndex) {
      const r = origEdit.apply(this, arguments);
      const tx = cashData[realIndex];
      calcStockLines = (tx && Array.isArray(tx.stockLines)) ? tx.stockLines.map(l => Object.assign({}, l)) : [];
      calcLastDetailsText = calcStockLines.length ? calcStockDetailsText(calcStockLines) : '';
      syncCalcStockButton();
      return r;
    };
    const origClose = closeCashbookCalcModal;
    closeCashbookCalcModal = function () {
      calcStockLines = [];
      calcLastDetailsText = '';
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
