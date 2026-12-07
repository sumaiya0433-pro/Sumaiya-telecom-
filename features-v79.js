/* SUMAIYA TELECOM v79 additions (v100: duplicate Order cashbook entry removed; handled cleanly by syncCustomerOrderToCashbook in app.js) */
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
          const scale = Math.min(1, 540 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.62));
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
      if (typeof pendingOrderPhoto !== 'undefined') pendingOrderPhoto = orderPhotoDraft;
      if (typeof noteFormPhoto !== 'undefined') noteFormPhoto = orderPhotoDraft;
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
    if (typeof pendingOrderPhoto !== 'undefined') pendingOrderPhoto = '';
    if (typeof noteFormPhoto !== 'undefined') noteFormPhoto = '';
    if (byId('orderPhotoPreviewWrap')) byId('orderPhotoPreviewWrap').style.display = 'none';
    if (byId('orderPhotoPreview')) byId('orderPhotoPreview').removeAttribute('src');
  };

  // The owner controls whether the Logout action is enabled for each staff account.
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
  if(typeof showToast==='function') showToast('Job Sheet details copied to Tc Service. Review and save.');
};
