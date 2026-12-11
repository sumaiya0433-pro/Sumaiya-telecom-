/* ===== v210: Job photos cloud par alag documents mein (sumaiya_telecom_shops/{uid}/photos/{id}) =====
 * Jobs module doc (1 MB limit) mein photo ki jagah sirf "photoref:<id>" jaata hai.
 * Local data hamesha poora (data: URL) rehta hai. Read par refs resolve hote hain, write par offload.
 * Koi photo resolve na ho to sync fail hota hai (retry), taaki photo kabhi khali na ho. */

const PHOTO_REF_PREFIX = 'photoref:';
const PHOTO_MIN_LEN = 2000;          // is se chhoti strings (small icons) inline hi rahengi
const photoMem = new Map();          // id -> data URL (session cache)

function photoIdOf(str) {
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0; h2 ^= h2 >>> 15;
  }
  return 'p' + str.length.toString(36) + '_' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function photoKnownSet() {
  try { return new Set(JSON.parse(localStorage.getItem(userKey('st_photo_known_v1')) || '[]')); } catch (e) { return new Set(); }
}
function photoKnownSave(set) {
  try { localStorage.setItem(userKey('st_photo_known_v1'), JSON.stringify(Array.from(set).slice(-8000))); } catch (e) {}
}

// Items ke andar (kisi bhi depth par) bade photo strings ko walk karke callback se badal do
function photoWalk(v, fn) {
  if (typeof v === 'string') return (v.startsWith('data:image/') && v.length >= PHOTO_MIN_LEN) ? fn(v) : v;
  if (Array.isArray(v)) return v.map(x => photoWalk(x, fn));
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = photoWalk(v[k], fn); }); return o; }
  return v;
}

// Write ke waqt: sirf wahi photo ref banao jo cloud par upload ho chuki hain; baaki inline rakho (koi broken ref nahi)
function photoOffloadSync(items, known) {
  return photoWalk(items, s => {
    const id = photoIdOf(s);
    if (known && known.has(id)) { photoMem.set(id, s); return PHOTO_REF_PREFIX + id; }
    return s;
  });
}

// Read ke waqt: refs ko data se badlo. Na mile to error (sync fail, photo kabhi khali nahi hoti).
function photoResolveSync(items) {
  const walk = v => {
    if (typeof v === 'string') {
      if (!v.startsWith(PHOTO_REF_PREFIX)) return v;
      const id = v.slice(PHOTO_REF_PREFIX.length);
      if (!photoMem.has(id)) { const e = new Error('photo not loaded: ' + id); e.code = 'photo-unresolved'; throw e; }
      return photoMem.get(id);
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = walk(v[k]); }); return o; }
    return v;
  };
  return walk(items);
}

// Sync se pehle: (1) local photos jo cloud par nahi hain upload karo, (2) cloud refs fetch karke cache karo
async function photoPreSync(shopRef, localJobs, canWrite) {
  const photos = shopRef.collection('photos');
  const known = photoKnownSet();
  const owner = shopRef.id;
  if (canWrite) {
    const local = new Map();
    photoWalk(localJobs || [], s => { local.set(photoIdOf(s), s); return s; });
    const todo = Array.from(local.entries()).filter(([id]) => !known.has(id));
    for (const [id, data] of todo) {
      const ref = photos.doc(id);
      const snap = await ref.get();
      if (!snap.exists) await ref.set({ data, ownerUid: owner, updatedAt: new Date().toISOString() });
      known.add(id);
      photoMem.set(id, data);
    }
  }
  // Cloud par jo refs hain unhe cache mein lao
  const jobsSnap = await shopRef.collection('data').doc('jobs').get();
  const cloudItems = (jobsSnap.exists && Array.isArray((jobsSnap.data() || {}).items)) ? jobsSnap.data().items : [];
  const need = new Set();
  const collectRefs = v => {
    if (typeof v === 'string') { if (v.startsWith(PHOTO_REF_PREFIX)) need.add(v.slice(PHOTO_REF_PREFIX.length)); return; }
    if (Array.isArray(v)) return v.forEach(collectRefs);
    if (v && typeof v === 'object') Object.keys(v).forEach(k => collectRefs(v[k]));
  };
  collectRefs(cloudItems);
  for (const id of need) {
    if (photoMem.has(id)) continue;
    const snap = await photos.doc(id).get();
    if (snap.exists && snap.data() && typeof snap.data().data === 'string') { photoMem.set(id, snap.data().data); known.add(id); }
  }
  photoKnownSave(known);
}
