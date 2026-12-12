// Lapisan data — Firebase (Auth + Firestore) atau Mode Demo (localStorage)
// AutoSepakat Workshop · Copyright © SRISP 2026
import * as CFG from './firebase-config.js';
const { firebaseConfig } = CFG;

const FB_VERSION = '10.12.2';
export const isDemo = !firebaseConfig?.apiKey || /GANTI/i.test(firebaseConfig.apiKey);

const now = () => new Date().toISOString();
const clean = (o) => JSON.parse(JSON.stringify(o)); // buang nilai undefined

/* =========================================================
   FIREBASE
   ========================================================= */
async function createFirebase() {
  const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
  const [{ initializeApp, deleteApp }, fs, au] = await Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-firestore.js'),
    import(base + 'firebase-auth.js'),
  ]);
  const app = initializeApp(firebaseConfig);
  // App Check (reCAPTCHA v3) — aktif jika RECAPTCHA_SITE_KEY diisi di firebase-config.js
  if (CFG.RECAPTCHA_SITE_KEY) {
    try {
      const ac = await import(base + 'firebase-app-check.js');
      ac.initializeAppCheck(app, { provider: new ac.ReCaptchaV3Provider(CFG.RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
    } catch (e) { console.warn('App Check gagal dimuat', e); }
  }
  let fdb;
  try {
    // Cache offline (PWA): data tetap terbaca saat sinyal hilang
    fdb = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  } catch { fdb = fs.getFirestore(app); }
  const auth = au.getAuth(app);
  const ref = (c, id) => fs.doc(fdb, c, id);
  const build = (c, filters = [], opts = {}) => {
    const parts = filters.map(([f, op, v]) => fs.where(f, op, v));
    if (opts.orderBy) parts.push(fs.orderBy(opts.orderBy, opts.desc ? 'desc' : 'asc'));
    if (opts.limit) parts.push(fs.limit(opts.limit));
    return fs.query(fs.collection(fdb, c), ...parts);
  };

  return {
    async list(c) {
      const snap = await fs.getDocs(fs.collection(fdb, c));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async get(c, id) {
      const d = await fs.getDoc(ref(c, id));
      return d.exists() ? { id: d.id, ...d.data() } : null;
    },
    async add(c, data) {
      const r = await fs.addDoc(fs.collection(fdb, c), { ...clean(data), createdAt: now(), updatedAt: now() });
      return r.id;
    },
    async set(c, id, data) {
      await fs.setDoc(ref(c, id), { ...clean(data), updatedAt: now() }, { merge: true });
    },
    async update(c, id, data) {
      await fs.updateDoc(ref(c, id), { ...clean(data), updatedAt: now() });
    },
    async remove(c, id) {
      await fs.deleteDoc(ref(c, id));
    },
    async adjustStock(partId, delta) {
      await fs.updateDoc(ref('parts', partId), { stok: fs.increment(delta), updatedAt: now() });
    },
    async query(c, field, value) {
      const snap = await fs.getDocs(fs.query(fs.collection(fdb, c), fs.where(field, '==', value)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    // filters: [[field, op, value], ...]  opts: { orderBy, desc, limit }
    async find(c, filters = [], opts = {}) {
      const snap = await fs.getDocs(build(c, filters, opts));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    watchQ(c, filters, cb, onErr, opts = {}) {
      return fs.onSnapshot(build(c, filters, opts), (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => onErr?.(e));
    },
    // Hitung jumlah dokumen (1 pembacaan per 1.000 dokumen) — hemat kuota
    async count(c, filters = []) {
      const snap = await fs.getCountFromServer(build(c, filters));
      return snap.data().count;
    },
    // Token notifikasi push (Firebase Cloud Messaging)
    async pushToken(vapidKey, swReg) {
      const m = await import(base + 'firebase-messaging.js');
      if (!(await m.isSupported())) throw new Error('Browser ini belum mendukung notifikasi push.');
      return m.getToken(m.getMessaging(app), { vapidKey, serviceWorkerRegistration: swReg });
    },
    // Realtime: memanggil cb setiap ada perubahan data
    watch(c, field, value, cb, onErr) {
      const q = field ? fs.query(fs.collection(fdb, c), fs.where(field, '==', value)) : fs.collection(fdb, c);
      return fs.onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => onErr?.(e));
    },
    async unset(c, id, fields) {
      await fs.updateDoc(ref(c, id), Object.fromEntries(fields.map((f) => [f, fs.deleteField()])));
    },
    onAuth(cb) {
      au.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null));
    },
    async login(email, password) {
      await au.signInWithEmailAndPassword(auth, email, password);
    },
    async logout() {
      await au.signOut(auth);
    },
    // Konfirmasi ulang kata sandi akun yang sedang login (dipakai sebelum menghapus data)
    async verifyPassword(pw) {
      const u = auth.currentUser;
      if (!u?.email) throw new Error('Sesi berakhir. Silakan login ulang.');
      await au.reauthenticateWithCredential(u, au.EmailAuthProvider.credential(u.email, pw));
    },
    async resetPassword(email) {
      await au.sendPasswordResetEmail(auth, email);
    },
    // Membuat akun staf baru tanpa membuat admin ter-logout (pakai app sekunder)
    async createUser(email, password) {
      const sec = initializeApp(firebaseConfig, 'sec-' + Date.now());
      try {
        const sa = au.getAuth(sec);
        const cred = await au.createUserWithEmailAndPassword(sa, email, password);
        const uid = cred.user.uid;
        await au.signOut(sa);
        return uid;
      } finally { await deleteApp(sec).catch(() => {}); }
    },
  };
}

/* =========================================================
   MODE DEMO (localStorage)
   ========================================================= */
const KEY = 'autosepakat_demo_v4';
const AUTH_KEY = 'autosepakat_demo_user';
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function createLocal() {
  let data = null;
  let memUser = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!data) data = seedData();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  const reload = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) data = d; } catch {} };
  persist();
  const col = (c) => (data[c] ||= {});
  const test = (v, [f, op, x]) => {
    const a = v[f];
    switch (op) {
      case '==': return a === x;
      case '!=': return a !== x && a !== undefined;
      case 'in': return x.includes(a);
      case '>=': return a !== undefined && a !== '' && a >= x;
      case '<=': return a !== undefined && a !== '' && a <= x;
      case '>': return a !== undefined && a !== '' && a > x;
      case '<': return a !== undefined && a !== '' && a < x;
      default: return true;
    }
  };
  const run = (c, filters = [], opts = {}) => {
    let rows = Object.entries(col(c)).filter(([, v]) => filters.every((fl) => test(v, fl))).map(([id, v]) => ({ id, ...clean(v) }));
    if (opts.orderBy) { rows.sort((a, b) => String(a[opts.orderBy] ?? '').localeCompare(String(b[opts.orderBy] ?? ''))); if (opts.desc) rows.reverse(); }
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return rows;
  };
  const getUser = () => { try { return JSON.parse(sessionStorage.getItem(AUTH_KEY)) || memUser; } catch { return memUser; } };
  let authCb = null;

  return {
    async list(c) { reload(); return Object.entries(col(c)).map(([id, v]) => ({ id, ...clean(v) })); },
    async get(c, id) { reload(); const v = col(c)[id]; return v ? { id, ...clean(v) } : null; },
    async add(c, d) { reload(); const id = rid(); col(c)[id] = { ...clean(d), createdAt: now(), updatedAt: now() }; persist(); return id; },
    async set(c, id, d) { reload(); col(c)[id] = { ...(col(c)[id] || {}), ...clean(d), updatedAt: now() }; persist(); },
    async update(c, id, d) {
      reload();
      if (!col(c)[id]) throw new Error('Data tidak ditemukan');
      Object.assign(col(c)[id], clean(d), { updatedAt: now() });
      persist();
    },
    async remove(c, id) { reload(); delete col(c)[id]; persist(); },
    async query(c, field, value) { reload(); return Object.entries(col(c)).filter(([, v]) => v[field] === value).map(([id, v]) => ({ id, ...clean(v) })); },
    async find(c, filters = [], opts = {}) { reload(); return run(c, filters, opts); },
    async count(c, filters = []) { reload(); return run(c, filters).length; },
    watchQ(c, filters, cb, onErr, opts = {}) {
      let last = '';
      const tick = () => { reload(); const rows = run(c, filters, opts); const sig = JSON.stringify(rows); if (sig !== last) { last = sig; cb(rows); } };
      tick();
      const h = setInterval(tick, 2000);
      return () => clearInterval(h);
    },
    async pushToken() { throw new Error('Notifikasi push tidak tersedia dalam mode demo.'); },
    watch(c, field, value, cb) {
      let last = '';
      const tick = () => {
        reload();
        const rows = Object.entries(col(c)).filter(([, v]) => !field || v[field] === value).map(([id, v]) => ({ id, ...clean(v) }));
        const sig = JSON.stringify(rows);
        if (sig !== last) { last = sig; cb(rows); }
      };
      tick();
      const h = setInterval(tick, 2000);
      return () => clearInterval(h);
    },
    async unset(c, id, fields) { reload(); const v = col(c)[id]; if (v) { fields.forEach((f) => delete v[f]); persist(); } },
    async adjustStock(id, delta) { reload(); const p = col('parts')[id]; if (p) { p.stok = (Number(p.stok) || 0) + delta; persist(); } },
    onAuth(cb) { authCb = cb; setTimeout(() => cb(getUser()), 250); },
    async login(email) {
      const e = (email || 'demo@autosepakat.id').toLowerCase();
      const uid = e.includes('mekanik') ? 'demo-mek' : e.includes('kasir') ? 'demo-kasir' : 'demo-admin';
      memUser = { uid, email: e };
      try { sessionStorage.setItem(AUTH_KEY, JSON.stringify(memUser)); } catch {}
      authCb?.(memUser);
    },
    async verifyPassword(pw) { if (!String(pw || '').trim()) throw new Error('auth/wrong-password'); },
    async logout() { memUser = null; try { sessionStorage.removeItem(AUTH_KEY); } catch {} authCb?.(null); },
    async resetPassword() {},
    async resetDemo() { data = seedData(); persist(); },
    async createUser() { return rid(); },
  };
}

function seedData() {
  const at = (daysAgo, h = 9, m = 0) => { const t = new Date(); t.setDate(t.getDate() - daysAgo); t.setHours(h, m, 0, 0); return t.toISOString(); };
  const D = { payroll: {}, partCosts: {}, expenses: {}, customers: {}, vehicles: {}, parts: {}, services: {}, mechanics: {}, orders: {}, bookings: {}, settings: {}, staff: {} };
  const put = (c, id, v, created = at(40)) => { D[c][id] = { ...v, createdAt: created, updatedAt: created }; };

  put('settings', 'bengkel', {
    nama: 'AutoSepakat Workshop', alamat: 'Jl. Raya Contoh No. 12, Jakarta', hp: '081234567890',
    jamBuka: 'Senin–Sabtu, 08.00–17.00', catatanNota: 'Garansi jasa servis 7 hari. Simpan nota ini sebagai bukti garansi.',
  });
  put('staff', 'demo-admin', { nama: 'Admin Demo', email: 'demo@autosepakat.id', role: 'admin' });
  put('staff', 'demo-kasir', { nama: 'Kasir Demo', email: 'kasir@autosepakat.id', role: 'staf' });
  put('payroll', 'demo-kasir', { gajiPokok: 2500000, nama: 'Kasir Demo', peran: 'Kasir' });
  put('staff', 'demo-mek', { nama: 'Andi Saputra', email: 'mekanik@autosepakat.id', role: 'mekanik', mechanicId: 'm1' });

  [['m1', 'Andi Saputra', 'Mesin & Injeksi', '081300000001', 35, 0], ['m2', 'Budi Santoso', 'Kelistrikan', '081300000002', 30, 5], ['m3', 'Rizal Fahmi', 'Servis Ringan & CVT', '081300000003', 30, 0]]
    .forEach(([id, nama, spesialis, hp, komisiJasa, komisiPart]) => put('mechanics', id, { nama, spesialis, hp, aktif: true, komisiJasa, komisiPart, gajiPokok: 1500000, ...(id === 'm1' ? { loginUid: 'demo-mek', loginEmail: 'mekanik@autosepakat.id' } : {}) }));

  const svc = [
    ['s1', 'Servis Ringan (Berkala)', 'Servis Berkala', 45000, 45], ['s2', 'Servis Besar / Overhaul Ringan', 'Mesin', 150000, 180],
    ['s3', 'Ganti Oli Mesin', 'Servis Berkala', 10000, 10], ['s4', 'Tune Up Injeksi + Scan ECU', 'Mesin', 75000, 60],
    ['s5', 'Servis CVT', 'CVT', 60000, 60], ['s6', 'Ganti Kampas Rem', 'Rem', 15000, 20],
    ['s7', 'Tambal Ban Tubeless', 'Ban', 20000, 15], ['s8', 'Cuci Karburator', 'Mesin', 50000, 45],
    ['s9', 'Setel Klep', 'Mesin', 40000, 40], ['s10', 'Pemeriksaan Kelistrikan', 'Kelistrikan', 35000, 30],
  ];
  svc.forEach(([id, nama, kategori, harga, estimasiMenit]) => put('services', id, { nama, kategori, harga, estimasiMenit }));

  const prt = [
    ['p1', 'OLI-MPX2', 'Oli AHM MPX2 0,8 L', 'Oli', 'btl', 42000, 52000, 24, 10],
    ['p2', 'OLI-YML-MT', 'Yamalube Matic 0,8 L', 'Oli', 'btl', 40000, 50000, 18, 10],
    ['p3', 'BUSI-C7HSA', 'Busi NGK C7HSA', 'Busi', 'pcs', 15000, 22000, 30, 10],
    ['p4', 'KMP-DPN-BV', 'Kampas Rem Depan Beat/Vario', 'Rem', 'set', 28000, 45000, 4, 5],
    ['p5', 'VBELT-V125', 'V-Belt Vario 125', 'CVT', 'pcs', 95000, 135000, 3, 2],
    ['p6', 'OLI-GARDAN', 'Oli Gardan 120 ml', 'Oli', 'btl', 9000, 15000, 2, 6],
    ['p7', 'FLT-UDR-BEAT', 'Filter Udara Beat FI', 'Filter', 'pcs', 38000, 55000, 7, 3],
    ['p8', 'BAN-IRC-8090', 'Ban IRC 80/90-14 Tubeless', 'Ban', 'pcs', 165000, 215000, 5, 2],
    ['p9', 'ROLLER-V125', 'Roller Set Vario 125', 'CVT', 'set', 45000, 70000, 6, 2],
    ['p10', 'AKI-GTZ5S', 'Aki GS GTZ5S', 'Kelistrikan', 'pcs', 190000, 245000, 1, 2],
    ['p11', 'KMP-BLK-BV', 'Kampas Rem Belakang Beat/Vario', 'Rem', 'set', 25000, 40000, 10, 4],
  ];
  prt.forEach(([id, kode, nama, kategori, satuan, hargaBeli, hargaJual, stok, stokMin]) =>
    { put('parts', id, { kode, nama, kategori, satuan, hargaJual, stok, stokMin }); put('partCosts', id, { hargaBeli }); });

  [['c1', 'Rudi Hartono', '081211112222', 'Jl. Melati 4'], ['c2', 'Siti Aminah', '085733334444', 'Perum Griya Asri B2'],
   ['c3', 'Dimas Pratama', '081955556666', ''], ['c4', 'Wahyu Setiawan', '087812340000', 'Gg. Kenari 9']]
    .forEach(([id, nama, hp, alamat]) => put('customers', id, { nama, hp, alamat }));

  [['v1', 'c1', 'B 3421 KZT', 'Honda', 'Vario 125', 2021, 'Hitam'], ['v2', 'c2', 'B 6672 PQR', 'Yamaha', 'NMAX 155', 2022, 'Putih'],
   ['v3', 'c3', 'B 4512 UYT', 'Honda', 'Beat FI', 2019, 'Merah'], ['v4', 'c4', 'F 2231 AB', 'Honda', 'Supra X 125', 2016, 'Biru'],
   ['v5', 'c1', 'B 5567 TTR', 'Yamaha', 'Mio M3', 2018, 'Abu-abu']]
    .forEach(([id, customerId, nopol, merk, tipe, tahun, warna]) => put('vehicles', id, { customerId, nopol, merk, tipe, tahun, warna }));

  const S = Object.fromEntries(svc.map((s) => [s[0], s]));
  const P = Object.fromEntries(prt.map((p) => [p[0], p]));
  const C = D.customers, V = D.vehicles, M = D.mechanics;
  const yymmdd = (iso) => { const d = new Date(iso); return String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
  const mk = (id, cid, vid, mid, status, created, items, extra = {}) => {
    const it = items.map(([ref, qty = 1]) => ref.startsWith('s')
      ? { type: 'jasa', refId: ref, nama: S[ref][1], qty, harga: S[ref][3] }
      : { type: 'part', refId: ref, kode: P[ref][1], nama: P[ref][2], qty, harga: P[ref][6], modal: P[ref][5] });
    const total = it.reduce((s, x) => s + x.qty * x.harga, 0) - (extra.diskon || 0);
    const v = V[vid];
    const o = {
      no: `WO${yymmdd(created)}-${id.toUpperCase()}`, status, customerId: cid, customerNama: C[cid].nama, hp: C[cid].hp,
      vehicleId: vid, nopol: v.nopol, kendaraan: `${v.merk} ${v.tipe}`, km: extra.km || 12000, keluhan: extra.keluhan || 'Servis rutin',
      mechanicId: mid, mechanicNama: M[mid]?.nama || '', items: it, diskon: extra.diskon || 0, total, stokDipotong: ['selesai', 'lunas'].includes(status),
    };
    if (status === 'lunas') {
      const paid = new Date(new Date(created).getTime() + 90 * 60000).toISOString();
      Object.assign(o, { paidAt: paid, metodeBayar: extra.metode || 'Tunai', dibayar: Math.ceil(total / 10000) * 10000, kasir: 'Admin Demo' });
      o.kembali = o.dibayar - total;
    }
    o.aktif = ['antri', 'dikerjakan', 'selesai'].includes(status);
    o.bulanMasuk = created.slice(0, 7);
    o.bulanBayar = status === 'lunas' ? o.paidAt.slice(0, 7) : '';
    put('orders', id, o, created);
  };
  mk('a01', 'c4', 'v4', 'm1', 'lunas', at(13, 9), [['s9'], ['s3'], ['p1']], { km: 48210, keluhan: 'Mesin berisik, ganti oli' });
  mk('a02', 'c2', 'v2', 'm3', 'lunas', at(11, 10), [['s5'], ['p9'], ['p2']], { km: 15300, metode: 'QRIS', keluhan: 'Tarikan berat, CVT bunyi' });
  mk('a03', 'c3', 'v3', 'm3', 'lunas', at(9, 13), [['s1'], ['p1'], ['p3']], { km: 30120 });
  mk('a04', 'c1', 'v5', 'm2', 'lunas', at(7, 11), [['s10'], ['p10']], { km: 41000, keluhan: 'Starter tidak bisa, aki tekor', metode: 'Transfer' });
  mk('a05', 'c1', 'v1', 'm1', 'lunas', at(5, 9), [['s4'], ['p1'], ['p7']], { km: 21800, diskon: 5000, keluhan: 'Tune up + ganti filter' });
  mk('a06', 'c2', 'v2', 'm3', 'lunas', at(3, 15), [['s7']], { km: 16020, keluhan: 'Ban belakang bocor' });
  mk('a07', 'c4', 'v4', 'm2', 'lunas', at(2, 10), [['s6'], ['p11']], { km: 48900, keluhan: 'Rem belakang blong' });
  mk('a08', 'c3', 'v3', 'm1', 'lunas', at(1, 14), [['s8'], ['s3'], ['p1']], { km: 30800, keluhan: 'Brebet saat digas', metode: 'QRIS' });
  mk('a09', 'c2', 'v2', 'm1', 'lunas', at(0, 8, 30), [['s1'], ['p2'], ['p6']], { km: 16500 });
  mk('a10', 'c3', 'v3', 'm3', 'selesai', at(0, 9, 15), [['s6'], ['p4']], { km: 31020, keluhan: 'Rem depan bunyi' });
  mk('a11', 'c1', 'v1', 'm1', 'dikerjakan', at(0, 10, 5), [['s5'], ['p5']], { km: 22400, keluhan: 'Getar di putaran bawah, cek CVT & v-belt' });
  mk('a12', 'c4', 'v4', '', 'antri', at(0, 11, 20), [], { km: 49100, keluhan: 'Lampu depan mati, klakson lemah' });

  const dk = (n) => at(n).slice(0, 10);
  [['e1', 2, 'Listrik & Air', 350000, 'Token listrik'], ['e2', 6, 'Konsumsi', 85000, 'Kopi & air mineral'], ['e3', 8, 'Pembelian Sparepart', 840000, 'Oli MPX2 20 btl'], ['e4', 1, 'Internet & Pulsa', 150000, 'Wifi bulanan']]
    .forEach(([id, ago, kategori, jumlah, keterangan]) => put('expenses', id, { tanggal: dk(ago), kategori, jumlah, metode: 'Tunai', keterangan, oleh: 'Admin Demo' }));
  put('expenses', 'e5', { tanggal: dk(3), kategori: 'Komisi Mekanik', jumlah: 40000, metode: 'Transfer', keterangan: 'Kasbon komisi Andi', mechanicId: 'm1', mechanicNama: 'Andi Saputra', periodeFrom: dk(0).slice(0, 8) + '01', periodeTo: dk(0), oleh: 'Admin Demo' });
  const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
  const tKey = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;
  put('bookings', 'b1', { nama: 'Agus Salim', hp: '081377778888', nopol: 'B 7788 KJL', kendaraan: 'Honda PCX 160', tanggal: tKey, jam: '09:00', keluhan: 'Servis rutin 8.000 km + ganti oli', status: 'baru' }, at(0, 7, 40));
  put('bookings', 'b2', { nama: 'Lina Marlina', hp: '082199990000', nopol: 'B 3310 SDA', kendaraan: 'Yamaha Aerox', tanggal: tKey, jam: '13:30', keluhan: 'Lampu indikator injeksi menyala', status: 'dikonfirmasi' }, at(1, 19));
  return D;
}

/* =========================================================
   EKSPOR
   ========================================================= */
export const db = {
  demo: isDemo,
  async init() {
    if (this._ready) return;
    Object.assign(this, isDemo ? createLocal() : await createFirebase());
    this._ready = true;
  },
};
