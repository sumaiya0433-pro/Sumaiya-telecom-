/* ===== v201: Purane job mein edit karke amount badle to farak AAJ ki cashbook mein =====
 * Balance entry (jab balance liya tha us din ki) waise hi rehti hai.
 * Total amount badla to sirf FARAK ek alag entry (Extra / Refund) ban kar aaj ki date par jaata hai.
 * job.adjTotal = ab tak ke adjustments ka total (entry delete hone par bhi dobara nahi banega). */

function settleEditBalanceCash(job, dateStr, timeStr) {
  const balEntry = job.deliveryCashId ? cashData.find(x => x && x.id === job.deliveryCashId) : null;
  // Pehli baar paid / TC / unpaid: purana settle logic (balance entry banegi ya hategi)
  if (isTcJob(job) || svcPayNorm(job.pay) !== 'PAID' || job.svc !== 'DELIVERY' || !balEntry) { settleJobBalanceCash(job); return; }

  const collected = (Number(balEntry.amt) || 0) + (Number(job.adjTotal) || 0);
  const target = jobBalanceAmt(job);
  const diff = Math.round((target - collected) * 100) / 100;

  // v208: Purana amount apni date par rahe. Date sirf tab aaj hoti hai jab amount kabhi nahi badla
  // (koi adjustment nahi). Naya amount add/refund ho to purani entry ki date nahi badalti.
  const noAdjustmentEver = !(Number(job.adjTotal) || 0) && !diff;
  if (noAdjustmentEver && dateStr && balEntry.date !== dateStr) {
    balEntry.date = dateStr;
    if (timeStr) balEntry.time = timeStr;
    job.balDate = dateStr;
    if (timeStr) job.balTime = timeStr;
    Object.assign(balEntry, currentActorStamp());
    syncCashEntryToCloud(balEntry, false);
  }
  if (!diff) return;

  const abs = Math.abs(diff);
  const mode = job.balMode === 'UPI' ? 'ONLINE' : 'CASH';
  const entry = {
    ...currentActorStamp(), id: genId('TX'), linkedJobId: job.id,
    date: dateStr || getTodayString(), time: timeStr || getCurrentTime12H(),
    type: diff > 0 ? 'IN' : 'OUT', mode, amt: abs,
    desc: `${diff > 0 ? 'Extra' : 'Refund'} (Edit): ${job.model || ''} (${job.name || ''})`
  };
  cashData.unshift(entry);
  if (!Array.isArray(job.adjCashIds)) job.adjCashIds = [];
  job.adjCashIds.push(entry.id);
  job.adjTotal = Math.round(((Number(job.adjTotal) || 0) + diff) * 100) / 100;
  syncCashEntryToCloud(entry, false);
}
