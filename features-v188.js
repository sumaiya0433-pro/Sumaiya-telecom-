/* ===== v188: Error logging to Firestore (app_errors) — owner dashboard se bina phone chhue dekh sakte hain ===== */
(function () {
  'use strict';
  const MAX_PER_SESSION = 25;      // ek session mein itne hi error bhejenge (quota bachane ke liye)
  let sentCount = 0;
  const seen = new Set();          // same error baar-baar na bheje

  function short(v, n) { return String(v == null ? '' : v).slice(0, n); }

  function logError(kind, message, stack) {
    try {
      if (sentCount >= MAX_PER_SESSION) return;
      if (typeof fbDb === 'undefined' || !fbDb || typeof currentUser === 'undefined' || !currentUser) return;
      const msg = short(message, 400);
      const key = kind + '|' + msg;
      if (seen.has(key)) return;
      seen.add(key);
      sentCount++;
      const role = (typeof currentRoleContext !== 'undefined' && currentRoleContext && currentRoleContext.isStaff) ? 'staff' : 'owner';
      const ownerUid = (typeof activeShopOwnerUid !== 'undefined' && activeShopOwnerUid) ? activeShopOwnerUid : (currentUser.uid || '');
      const ts = (window.firebase && firebase.firestore && firebase.firestore.FieldValue)
        ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString();
      fbDb.collection('app_errors').add({
        kind,
        message: msg,
        stack: short(stack, 1200),
        ownerUid,
        uid: currentUser.uid || '',
        email: currentUser.email || '',
        role,
        tab: (typeof activeTabId !== 'undefined') ? String(activeTabId) : '',
        page: short(location.pathname + location.hash, 200),
        ua: short(navigator.userAgent, 200),
        appVersion: 'v188',
        createdAt: ts
      }).catch(() => {});   // rules block ho to app kabhi crash nahi hona chahiye
    } catch (e) { /* logger khud crash na kare */ }
  }

  window.addEventListener('error', e => {
    logError('error', e.message || 'Unknown error', e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', e => {
    const r = e.reason;
    logError('promise', (r && r.message) || String(r), r && r.stack);
  });
  window.__logAppError = logError;   // dusre features se manually log karne ke liye
})();
