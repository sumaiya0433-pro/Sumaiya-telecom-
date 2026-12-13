/* v218: PIN hashing with salted PBKDF2-SHA256.
   Old records (plain SHA-256 hex) still verify and are upgraded on the next successful unlock. */
const PIN_PBKDF2_ITER = 210000;
function pinHexOf(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function pinBytesOf(hex) { const out = new Uint8Array(hex.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16); return out; }
async function pinDerive(pin, saltBytes, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: iter, hash: 'SHA-256' }, key, 256);
  return pinHexOf(bits);
}
// Format: pbkdf2$<iterations>$<saltHex>$<hashHex>   (about 110 chars)
async function makePinRecord(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const h = await pinDerive(pin, salt, PIN_PBKDF2_ITER);
  return 'pbkdf2$' + PIN_PBKDF2_ITER + '$' + pinHexOf(salt) + '$' + h;
}
async function hashPinLegacy(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sumaiya-pin|' + pin));
  return pinHexOf(buf);
}
function pinRecordIsLegacy(rec) { return !!rec && !String(rec).startsWith('pbkdf2$'); }
async function verifyPinRecord(pin, rec) {
  if (!rec) return false;
  if (pinRecordIsLegacy(rec)) return (await hashPinLegacy(pin)) === rec;
  const parts = String(rec).split('$');
  if (parts.length !== 4) return false;
  const iter = parseInt(parts[1], 10);
  if (!(iter > 0)) return false;
  return (await pinDerive(pin, pinBytesOf(parts[2]), iter)) === parts[3];
}
