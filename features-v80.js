/* SUMAIYA TELECOM v80: Tc Service -> Customer Khata integration */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const cleanPhone = v => String(v || '').replace(/\D/g, '').slice(-10);
  const normMode = v => String(v || 'CASH').toUpperCase() === 'ONLINE' ? 'ONLINE' : 'CASH';
  function tcPaymentModeField(id, value) {
    return `<label class="field-lbl">Payment Mode</label><select id="${id}" class="select-ctrl"><option value="CASH" ${normMode(value) === 'CASH' ? 'selected' : ''}>Cash</option><option value="ONLINE" ${normMode(value) === 'ONLINE' ? 'selected' : ''}>Online</option></select>`;
  }
  function ensureCreateModeField() {
    return; // v88: Tc advance goes to the supplier khata; no Cashbook mode field
    const adv = $('tcAdv');
    if (!adv || $('tcPaymentMode')) return;
    const row = adv.closest('.row-split');
    if (!row) return;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin:4px 0 8px;';
    wrap.innerHTML = tcPaymentModeField('tcPaymentMode', 'CASH');
    row.insertAdjacentElement('afterend', wrap);
  }
  function syncTcKhata(service) {
    return {ok:true, disabled:true}; // v88: Tc Service settles with the SUPPLIER khata (app.js), never the customer khata
    if (!service || !service.id) return {ok:false, reason:'missing-service'};
    const phone = cleanPhone(service.phone);
    if (phone.length !== 10) {
      if (typeof showToast === 'function') showToast('TC Collect: valid 10-digit customer mobile number required for Khata sync.');
      return {ok:false, reason:'invalid-phone'};
    }
    const party = (Array.isArray(partiesData) ? partiesData : []).find(p =>
      p.type === 'CUSTOMER' && cleanPhone(p.phone) === phone
    );
    if (!party) {
      if (typeof showToast === 'function') showToast('TC Collect: matching customer not found in Customer Khata. Create the Khata account first.');
      return {ok:false, reason:'party-not-found'};
    }
    party.entries = Array.isArray(party.entries) ? party.entries : [];
    const ledgerId = 'TC-COLLECT-' + service.id;
    const old = party.entries.find(e => e.id === ledgerId || e.sourceServiceId === service.id);
    if (service.svc !== 'COLLECT') {
      if (old) {
        party.entries = party.entries.filter(e => e !== old);
        safeSave('st_parties_ios_v3', partiesData);
        if (typeof renderKhataCards === 'function') renderKhataCards();
      }
      return {ok:true, removed:!!old};
    }
    const total = Math.max(0, Number(service.cost) || 0);
    const advance = Math.min(total, Math.max(0, Number(service.adv) || 0));
    const amount = Math.max(0, total - advance);
    if (amount <= 0) {
      if (old) party.entries = party.entries.filter(e => e !== old);
      safeSave('st_parties_ios_v3', partiesData);
      if (typeof renderKhataCards === 'function') renderKhataCards();
      return {ok:true, amount:0};
    }
    const paid = service.pay === 'PAID';
    const entry = {
      id: ledgerId, source: 'TC_SERVICE_COLLECT', sourceServiceId: service.id,
      type: paid ? 'GOT' : 'GAVE', amt: amount,
      date: service.date || getTodayString(), time: service.time || getCurrentTime12H(),
      mode: normMode(service.paymentMode), note: `Tc Service ${paid ? 'Paid' : 'Due'}: ${service.model || 'Service'}`,
      desc: `Tc Service ${paid ? 'Paid' : 'Due'} - ${service.model || ''}`,
      ...((typeof currentActorStamp === 'function') ? currentActorStamp() : {})
    };
    if (old) Object.assign(old, entry);
    else party.entries.unshift(entry);
    safeSave('st_parties_ios_v3', partiesData);
    if (typeof renderKhataCards === 'function') renderKhataCards();
    if (typeof refreshDashboard === 'function') refreshDashboard();
    return {ok:true, amount, paid};
  }

  // Contact Picker is already used by Job Sheets and Khata. Keep TC button wired to same native picker.
  window.pickPhoneContactForTc = function () {
    if (typeof pickPhoneContactIntoInputs === 'function') return pickPhoneContactIntoInputs('tcName', 'tcPhone');
    const input = $('tcPhone'); if (input) input.focus();
    if (typeof showToast === 'function') showToast('Contact picker is not supported in this browser. Enter the mobile number manually.');
  };

  const oldSaveTc = window.saveNewTcTicket;
  if (typeof oldSaveTc === 'function') {
    window.saveNewTcTicket = function () {
      ensureCreateModeField();
      const mode = normMode($('tcPaymentMode') && $('tcPaymentMode').value);
      const beforeIds = new Set((Array.isArray(jobsData) ? jobsData : []).map(j => j.id));
      const beforeCashIds = new Set((Array.isArray(cashData) ? cashData : []).map(x => x.id));
      oldSaveTc();
      const created = Array.isArray(jobsData) ? jobsData.find(j => j.kind === 'TC' && j.id && !beforeIds.has(j.id)) : null;
      if (created) {
        created.paymentMode = mode;
        (Array.isArray(cashData) ? cashData : []).forEach(x => {
          if (!beforeCashIds.has(x.id) && String(x.desc || '').startsWith('Advance (Tc Service):')) x.mode = mode;
        });
        safeSave('st_cash_ios_v3', cashData);
        safeSave('st_jobs_ios_v3', jobsData);
        if (created.svc === 'COLLECT') {
          const result = syncTcKhata(created);
          if (!result.ok && typeof showToast === 'function') showToast('Service saved; Khata sync needs attention.');
        }
      }
    };
  }

  const oldOpenEdit = window.openEditModal;
  if (typeof oldOpenEdit === 'function') {
    window.openEditModal = function (...args) {
      const result = oldOpenEdit.apply(this, args);
      try {
        if (typeof activeEditTarget !== 'undefined' && activeEditTarget === 'job' &&
            typeof jobsData !== 'undefined' && jobsData[activeEditIndex] && isTcJob(jobsData[activeEditIndex])) {
          const item = jobsData[activeEditIndex];
          const svc = $('ed_jSvc');
          if (false && svc && !$('ed_tcPaymentMode')) { // v88: no Cashbook mode for Tc Service
            const row = svc.closest('.row-split') || svc.parentElement;
            const wrap = document.createElement('div');
            wrap.style.cssText = 'margin:6px 0;';
            wrap.innerHTML = tcPaymentModeField('ed_tcPaymentMode', item.paymentMode);
            row.insertAdjacentElement('afterend', wrap);
          }
        }
      } catch (e) { console.warn('[v80] edit mode field', e); }
      return result;
    };
  }

  const oldSubmitEdit = window.submitEditForm;
  if (typeof oldSubmitEdit === 'function') {
    window.submitEditForm = function (...args) {
      let before = null, mode = 'CASH', idx = -1;
      try {
        if (typeof activeEditTarget !== 'undefined' && activeEditTarget === 'job') {
          idx = activeEditIndex;
          const item = jobsData[idx];
          if (item && isTcJob(item)) {
            before = { svc:item.svc, pay:item.pay };
            mode = normMode($('ed_tcPaymentMode') && $('ed_tcPaymentMode').value || item.paymentMode);
          }
        }
      } catch (e) {}
      const result = oldSubmitEdit.apply(this, args);
      try {
        if (idx >= 0 && jobsData[idx] && isTcJob(jobsData[idx])) {
          const item = jobsData[idx];
          item.paymentMode = mode;
          safeSave('st_jobs_ios_v3', jobsData);
          if ((before && before.svc !== 'COLLECT' && item.svc === 'COLLECT') ||
              (item.svc === 'COLLECT' && (before.pay !== item.pay || before.svc === 'COLLECT'))) {
            const sync = syncTcKhata(item);
            if (!sync.ok && typeof showToast === 'function') showToast('TC saved, but Khata sync was not completed.');
          } else if (before && before.svc === 'COLLECT' && item.svc !== 'COLLECT') {
            syncTcKhata(item);
          }
        }
      } catch (e) { console.error('[v80] TC Khata sync failed', e); }
      return result;
    };
  }
  window.syncTcServiceToKhata = syncTcKhata;
  document.addEventListener('DOMContentLoaded', ensureCreateModeField);
  setTimeout(ensureCreateModeField, 0);
})();
