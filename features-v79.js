/* SUMAIYA TELECOM v79 additions */
(function () {
  let orderPhotoDraft = '';
  function byId(id) { return document.getElementById(id); }
  function compressOrderImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, 800 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  window.handleOrderPhotoFile = async function (input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    try {
      orderPhotoDraft = await compressOrderImage(file);
      const img = byId('orderPhotoPreview');
      const wrap = byId('orderPhotoPreviewWrap');
      if (img) img.src = orderPhotoDraft;
      if (wrap) wrap.style.display = 'block';
      if (typeof showToast === 'function') showToast('Order photo attached');
    } catch (e) { if (typeof showToast === 'function') showToast('Could not read this photo.'); }
    input.value = '';
  };
  window.removeOrderPhoto = function () {
    orderPhotoDraft = '';
    if (byId('orderPhotoPreviewWrap')) byId('orderPhotoPreviewWrap').style.display = 'none';
    if (byId('orderPhotoPreview')) byId('orderPhotoPreview').removeAttribute('src');
  };

  const originalOpenOrderForm = window.openNoteForm;
  window.openNoteForm = function (id) {
    originalOpenOrderForm(id);
    if (typeof noteSubTab !== 'undefined' && noteSubTab === 'ORDERS') {
      const order = id ? notesData.orders.find(x => x.id === id) : null;
      const pm = byId('orderPaymentMode'), pd = byId('orderPaymentDate');
      if (pm) pm.value = order && order.paymentMode ? order.paymentMode : 'CASH';
      if (pd) pd.value = order && order.paymentDate ? order.paymentDate : (order && order.date ? order.date : getTodayString());
      orderPhotoDraft = order && order.photo ? order.photo : '';
      if (orderPhotoDraft) {
        byId('orderPhotoPreview').src = orderPhotoDraft;
        byId('orderPhotoPreviewWrap').style.display = 'block';
      } else window.removeOrderPhoto();
    }
  };

  const originalSaveNoteForm = window.saveNoteForm;
  window.saveNoteForm = async function () {
    if (typeof noteSubTab !== 'undefined' && noteSubTab === 'ORDERS') {
      if (typeof hasPerm === 'function' && (!hasPerm('orders') || (activeNoteId ? !hasPerm('canEdit') : !hasPerm('canAdd')))) return;
      const wasEditing = !!activeNoteId;
      const orderId = activeNoteId;
      const oldOrder = wasEditing ? notesData.orders.find(x => x.id === orderId) : null;
      const oldLogged = Number(oldOrder && oldOrder.advanceCashLogged) || 0;
      const paymentMode = (byId('orderPaymentMode') && byId('orderPaymentMode').value) || 'CASH';
      const paymentDate = (byId('orderPaymentDate') && byId('orderPaymentDate').value) || getTodayString();
      const photo = orderPhotoDraft;
      originalSaveNoteForm();
      const saved = wasEditing ? notesData.orders.find(x => x.id === orderId) : notesData.orders[0];
      if (!saved) return;
      saved.paymentMode = paymentMode;
      saved.paymentDate = paymentDate;
      saved.photo = photo || '';
      const adv = Math.max(0, Number(saved.advanceAmount) || 0);
      const delta = Math.max(0, adv - oldLogged);
      if (delta > 0) {
        const logged = await addOrderCashEntry(saved, delta, paymentMode, paymentDate, 'Advance');
        if (logged) saved.advanceCashLogged = oldLogged + delta;
      }
      if (saved.status === 'Complete Order' && !saved.completionCashLogged) {
        const due = Math.max(0, (Number(saved.totalAmount) || 0) - adv);
        const logged = due > 0 ? await addOrderCashEntry(saved, due, paymentMode, paymentDate, 'Order completion') : true;
        if (logged) { saved.completionCashLogged = true; saved.completionCashAmount = due; }
      }
      if (typeof saveNotesData === 'function') saveNotesData();
      if (typeof pushShopDataToFirebaseCloud === 'function') pushShopDataToFirebaseCloud();
      if (typeof renderNotePane === 'function') renderNotePane();
      return;
    }
    return originalSaveNoteForm();
  };

  async function addOrderCashEntry(order, amount, mode, date, label) {
    if (amount <= 0) return true;
    const id = `ORD_${order.id}_${label === 'Advance' ? 'ADV' : 'DONE'}`;
    const isStaff = !!(currentRoleContext && currentRoleContext.isStaff);
    if (!Array.isArray(cashData)) cashData = [];
    if (cashData.some(x => x && x.id === id)) return true;
    const entry = {
      id, date, time: getCurrentTime12H(), type: 'IN',
      mode: mode === 'ONLINE' ? 'ONLINE' : 'CASH',
      amt: amount,
      desc: `Order ${label}: ${order.custName || ''} • ${order.items || ''}`,
      source: 'ORDER_PAYMENT', orderId: order.id
    };
    if (isStaff) {
      // Staff order payments must use the append-only cash_entries collection; never try to rewrite the owner cash list.
      if (typeof hasPerm !== 'function' || !hasPerm('cash') || !hasPerm('canAdd')) {
        if (typeof showToast === 'function') showToast('Order saved, but Cashbook entry needs Cashbook + Add permission for this staff account.');
        return false;
      }
      if (typeof fbDb === 'undefined' || !fbDb || !activeShopOwnerUid || !currentUser) {
        if (typeof showToast === 'function') showToast('Order saved locally; Cashbook sync is not connected.');
        return false;
      }
      entry.ownerUid = activeShopOwnerUid;
      entry.staffUid = currentUser.uid;
      entry.staffEmail = (currentUser.email || '').toLowerCase();
      entry.staffName = (currentRoleContext.staffName || currentUser.name || 'Staff');
      entry.createdAt = new Date().toISOString();
      try {
        const ref = fbDb.collection('sumaiya_telecom_shops').doc(activeShopOwnerUid).collection('cash_entries').doc(id);
        await fbDb.runTransaction(async tx => {
          const snap = await tx.get(ref);
          if (!snap.exists) tx.set(ref, cleanForCloud(entry));
        });
        if (typeof showToast === 'function') showToast(`${label} added to Cashbook (${entry.mode}).`);
        return true;
      } catch (err) {
        console.error('Order Cashbook entry failed:', err);
        if (typeof showToast === 'function') showToast('Order saved, but Cashbook entry failed (' + ((err && err.code) || 'unknown') + '). Check Cashbook permission / Firestore Rules.');
        return false;
      }
    }
    if (typeof currentActorStamp === 'function') Object.assign(entry, currentActorStamp());
    cashData.unshift(entry);
    safeSave('st_cash_ios_v3', cashData);
    if (typeof renderCashCards === 'function') renderCashCards();
    if (typeof refreshDashboard === 'function') refreshDashboard();
    return true;
  }

  // The owner controls whether the Logout action is enabled for each staff account.
  const oldPermLabels = window.STAFF_PERM_MODULE_LABELS;
  const oldRenderPermGrid = window.renderStaffPermGrid;
  if (typeof oldRenderPermGrid === 'function') {
    window.renderStaffPermGrid = function (current) {
      oldRenderPermGrid(current);
      const grid = byId('permModulesGrid');
      if (grid && !byId('perm_logout')) {
        const label = document.createElement('label');
        label.className = 'perm-chk-item';
        label.innerHTML = '<input type="checkbox" id="perm_logout"> 🚪 Logout';
        label.querySelector('input').checked = !!(current && current.logout);
        grid.appendChild(label);
      }
    };
  }
  const oldReadPermGrid = window.readStaffPermGrid;
  if (typeof oldReadPermGrid === 'function') {
    window.readStaffPermGrid = function (base) {
      const p = oldReadPermGrid(base);
      const logout = byId('perm_logout');
      p.logout = !!(logout && logout.checked);
      return p;
    };
  }
  const oldLogoutUser = window.logoutUser;
  window.logoutUser = async function () {
    if (typeof currentRoleContext !== 'undefined' && currentRoleContext.isStaff &&
        !(currentRoleContext.accessMode === 'FULL' || (currentRoleContext.permissions && currentRoleContext.permissions.logout))) {
      if (typeof showToast === 'function') showToast('Logout permission is disabled. Please contact the owner.');
      return;
    }
    return oldLogoutUser();
  };
})();

window.copyJobDetailsToTcService = function () {
  const pairs = [['jCustName','tcName'],['jPhone','tcPhone'],['jModel','tcModel'],['jFault','tcFault'],['jCost','tcCost'],['jAdv','tcAdv'],['jDate','tcDate'],['jTime','tcTime']];
  pairs.forEach(([from,to]) => { const a=document.getElementById(from), b=document.getElementById(to); if(a&&b) b.value=a.value; });
  if (typeof switchTab === 'function') switchTab('tc');
  if (typeof toggleTcForm === 'function') {
    const body=document.getElementById('tcFormBody');
    if (body && getComputedStyle(body).display === 'none') toggleTcForm();
  }
  const tc=document.getElementById('tcFormBody');
  if(tc) tc.scrollIntoView({behavior:'smooth',block:'start'});
  if(typeof showToast==='function') showToast('Job Sheet details copied to TC / Service. Review and save.');
};
