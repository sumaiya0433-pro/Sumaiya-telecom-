/* SUMAIYA TELECOM v79 additions (v100: duplicate Order cashbook entry removed; handled cleanly by syncCustomerOrderToCashbook in app.js) */
(function () {
  // The owner controls whether the Logout action is enabled for each staff account.
  const oldRenderPermGrid = window.renderStaffPermGrid;
  if (typeof oldRenderPermGrid === 'function') {
    window.renderStaffPermGrid = function (current) {
      oldRenderPermGrid(current);
      const grid = document.getElementById('permModulesGrid');
      if (grid && !document.getElementById('perm_logout')) {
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
      const logout = document.getElementById('perm_logout');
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
