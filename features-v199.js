/* ===== v199: Service Add-In stock ko job ke saath sambhalna ===== *
 * - Job delete: job ka Add-In stock wapas stock mein (job recycle bin mein rahta hai, stockLines bachi rehti hain)
 * - Add-In Cashbook entry delete: stock wapas, aur job se Add-In link hat jata hai (double return nahi hota)
 * - Job restore: Add-In stock dobara deduct hota hai (jitna stock available ho)
 * Stock logs Service Add-In ke refId = job.id se pehchane jaate hain. */

// clear=true -> job ki stockLines bhi hata do (Add-In entry delete par). false -> job delete par bin copy ke liye rakho.
function returnJobAddInStock(job, clear) {
  if (!job || !Array.isArray(job.stockLines) || !job.stockLines.length) return 0;
  let n = 0;
  job.stockLines.forEach(l => {
    const it = stockItemById(l.stockId);
    if (!it) return;
    it.qty = (Number(it.qty) || 0) + (Number(l.qty) || 0);
    it.log = (it.log || []).filter(x => !(x && x.refId === job.id && x.type === 'OUT'));
    stampEditActor(it);
    n++;
  });
  if (clear) {
    delete job.stockLines;
  }
  if (n) {
    safeSave('st_stock_ios_v3', stockData);
    try { renderStockCards(); } catch (e) {}
  }
  return n;
}

// Job restore par Add-In stock dobara kam karo. Jo stock kam pad jaaye use skip karke batao.
function reapplyJobAddInStock(job) {
  if (!job || !Array.isArray(job.stockLines) || !job.stockLines.length) return [];
  const kept = [], skipped = [];
  job.stockLines.forEach(l => {
    const it = stockItemById(l.stockId);
    const q = Number(l.qty) || 0;
    if (!it || q <= 0 || (Number(it.qty) || 0) < q) { skipped.push(l.name); return; }
    it.qty = (Number(it.qty) || 0) - q;
    stockLogPush(it, 'OUT', q, `Service Add-In: ${job.model || ''} (${job.name || ''})`, it.cost, job.date || getTodayString(), l.sellPrice);
    const lg = it.log[it.log.length - 1];
    if (lg) lg.refId = job.id;
    stampEditActor(it);
    kept.push(l);
  });
  job.stockLines = kept;
  if (!kept.length) delete job.stockLines;
  safeSave('st_stock_ios_v3', stockData);
  try { renderStockCards(); } catch (e) {}
  if (skipped.length) showToast('Stock kam hai, ye item dobara kam nahi hue: ' + skipped.join(', '));
  return kept;
}
