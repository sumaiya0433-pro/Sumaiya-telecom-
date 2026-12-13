/* ===== v190: (6) PIN lock for cashbook delete/edit and finance delete
               (9) Automatic photo compression before upload ===== */
(function () {
  'use strict';
  if (window.__v190Loaded) return; window.__v190Loaded = true;

  // ---------- 9. Photo compression (sab FileReader image uploads par) ----------
  const MAX_SIDE = 1280, JPEG_Q = 0.8, MIN_BYTES_TO_COMPRESS = 150 * 1024;
  const doneBlobs = new WeakSet();
  const origReadDataURL = FileReader.prototype.readAsDataURL;

  async function compressBlob(blob) {
    try {
      const bmp = await createImageBitmap(blob);
      const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);   // PNG transparency ko black hone se bachao
      ctx.drawImage(bmp, 0, 0, w, h);
      if (bmp.close) bmp.close();
      const out = await new Promise(res => canvas.toBlob(res, 'image/jpeg', JPEG_Q));
      if (out && out.size < blob.size) { doneBlobs.add(out); return out; }
      return blob;                                           // compressed bada ho to original hi rakho
    } catch (e) { return blob; }                             // kuch bhi fail ho to original upload hoga
  }

  FileReader.prototype.readAsDataURL = function (blob) {
    const self = this, args = arguments;
    if (blob && blob.type && blob.type.indexOf('image/') === 0 && !doneBlobs.has(blob) && blob.size > MIN_BYTES_TO_COMPRESS) {
      compressBlob(blob).then(small => origReadDataURL.apply(self, [small]));
      return;
    }
    return origReadDataURL.apply(self, args);
  };

  // ---------- 6. PIN lock ----------
  const PIN_KEY = 'st_pin_hash_v1';
  const WINDOW_MS = 5 * 60 * 1000;   // ek baar sahi PIN dene ke baad 5 minute tak nahi maangega
  let unlockedUntil = 0;

  function pinKey() {
    const uid = (typeof activeShopOwnerUid !== 'undefined' && activeShopOwnerUid) ? activeShopOwnerUid : 'default';
    return PIN_KEY + '_' + uid;
  }
  function storedHash() { try { return localStorage.getItem(pinKey()) || ''; } catch (e) { return ''; } }

  // ---- Cloud sync (owner only): hash owner-only Firestore doc mein rakhte hain, taaki
  // ek hi owner account ke saare owner devices par PIN same rahe. Staff devices par ye doc nahi padh sakte.
  function ownerSecureRef() {
    try {
      const u = (typeof fbAuth !== 'undefined' && fbAuth) ? fbAuth.currentUser : null;
      if (!u || typeof fbDb === 'undefined' || !fbDb) return null;
      return fbDb.collection('sumaiya_telecom_secure').doc(u.uid);
    } catch (e) { return null; }
  }
  async function pushPinToCloud(hash) {
    const ref = ownerSecureRef(); if (!ref) return;
    try { await ref.set({ pinHash: hash || '', updatedAt: Date.now() }); }
    catch (e) { console.warn('PIN cloud sync failed', e); }
  }
  // Legacy (SHA-256) PIN ko successful unlock par PBKDF2 mein badal dete hain
  async function upgradePinIfLegacy(pin) {
    if (!pinRecordIsLegacy(storedHash())) return;
    const rec = await makePinRecord(pin);
    localStorage.setItem(pinKey(), rec);
    await pushPinToCloud(rec);
  }
  // Local PIN na ho to cloud se laata hai. Missing ho to false.
  async function pullPinFromCloud() {
    if (storedHash() || isStaffNow()) return;
    const ref = ownerSecureRef(); if (!ref) return;
    try {
      const snap = await ref.get();
      const h = snap.exists ? (snap.data().pinHash || '') : '';
      if (h) localStorage.setItem(pinKey(), h);
    } catch (e) { console.warn('PIN cloud pull failed', e); }
  }
  function isStaffNow() { return !!(typeof currentRoleContext !== 'undefined' && currentRoleContext && currentRoleContext.isStaff); }
  async function hashPin(pin) {
    const data = new TextEncoder().encode('sumaiya-pin|' + pin);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const toast = (m) => { try { if (typeof showToast === 'function') showToast(m); } catch (e) {} };

  // Ek chhota PIN dialog. resolve(pin | null)
  function askPinDialog(title, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px;';
      ov.innerHTML = `
        <div style="background:#1c1a14;color:#f5f5f5;width:100%;max-width:340px;border-radius:16px;padding:18px;font-family:inherit;">
          <div style="font-weight:700;color:#fbbf24;margin-bottom:10px;">🔐 ${title}</div>
          ${opts.extra ? `<div style="font-size:12px;opacity:.8;margin-bottom:8px;">${opts.extra}</div>` : ''}
          <input id="v190pin" type="password" inputmode="numeric" maxlength="6" placeholder="${opts.placeholder || 'PIN'}"
            style="width:100%;padding:12px;border-radius:10px;border:1px solid #444;background:#111;color:#fff;font-size:20px;letter-spacing:6px;text-align:center;">
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button id="v190no" style="flex:1;padding:10px;border-radius:10px;border:1px solid #444;background:#2a261c;color:#fff;cursor:pointer;">Cancel</button>
            <button id="v190ok" style="flex:1;padding:10px;border-radius:10px;border:none;background:#fbbf24;color:#111;font-weight:700;cursor:pointer;">OK</button>
          </div>
        </div>`;
      document.body.appendChild(ov);
      const inp = ov.querySelector('#v190pin');
      const done = (v) => { ov.remove(); resolve(v); };
      ov.querySelector('#v190no').onclick = () => done(null);
      ov.querySelector('#v190ok').onclick = () => {
        const v = inp.value.trim();
        if (!/^\d{4,6}$/.test(v)) return toast('PIN 4 se 6 digit ka hona chahiye.');
        done(v);
      };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') ov.querySelector('#v190ok').click(); });
      setTimeout(() => inp.focus(), 50);
    });
  }

  // Lock check: agar PIN set hai aur session unlocked nahi hai to PIN maango
  async function requirePin(actionLabel) {
    if (!storedHash()) await pullPinFromCloud();    // dusre owner device se set PIN
    if (!storedHash()) return true;                 // PIN set hi nahi hai
    if (Date.now() < unlockedUntil) return true;
    for (let tries = 0; tries < 3; tries++) {
      const pin = await askPinDialog('PIN daalein', { extra: actionLabel });
      if (pin === null) return false;
      if (await verifyPinRecord(pin, storedHash())) { await upgradePinIfLegacy(pin); unlockedUntil = Date.now() + WINDOW_MS; return true; }
      toast('❌ Galat PIN');
    }
    return false;
  }

  // Protected functions ko wrap karte hain (window par function declarations overwrite hoti hain)
  function guard(name, labelFn, shouldGate) {
    const orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      const self = this, args = arguments;
      if (!storedHash() || (shouldGate && !shouldGate.apply(null, args))) return orig.apply(self, args);
      requirePin(labelFn.apply(null, args)).then(ok => { if (ok) orig.apply(self, args); });
    };
  }
  // askDelete(type, index): sirf cashbook delete par PIN
  guard('askDelete', (type) => 'Cashbook entry delete karne ke liye', (type) => type === 'cash');
  guard('openEditCashbookCalc', () => 'Cashbook entry edit karne ke liye', null);
  guard('deleteFinanceEntry', () => 'Loan delete karne ke liye', null);
  guard('deleteInvestmentEntry', () => 'Investment delete karne ke liye', null);
  guard('deleteFinanceExpense', () => 'Expense delete karne ke liye', null);

  // PIN set / change / remove (sirf owner device par)
  async function managePin() {
    if (isStaffNow()) return toast('Sirf owner PIN set ya badal sakte hain.');
    await pullPinFromCloud();                       // doosre device ka PIN pehle se ho to usi ko badlein
    if (storedHash()) {
      const cur = await askPinDialog('Purana PIN daalein', { placeholder: 'Purana PIN' });
      if (cur === null) return;
      if (!(await verifyPinRecord(cur, storedHash()))) return toast('❌ Galat PIN');
      const act = await askPinDialog('Naya PIN daalein (khali chhodne ke liye Cancel, phir "Remove")', { placeholder: 'Naya PIN' });
      if (act === null) {
        if (confirm('PIN hata dein? (Cashbook aur finance delete/edit phir khule honge)')) { localStorage.removeItem(pinKey()); await pushPinToCloud(''); toast('PIN hata diya gaya.'); }
        return;
      }
      const newHash = await makePinRecord(act);
      localStorage.setItem(pinKey(), newHash); await pushPinToCloud(newHash); unlockedUntil = 0; toast('PIN badal diya gaya.');
      return;
    }
    const a = await askPinDialog('Naya PIN banayein (4-6 digit)', { placeholder: 'PIN' });
    if (a === null) return;
    const b = await askPinDialog('Dobara same PIN daalein', { placeholder: 'PIN' });
    if (b === null) return;
    if (a !== b) return toast('PIN match nahi hua.');
    const setHash = await makePinRecord(a);
    localStorage.setItem(pinKey(), setHash);
    await pushPinToCloud(setHash);
    unlockedUntil = 0;
    toast('🔐 PIN set ho gaya.');
  }

  function addPinButton() {
    if (document.getElementById('v190PinBtn')) return;
    const b = document.createElement('button');
    b.id = 'v190PinBtn';
    b.textContent = '🔐';
    b.title = 'PIN lock';
    b.style.cssText = 'position:fixed;right:14px;bottom:142px;z-index:9000;width:48px;height:48px;border-radius:24px;border:1px solid rgba(251,191,36,.5);background:#1c1a14;color:#fbbf24;font-size:20px;box-shadow:0 4px 14px rgba(0,0,0,.4);cursor:pointer;';
    b.onclick = managePin;
    document.body.appendChild(b);
  }
  function start() { try { addPinButton(); } catch (e) { console.error('PIN button failed', e); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
