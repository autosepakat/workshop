// AutoSepakat Workshop — Aplikasi Manajemen Bengkel Sepeda Motor
// Copyright © SRISP 2026
import { db } from './db.js';
// Namespace import: tetap jalan walau firebase-config.js versi lama belum punya baris baru
import * as CFG from './firebase-config.js';
const SUPERADMIN_EMAIL = CFG.SUPERADMIN_EMAIL || '';
const VAPID_KEY = CFG.VAPID_KEY || '';
import { setupPWA, canInstall } from './pwa.js';
import { setupTheme } from './theme.js';
import { loadLibs, buildReceipt, receiptPDF, receiptUrl, receiptFileName, genToken, terbilang } from './receipt.js';
import { VERSION, CHANGELOG } from './version.js';
import { buildXlsx } from './xlsx.js';
import { mechanicReportPDF, salarySlipPDF } from './pdfreport.js';
import { GUIDE } from './guide.js';
import {
  esc, rp, num, sum, pad, dayKey, today, addDays, fmtDate, fmtDT, fmtLong, toLocalInput, timeAgo,
  normPlate, fmtPlate, plateCanon, normHp, cleanMsg, waLink, toCSV, download, icon,
} from './util.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = $('#view');
const nowISO = () => new Date().toISOString();

const S = { user: null, staff: null, settings: {}, prefill: null, orderTab: 'aktif' };
// Peran: superadmin (ditampilkan "Management"), admin, staf (Kasir), mekanik
const isSuper = () => S.staff?.role === 'superadmin';
const isAdmin = () => ['admin', 'superadmin'].includes(S.staff?.role);
const isKasir = () => S.staff?.role === 'staf';
const isMekanik = () => S.staff?.role === 'mekanik';
const roleLabel = (r) => ({ superadmin: 'Management', admin: 'Admin', staf: 'Kasir', mekanik: 'Mekanik' }[r] || 'Kasir');
const showName = (n) => (/^super ?admin$/i.test(String(n || '').trim()) ? 'Management' : n);
const SUPER = (SUPERADMIN_EMAIL || '').toLowerCase();
const DEFAULT_SETTINGS = {
  nama: 'AutoSepakat Workshop', alamat: '', hp: '', jamBuka: 'Senin–Sabtu, 08.00–17.00',
  catatanNota: 'Terima kasih atas kepercayaan Anda.',
};

const STATUS = {
  draft: { label: 'Draft', cls: 's-antri', color: '#6b7280' },
  antri: { label: 'Antri', cls: 's-antri', color: '#1d4ed8' },
  dikerjakan: { label: 'Dikerjakan', cls: 's-kerja', color: '#d97706' },
  selesai: { label: 'Selesai', cls: 's-selesai', color: '#15803d' },
  lunas: { label: 'Lunas', cls: 's-lunas', color: '#151515' },
  batal: { label: 'Batal', cls: 's-batal', color: '#b91c1c' },
};
const BOOK_STATUS = {
  baru: { label: 'Baru', cls: 's-kerja' },
  dikonfirmasi: { label: 'Dikonfirmasi', cls: 's-antri' },
  diproses: { label: 'Diproses', cls: 's-selesai' },
  ditolak: { label: 'Ditolak', cls: 's-batal' },
};
const chip = (st, map = STATUS) => `<span class="chip ${map[st]?.cls || ''}">${esc(map[st]?.label || st)}</span>`;
const plate = (n) => `<span class="plate">${esc(n || '-')}</span>`;
const empty = (msg) => `<div class="empty">${icon('box')}<p>${esc(msg)}</p></div>`;

const NAV = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['servis', 'Servis', 'wrench'],
  ['jual', 'Jual Sparepart', 'cart'],
  ['booking', 'Booking', 'calendar'],
  ['pengingat', 'Pengingat Servis', 'bell'],
  ['kas', 'Kas Harian', 'cash'],
  ['persetujuan', 'Persetujuan', 'shield', 'admin'],
  ['pelanggan', 'Pelanggan', 'users'],
  ['sparepart', 'Sparepart', 'box'],
  ['jasa', 'Daftar Jasa', 'tag'],
  ['mekanik', 'Mekanik', 'user'],
  ['laporan', 'Laporan', 'chart'],
  ['pengeluaran', 'Pengeluaran', 'wallet'],
  ['komisi', 'Komisi Mekanik', 'percent', 'admin'],
  ['penggajian', 'Penggajian', 'wallet', 'admin'],
  ['gaji', 'Gaji Saya', 'cash', 'karyawan'],
  ['aktivitas', 'Aktivitas', 'history', 'admin'],
  ['pengaturan', 'Pengaturan', 'sliders'],
  ['panduan', 'Panduan', 'help'],
];
const NAV_MEK = [
  ['saya', 'Beranda', 'dashboard'],
  ['pekerjaan', 'Pekerjaan Saya', 'wrench'],
  ['penghasilan', 'Gaji & Komisi', 'wallet'],
  ['akun', 'Akun Saya', 'user'],
  ['panduan', 'Panduan', 'help'],
];

/* =========================================================
   UI HELPER
   ========================================================= */
function toast(msg, type = 'ok') {
  const t = $('#toast');
  t.textContent = type === 'err' ? cleanMsg(msg) : msg;
  t.className = 'toast show ' + type;
  clearTimeout(t._h);
  t._h = setTimeout(() => (t.className = 'toast'), 2800);
}

function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'number') o[el.name] = el.value === '' ? 0 : Number(el.value);
    else o[el.name] = el.value.trim();
  }
  return o;
}

function modal({ title, body, submit = 'Simpan', wide = false, hideSubmit = false, danger = false, onSubmit, onOpen, onClose }) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<form class="modal ${wide ? 'wide' : ''}" novalidate>
    <div class="modal-head"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('x')}</button></div>
    <div class="modal-body">${body}</div>
    <div class="modal-foot"><button type="button" class="btn ghost" data-close>${hideSubmit ? 'Tutup' : 'Batal'}</button>${hideSubmit ? '' : `<button class="btn ${danger ? 'danger-solid' : 'primary'}" type="submit">${esc(submit)}</button>`}</div>
  </form>`;
  $('#modalRoot').appendChild(wrap);
  const form = wrap.querySelector('form');
  const close = () => { if (!wrap.isConnected) return; wrap.remove(); onClose?.(); };
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      const r = await onSubmit?.(formData(form), form);
      if (r !== false) close();
    } catch (err) {
      console.error(err);
      toast(err.message || 'Gagal menyimpan', 'err');
    } finally { btn.disabled = false; }
  });
  onOpen?.(form, close);
  setTimeout(() => form.querySelector('.modal-body input:not([type=hidden]):not([readonly]), .modal-body select, .modal-body textarea')?.focus(), 60);
  return { form, close };
}

function confirmBox(message, ok = 'Ya, lanjutkan', danger = false) {
  return new Promise((res) => {
    let done = false;
    modal({
      title: 'Konfirmasi', submit: ok, danger,
      body: `<p class="confirm-msg">${esc(message)}</p>`,
      onSubmit: () => { done = true; res(true); },
      onClose: () => { if (!done) res(false); },
    });
  });
}

// Setiap penghapusan data wajib memasukkan kata sandi akun yang sedang login
function confirmDelete(message, ok = 'Hapus') {
  return new Promise((res) => {
    let done = false;
    modal({
      title: 'Konfirmasi Hapus', submit: ok, danger: true,
      body: `<p class="confirm-msg">${esc(message)}</p>
        <label class="field full"><span>Kata sandi Anda</span><input type="password" name="pw" required autocomplete="current-password" placeholder="Masukkan kata sandi untuk melanjutkan"></label>
        <p class="muted small">${icon('shield')} Demi keamanan, setiap penghapusan data wajib dikonfirmasi dengan kata sandi.</p>`,
      onOpen(form) { setTimeout(() => form.pw.focus(), 60); },
      onSubmit: async (_, form) => {
        try { await db.verifyPassword(form.pw.value); }
        catch (e) {
          const m = String(e?.code || e?.message || '');
          toast(/too-many/i.test(m) ? 'Terlalu banyak percobaan. Tunggu beberapa menit.' : /wrong-password|invalid-credential|invalid-login|mismatch/i.test(m) ? 'Kata sandi salah' : cleanMsg(e), 'err');
          form.pw.value = ''; form.pw.focus(); return false;
        }
        done = true; res(true);
      },
      onClose: () => { if (!done) res(false); },
    });
  });
}

function field(f, v) {
  const val = v ?? f.default ?? '';
  const req = f.required ? 'required' : '';
  const cls = `field ${f.full ? 'full' : ''}`;
  const lab = `<span>${esc(f.label)}${f.required ? ' <b class="req">*</b>' : ''}</span>`;
  if (f.type === 'checkbox')
    return `<label class="check ${f.full ? 'full' : ''}"><input type="checkbox" name="${f.name}" ${val === '' ? (f.default ? 'checked' : '') : val ? 'checked' : ''}> ${esc(f.label)}</label>`;
  let input;
  if (f.type === 'textarea')
    input = `<textarea name="${f.name}" rows="${f.rows || 3}" ${req} placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>`;
  else if (f.type === 'select')
    input = `<select name="${f.name}" ${req}>${f.options.map((o) => {
      const [ov, ol] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${esc(ol)}</option>`;
    }).join('')}</select>`;
  else
    input = `<input type="${f.type || 'text'}" name="${f.name}" value="${esc(val)}" ${req} ${f.type === 'number' ? `min="${f.min ?? 0}" step="${f.step || 1}"` : ''} ${f.attrs || ''} placeholder="${esc(f.placeholder || '')}">`;
  return `<label class="${cls}">${lab}${input}${f.help ? `<small>${esc(f.help)}</small>` : ''}</label>`;
}
const fieldsHTML = (fs, obj = {}) => `<div class="grid-form">${fs.map((f) => field(f, obj[f.name])).join('')}</div>`;

function table(cols, rows, { rowHref } = {}) {
  return `<div class="table-wrap"><table class="tbl"><thead><tr>${cols.map((c) => `<th class="${c.cls || ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r) => `<tr ${rowHref ? `data-href="${rowHref(r)}" class="clickable"` : ''}>${cols.map((c) => `<td class="${c.cls || ''}" data-label="${esc(c.label)}"><div class="cell">${c.render(r)}</div></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

const kpi = (label, value, ic, sub = '', hl = false) =>
  `<div class="kpi ${hl ? 'hl' : ''}"><div class="lbl">${icon(ic)}${esc(label)}</div><div class="val">${value}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`;

function setTitle(t, actions = '') {
  $('#pageTitle').textContent = t;
  $('#topActions').innerHTML = actions;
  document.title = `${t} · ${S.settings.nama || 'AutoSepakat Workshop'}`;
}
function setBadge(route, n) {
  const b = $(`#nav a[data-r="${route}"] .badge`);
  if (b) { b.textContent = n; b.hidden = !n; }
}

/* ---------- Helper kuota, error & audit ---------- */
const ACTIVE = ['antri', 'dikerjakan', 'selesai'];
// Kolom bantu pada work order agar portal mekanik cukup memakai query "sama dengan"
// (tidak butuh index komposit di Firebase): aktif, bulanMasuk (YYYY-MM), bulanBayar (YYYY-MM)
const monthOf = (iso) => (iso ? dayKey(iso).slice(0, 7) : '');
const orderKeys = (o) => ({
  aktif: ACTIVE.includes(o.status),
  bulanMasuk: monthOf(o.createdAt || nowISO()),
  bulanBayar: o.status === 'lunas' ? monthOf(o.paidAt) : '',
});
// Daftar bulan "YYYY-MM" dalam rentang tanggal
function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.slice(0, 7).split('-').map(Number);
  const [y2, m2] = to.slice(0, 7).split('-').map(Number);
  while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } if (out.length > 36) break; }
  return out;
}
// Pantau data milik mekanik untuk beberapa bulan sekaligus (realtime), gabungkan hasilnya
function watchMechMonths(mid, field, months, cb, onErr) {
  const parts = {};
  const subs = months.map((mo) => db.watchQ('orders', [['mechanicId', '==', mid], [field, '==', mo]], (rows) => {
    parts[mo] = rows;
    if (Object.keys(parts).length === months.length) cb(Object.values(parts).flat());
  }, onErr));
  return () => subs.forEach((u) => u?.());
}

// Rapikan data lama sekali saja (otomatis saat Admin/Management login; kasir sekali per perangkat)
async function autoMigrate() {
  if (isMekanik()) return;
  const VER = 4;
  try {
    const m = await db.get('settings', 'migrasi');
    const cur = m?.versi || 0;
    if (cur >= VER) return;
    if (!isAdmin() && localStorage.getItem('as_mig') === String(VER)) return;
    let n = 0;
    if (cur < 2 && localStorage.getItem('as_mig') !== '2') {
      for (const o of await db.list('orders')) {
        const k = orderKeys(o), patch = {};
        if (o.aktif !== k.aktif) patch.aktif = k.aktif;
        if ((o.bulanMasuk || '') !== k.bulanMasuk) patch.bulanMasuk = k.bulanMasuk;
        if ((o.bulanBayar || '') !== k.bulanBayar) patch.bulanBayar = k.bulanBayar;
        if (!o.nopolKey && o.nopol) patch.nopolKey = normPlate(o.nopol);
        if (Object.keys(patch).length) { await db.update('orders', o.id, patch); n++; }
      }
      for (const v of await db.list('vehicles')) if (!v.nopolKey && v.nopol) { await db.update('vehicles', v.id, { nopolKey: normPlate(v.nopol) }); n++; }
      for (const c of await db.list('customers')) if (c.namaKey === undefined || c.hpKey === undefined) { await db.update('customers', c.id, custKeys(c)); n++; }
    }
    if (isAdmin()) {
      // gaji pokok mekanik → payroll (tidak terbaca kasir)
      for (const mk of await db.list('mechanics')) {
        if (mk.gajiPokok === undefined) continue;
        const ex = await db.get('payroll', payKeyMek(mk.id)).catch(() => null);
        if (!ex) await db.set('payroll', payKeyMek(mk.id), { gajiPokok: Number(mk.gajiPokok) || 0, nama: mk.nama, peran: 'Mekanik' });
        await db.unset('mechanics', mk.id, ['gajiPokok']); n++;
      }
      if (cur < 4) {
        const last = {};
        for (const o of await db.find('orders', [['status', '==', 'lunas']])) {
          if (isJual(o) || !o.vehicleId || !o.paidAt) continue;
          if (!last[o.vehicleId] || last[o.vehicleId].paidAt < o.paidAt) last[o.vehicleId] = o;
        }
        for (const v of await db.list('vehicles')) {
          const o = last[v.id];
          if (o && (v.servisTerakhir || '') < o.paidAt) { await db.update('vehicles', v.id, vehServisPatch(o)); n++; }
        }
      }
      await db.set('settings', 'migrasi', { versi: VER, at: nowISO(), oleh: S.staff?.nama || '', jumlah: n });
    }
    try { localStorage.setItem('as_mig', String(isAdmin() ? VER : 2)); } catch {}
    if (n) audit('Perapian data otomatis', `${n} data`);
  } catch (e) { console.warn('migrasi', e); }
}
// "YYYY-MM-DD" (jam lokal) → rentang ISO untuk query Firestore
const rangeISO = (from, to) => [new Date(from + 'T00:00:00').toISOString(), new Date(to + 'T23:59:59.999').toISOString()];
// Pesan error; bila Firestore meminta index, tampilkan tombol pembuatnya
function errHTML(e) {
  const m = String(e?.message || e || 'Terjadi kesalahan');
  const url = (m.match(/https:\/\/console\.firebase\.google\.com\S+/) || [])[0];
  if (!url) return `<div class="hint err m">${esc(cleanMsg(m))}</div>`;
  return `<div class="hint err m idx-hint"><b>Database perlu index tambahan untuk tampilan ini (sekali saja).</b><br>
    ${isAdmin() ? 'Tombol di bawah membuka konsol database — pastikan Anda login dengan akun Google pemilik sistem.' : 'Minta <b>Management</b> membuat index ini di Firebase Console (lihat menu Panduan › Masalah umum).'}
    <br><a class="btn sm primary" href="${esc(url)}" target="_blank" rel="noopener">Buat index sekarang</a><br><small>Setelah index aktif (±2–5 menit), muat ulang halaman.</small></div>`;
}
// Jejak aktivitas: dicatat diam-diam, tidak bisa diubah/dihapus siapa pun
function audit(aksi, target = '', detail = '') {
  if (!S.user || !S.staff) return;
  db.add('auditLogs', {
    at: nowISO(), uid: S.user.uid, nama: S.staff.nama || '', role: S.staff.role || '', aksi,
    target: String(target ?? '').slice(0, 140), detail: (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 600),
  }).catch(() => {});
}
// Nama perangkat ringkas untuk jejak login, mis. "Android · Chrome"
function deviceName() {
  const u = navigator.userAgent;
  const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iPhone/iPad' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Perangkat lain';
  const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Browser';
  const pwa = matchMedia('(display-mode: standalone)').matches ? ' · aplikasi terpasang' : '';
  return `${os} · ${br}${pwa}`;
}
const diffText = (a, b, keys, labels = {}) => keys.filter((k) => String(a?.[k] ?? '') !== String(b?.[k] ?? ''))
  .map((k) => `${labels[k] || k}: ${a?.[k] ?? '-'} → ${b?.[k] ?? '-'}`).join('; ');

// Riwayat versi (tombol di samping copyright)
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-changelog]')) return;
  modal({
    title: 'Riwayat Versi', hideSubmit: true,
    body: `<div class="changelog">${CHANGELOG.map((c, i) => `<section class="${i === 0 ? 'now' : ''}"><div class="cl-head"><b>v${c.v}</b><span>${esc(c.d)}</span>${i === 0 ? '<em>Terbaru</em>' : ''}</div>
      <ul>${c.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}</div><p class="muted small center">Copyright © SRISP 2026</p>`,
  });
});
$$('[data-ver]').forEach((el) => (el.textContent = 'v' + VERSION));

// Klik baris tabel → buka detail
document.addEventListener('click', (e) => {
  const tr = e.target.closest('tr[data-href]');
  if (tr && !e.target.closest('a,button,input,select,label')) location.hash = tr.dataset.href;
});

/* =========================================================
   AUTH & BOOT
   ========================================================= */
function showLogin({ notStaff } = {}) {
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
  const f = $('#loginForm');
  const msg = $('#loginMsg');
  $$('.login-fields', f).forEach((el) => (el.hidden = !!notStaff));
  if (notStaff) {
    msg.innerHTML = `<div class="hint warn"><b>Akun belum terdaftar sebagai staf.</b><br>
      Minta Management menambahkan akun ini di menu Pengaturan › Staf, dengan kode berikut:
      <div class="copy-row"><input readonly value="${esc(notStaff.uid)}"><button type="button" class="btn sm" id="cpUid">Salin</button></div>
      <button type="button" class="btn block" id="outBtn">${icon('logout')} Keluar</button></div>`;
    $('#cpUid').onclick = () => { navigator.clipboard?.writeText(notStaff.uid); toast('UID disalin'); };
    $('#outBtn').onclick = () => db.logout();
  } else if (db.demo) {
    msg.innerHTML = `<div class="hint">Mode demo aktif — data tersimpan di browser ini. Klik <b>Masuk</b> untuk mencoba.</div>`;
    f.email.value ||= 'demo@autosepakat.id';
    f.password.value ||= 'demo123';
  } else msg.innerHTML = '';
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const btn = f.querySelector('[type=submit]');
  btn.disabled = true;
  try { await db.login(f.email.value.trim(), f.password.value); }
  catch (err) {
    $('#loginMsg').innerHTML = `<div class="hint err">${esc(loginError(err))}</div>`;
  } finally { btn.disabled = false; }
});
function loginError(err) {
  const code = err.code || '';
  return /invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(code) ? 'Email atau kata sandi salah.'
    : /too-many-requests/.test(code) ? 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'
    : /network/.test(code) ? 'Tidak ada koneksi internet.' : cleanMsg(err.message || 'Gagal masuk');
}
$('#adminBtn').addEventListener('click', () => {
  const masked = SUPER.replace(/^(.{4}).*(@.*)$/, '$1••••••$2');
  modal({
    title: 'Login Management', submit: 'Masuk',
    body: `<div class="admin-head">${icon('shield')}<div><b>Akses Management</b><small>${esc(masked)}</small></div></div>
      <label class="field"><span>Kata sandi management</span><div class="pw-wrap"><input type="password" name="password" required autocomplete="current-password"><button type="button" class="pw-eye" tabindex="-1">${icon('eye')}</button></div></label>
      <div id="adminMsg"></div>`,
    onOpen(form) { bindEye(form); },
    onSubmit: async (d, form) => {
      try { await db.login(SUPERADMIN_EMAIL, d.password); }
      catch (err) { $('#adminMsg', form).innerHTML = `<div class="hint err">${esc(loginError(err))}</div>`; return false; }
    },
  });
});
function bindEye(root) {
  $$('.pw-eye', root).forEach((b) => (b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; }));
}
bindEye($('#loginForm'));
$('#forgotBtn').addEventListener('click', async () => {
  const email = $('#loginForm').email.value.trim();
  if (!email) return toast('Isi email terlebih dahulu', 'err');
  try { await db.resetPassword(email); toast('Tautan reset kata sandi dikirim ke ' + email); }
  catch (err) { toast(err.message, 'err'); }
});

function showApp() {
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  const nav = isMekanik() ? NAV_MEK : NAV.filter((n) => (n[3] !== 'admin' || isAdmin()) && (n[3] !== 'karyawan' || !isSuper())).map((n) => (n[0] === 'pengaturan' && !isAdmin() ? ['pengaturan', 'Akun Saya', 'user'] : n));
  $('#nav').innerHTML = nav.map(([r, l, ic]) => `<a href="#${r}" data-r="${r}">${icon(ic)}<span>${l}</span><b class="badge" hidden></b></a>`).join('');
  const nm = S.staff?.nama || S.user.email;
  $('#userBox').innerHTML = `<div class="avatar">${esc(nm.charAt(0).toUpperCase())}</div>
    <div class="who"><b>${esc(nm)}</b><small>${roleLabel(S.staff?.role)}</small></div>
    <button class="icon-btn light" id="sideInstall" data-install title="Install aplikasi" hidden>${icon('download')}</button>
    <button class="icon-btn light" id="logoutBtn" title="Keluar">${icon('logout')}</button>`;
  const ib = $('#sideInstall'); if (ib) ib.hidden = !canInstall();
  $('#logoutBtn').onclick = async () => {
    if (!(await confirmBox('Keluar dari aplikasi?', 'Keluar'))) return;
    audit('Keluar aplikasi');
    S.bookWatch?.(); S.bookWatch = null; S.apprWatch?.(); S.apprWatch = null;
    S.kasWatch?.(); S.kasWatch = null; S.corWatch?.(); S.corWatch = null; clearInterval(S.kasTimer); S.kas = null; S.kasPrompted = false;
    const tk = localStorage.getItem('as_push');
    if (tk) { await db.remove('pushTokens', tk).catch(() => {}); localStorage.removeItem('as_push'); }
    db.logout();
  };
  if (!isMekanik()) { refreshBadges(); startBookingWatch(); startKasWatch(); }
  if (isAdmin()) startApprovalWatch();
}

// Badge menu dihitung dengan "count" (hemat kuota, tidak membaca isi data)
async function refreshBadges() {
  try { setBadge('servis', await db.count('orders', [['status', 'in', ACTIVE]])); } catch {}
}

/* ---------- Notifikasi booking masuk ---------- */
function startBookingWatch() {
  S.bookWatch?.();
  let known = null;
  S.bookWatch = db.watchQ('bookings', [['status', '==', 'baru']], (rows) => {
    setBadge('booking', rows.length);
    try { navigator.setAppBadge?.(rows.length || 0); } catch {}
    if (known) {
      const fresh = rows.filter((r) => !known.has(r.id));
      if (fresh.length) notifyBooking(fresh);
    }
    known = new Set(rows.map((r) => r.id));
  }, () => {});
}
function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = new C();
    [0, 0.2, 0.4].forEach((t0, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = i === 2 ? 1320 : 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t0);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + 0.16);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + 0.17);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {}
}
async function showSysNotif(title, body, tag, url = './index.html#booking') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const opt = { body, icon: 'icon-192.png', badge: 'icon-192.png', tag, renotify: true, vibrate: [200, 100, 200], data: { url } };
    if (reg) await reg.showNotification(title, opt); else new Notification(title, opt);
    return true;
  } catch { return false; }
}
async function notifyBooking(list) {
  const b = list[0];
  const title = list.length > 1 ? `${list.length} booking servis baru` : `Booking baru: ${b.nama}`;
  const body = list.length > 1 ? list.map((x) => `${x.nama} (${x.nopol})`).join(', ') : `${b.nopol} · ${fmtDate(b.tanggal)} ${b.jam || ''} — ${b.keluhan || ''}`;
  beep();
  toast('🔔 ' + title);
  showSysNotif(title, body, 'booking-' + b.id);
  if ((location.hash || '').startsWith('#booking') || (location.hash || '#dashboard') === '#dashboard') router();
}
const notifState = () => (!('Notification' in window) ? 'unsupported' : Notification.permission);
async function enableNotifications() {
  if (!('Notification' in window)) throw new Error('Browser ini tidak mendukung notifikasi. Di iPhone, install aplikasi ke Layar Utama dulu (iOS 16.4+).');
  const p = await Notification.requestPermission();
  if (p !== 'granted') throw new Error('Izin notifikasi ditolak. Izinkan dari pengaturan browser / situs.');
  if (!VAPID_KEY || db.demo) return false;
  const reg = await navigator.serviceWorker.ready;
  const token = await db.pushToken(VAPID_KEY, reg);
  await db.set('pushTokens', token, { uid: S.user.uid, nama: S.staff?.nama || '', role: S.staff?.role || '', ua: navigator.userAgent.slice(0, 120) });
  localStorage.setItem('as_push', token);
  return true;
}

const layout = $('#app');
const closeDrawer = () => layout.classList.remove('drawer');
$('#menuBtn').onclick = () => layout.classList.add('drawer');
$('#scrim').onclick = closeDrawer;

async function start() {
  try { await db.init(); }
  catch (e) {
    $('#boot').innerHTML = `<div class="hint err">Gagal terhubung ke server.<br>Periksa koneksi internet lalu muat ulang halaman.</div>`;
    return;
  }
  db.onAuth(async (user) => {
    $('#boot').classList.add('hidden');
    S.user = user;
    if (!user) { S.staff = null; return showLogin(); }
    if (SUPER && (user.email || '').toLowerCase() === SUPER) {
      S.staff = { id: user.uid, nama: 'Management', email: user.email, role: 'superadmin' };
      db.set('staff', user.uid, { nama: 'Management', email: user.email, role: 'superadmin' }).catch(() => {});
    } else {
      try { S.staff = await db.get('staff', user.uid); } catch { S.staff = null; }
      if (S.staff) S.staff.nama = showName(S.staff.nama);
    }
    if (!S.staff) return showLogin({ notStaff: user });
    try { S.settings = { ...DEFAULT_SETTINGS, ...((await db.get('settings', 'bengkel')) || {}) }; }
    catch { S.settings = { ...DEFAULT_SETTINGS }; }
    showApp();
    router();
    setTimeout(autoMigrate, 1500);
    if (!sessionStorage.getItem('as_in_' + user.uid)) { try { sessionStorage.setItem('as_in_' + user.uid, '1'); } catch {} audit('Masuk aplikasi', roleLabel(S.staff.role), deviceName()); }
  });
}
window.addEventListener('hashchange', () => { if (S.staff) router(); });

/* =========================================================
   ROUTER
   ========================================================= */
const routes = {
  dashboard: pageDashboard,
  servis: pageOrders,
  'servis-baru': pageOrderNew,
  order: pageOrder,
  booking: pageBookings,
  pelanggan: pageCustomers,
  sparepart: pageParts,
  jasa: pageJasa,
  mekanik: pageMechanics,
  laporan: pageReport,
  pengeluaran: pageExpenses,
  komisi: pageKomisi,
  aktivitas: pageAudit,
  jual: pageSaleNew,
  penggajian: pagePayroll,
  kas: pageKas,
  pengingat: pageReminder,
  gaji: pageMyPay,
  persetujuan: pageApprovals,
  panduan: pageGuide,
  pengaturan: pageSettings,
};
const navOf = { order: 'servis', 'servis-baru': 'servis' };

const routesMek = { saya: pageMekHome, pekerjaan: pageMekJobs, penghasilan: pageMekPay, akun: pageMekAccount, panduan: pageGuide };
// Tombol "?" di pojok atas → bagian panduan yang sesuai halaman
const HELP_OF = { dashboard: 'dashboard', servis: 'servis', 'servis-baru': 'servis', order: 'servis', booking: 'booking', pelanggan: 'pelanggan',
  sparepart: 'sparepart', jasa: 'jasa', jual: 'jual', persetujuan: 'persetujuan', kas: 'kas', pengingat: 'pengingat', penggajian: 'gaji-admin', gaji: 'gaji-saya', mekanik: 'mekanik-admin', laporan: 'laporan', pengeluaran: 'pengeluaran', komisi: 'komisi', aktivitas: 'aktivitas',
  saya: 'mek-beranda', pekerjaan: 'mek-pekerjaan', penghasilan: 'mek-gaji', akun: 'akun' };
async function router() {
  S.unsub?.(); S.unsub = null;
  const table = isMekanik() ? routesMek : routes;
  const home = isMekanik() ? 'saya' : 'dashboard';
  const [r, param] = (location.hash.slice(1) || home).split('/');
  const fn = table[r] || table[home];
  const active = navOf[r] || (table[r] ? r : home);
  const hb = $('#helpBtn');
  if (hb) { const sec = r === 'pengaturan' ? (isAdmin() ? 'pengaturan' : 'akun') : HELP_OF[r] || ''; hb.href = '#panduan' + (sec ? '/' + sec : ''); hb.hidden = r === 'panduan'; }
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === active));
  closeDrawer();
  $('#topActions').innerHTML = '';
  view.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
  try { await fn(param ? decodeURIComponent(param) : undefined); }
  catch (e) {
    console.error(e);
    view.innerHTML = /permission/i.test(e.message) ? `<div class="hint err">Akses ditolak untuk halaman ini. Hubungi Management bila ini keliru.</div>` : errHTML(e);
  }
  window.scrollTo(0, 0);
}

/* =========================================================
   DASHBOARD
   ========================================================= */
// Kartu ringkasan Dashboard yang bisa diketuk → rincian
const kpiClick = (k, html) => html.replace('<div class="kpi', `<div data-k="${k}" role="button" tabindex="0" title="Ketuk untuk melihat rincian" class="kpi click`).replace('</div></div>', `</div><span class="kpi-go">${icon('back')}</span></div>`);
function dashDetail(k, { lunas, masuk, aktif, bookBaru }) {
  const jam = (iso) => (iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-');
  const who = (o) => (isJual(o) ? `<span class="sale-badge sm">${icon('cart')}Penjualan</span><div class="small">${esc(o.customerNama || 'Umum')}</div>` : `${plate(o.nopol)}<div class="small">${esc(o.kendaraan || '')} · ${esc(o.customerNama || '')}</div>`);
  const closeOnNav = (form, close) => form.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"], tr[data-href]')) setTimeout(close, 0); });
  if (k === 'rev') {
    const per = {};
    lunas.forEach((o) => { const m = o.metodeBayar || '-'; per[m] = per[m] || { n: 0, t: 0 }; per[m].n++; per[m].t += Number(o.total) || 0; });
    const jasaT = sum(lunas, (o) => sum((o.items || []).filter((i) => i.type === 'jasa'), (i) => lineNet(o, i)));
    const partT = sum(lunas, (o) => sum((o.items || []).filter((i) => i.type === 'part'), (i) => lineNet(o, i)));
    const notaD = sum(lunas, (o) => Number(o.diskon) || 0);
    return modal({
      title: 'Pendapatan Hari Ini', hideSubmit: true, wide: true, onOpen: closeOnNav,
      body: `<div class="pay-total"><span>${lunas.length} transaksi lunas</span><strong>${rp(sum(lunas, (o) => o.total))}</strong></div>
        <div class="grid-2 top0">
          <div class="pl"><div class="pl-row sub"><span>Per metode bayar</span><span></span></div>
            ${Object.entries(per).sort((a, b) => b[1].t - a[1].t).map(([m, v]) => `<div class="pl-row"><span>${esc(m)} (${v.n})</span><span>${rp(v.t)}</span></div>`).join('') || '<p class="muted small">-</p>'}</div>
          <div class="pl"><div class="pl-row sub"><span>Per jenis</span><span></span></div>
            <div class="pl-row"><span>Jasa</span><span>${rp(jasaT)}</span></div>
            <div class="pl-row"><span>Sparepart</span><span>${rp(partT)}</span></div>
            ${notaD ? `<div class="pl-row minus"><span>Diskon nota</span><span>− ${rp(notaD)}</span></div>` : ''}</div>
        </div>
        ${lunas.length ? table([
          { label: 'Jam', render: (o) => `<b>${jam(o.paidAt)}</b><div class="muted small">${esc(o.no)}</div>` },
          { label: 'Transaksi', render: who },
          { label: 'Metode', render: (o) => esc(o.metodeBayar || '-') + `<div class="muted small">${esc(showName(o.kasir) || '')}</div>` },
          { label: 'Total', cls: 'r', render: (o) => `<b>${rp(o.total)}</b>` },
        ], [...lunas].sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || '')), { rowHref: (o) => `#order/${o.id}` }) : empty('Belum ada transaksi lunas hari ini.')}
        <div class="btn-row wrap">${isAdmin() ? `<a class="btn sm" href="#laporan">${icon('chart')}Laporan lengkap</a>` : ''}<a class="btn sm ghost" href="#kas">${icon('cash')}Kas Harian</a></div>`,
    });
  }
  if (k === 'in') return modal({
    title: 'Motor Masuk Hari Ini', hideSubmit: true, wide: true, onOpen: closeOnNav,
    body: masuk.length ? table([
      { label: 'Masuk', render: (o) => `<b>${jam(o.createdAt)}</b><div class="muted small">${esc(o.no)}</div>` },
      { label: 'Kendaraan', render: who },
      { label: 'Keluhan', render: (o) => `<span class="small">${esc(o.keluhan || '-')}</span><div class="muted small">${esc(o.mechanicNama || 'Belum ada mekanik')}</div>` },
      { label: 'Status', render: (o) => chip(o.status) + (o.status === 'lunas' ? `<div class="small">${rp(o.total)}</div>` : '') },
    ], [...masuk].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')), { rowHref: (o) => `#order/${o.id}` }) : empty('Belum ada motor masuk hari ini.'),
  });
  if (k === 'act') {
    const grp = [['selesai', 'Selesai — siap diambil / dibayar'], ['dikerjakan', 'Sedang dikerjakan'], ['antri', 'Antri']];
    return modal({
      title: 'Di Bengkel Sekarang', hideSubmit: true, wide: true, onOpen: closeOnNav,
      body: aktif.length ? grp.map(([st, l]) => { const xs = aktif.filter((o) => o.status === st); return xs.length ? `<h4 class="sub-h">${l} (${xs.length})</h4><div class="queue">${xs.map(queueItem).join('')}</div>` : ''; }).join('')
        + `<div class="btn-row"><a class="btn sm" href="#servis">${icon('wrench')}Buka menu Servis</a></div>` : empty('Tidak ada motor di bengkel.'),
    });
  }
  if (k === 'book') return modal({
    title: 'Booking Baru', hideSubmit: true, wide: true, onOpen: closeOnNav,
    body: (bookBaru.length ? table([
      { label: 'Jadwal', render: (b) => `<b>${fmtDate(b.tanggal)}</b><div class="muted small">${esc(b.jam || '')}</div>` },
      { label: 'Pelanggan', render: (b) => `<b>${esc(b.nama)}</b><div class="muted small">${esc(b.hp || '')}</div>` },
      { label: 'Kendaraan', render: (b) => `${plate(b.nopol)}<div class="small">${esc(b.kendaraan || '')}</div>` },
      { label: 'Keluhan', render: (b) => `<span class="small">${esc(b.keluhan || '-')}</span>` },
    ], [...bookBaru].sort((a, b) => `${a.tanggal}${a.jam}`.localeCompare(`${b.tanggal}${b.jam}`)), { rowHref: () => '#booking' }) : empty('Belum ada booking baru.'))
      + `<div class="btn-row"><a class="btn sm primary" href="#booking">${icon('calendar')}Proses di menu Booking</a></div>`,
  });
}

async function pageDashboard() {
  setTitle('Dashboard', `<a class="btn" href="#jual">${icon('cart')}<span>Jual</span></a><a class="btn primary" href="#servis-baru">${icon('plus')}<span>Servis Baru</span></a>`);
  const t = today();
  const [s0, e0] = rangeISO(t, t);
  // Hanya data yang dibutuhkan: antrean aktif + transaksi hari ini (bukan seluruh riwayat)
  const [aktifRaw, masuk, paidToday, parts, bookBaru, bookToday] = await Promise.all([
    db.find('orders', [['status', 'in', ACTIVE]]),
    db.find('orders', [['createdAt', '>=', s0], ['createdAt', '<=', e0]]).then((r) => r.filter((o) => !isJual(o))),
    db.find('orders', [['paidAt', '>=', s0], ['paidAt', '<=', e0]]),
    db.list('parts'),
    db.find('bookings', [['status', '==', 'baru']]),
    db.count('bookings', [['tanggal', '==', t]]),
  ]);
  countDue().then((n) => {
    setBadge('pengingat', n);
    const b = $('#dueBox'); if (b && n) b.innerHTML = `<div class="kas-strip">${icon('bell')}<span><b>${n} konsumen</b> sudah waktunya servis — kirim pengingat WhatsApp.</span><a href="#pengingat">Pengingat Servis →</a></div>`;
  }).catch(() => {});
  const rank = { selesai: 0, dikerjakan: 1, antri: 2 };
  const aktif = aktifRaw.sort((a, b) => rank[a.status] - rank[b.status] || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const lunas = paidToday.filter((o) => o.status === 'lunas');
  const low = parts.filter((p) => (Number(p.stok) || 0) <= (Number(p.stokMin) || 0)).sort((a, b) => a.stok - b.stok);
  setBadge('servis', aktif.length);
  setBadge('booking', bookBaru.length);

  const jam = new Date().getHours();
  const salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
  const askNotif = notifState() === 'default' && !localStorage.getItem('as_notif_skip');
  const mNow = t.slice(0, 7), pday = paydayOf(mNow), dNow = +t.slice(8, 10);
  const gajian = isAdmin() && dNow >= pday - 3 ? (dNow === pday ? 'Hari ini gajian' : dNow < pday ? `Gajian ${pday - dNow} hari lagi (tgl ${pday})` : `Gajian tgl ${pday} sudah lewat`) : '';
  view.innerHTML = `
  <div class="greet"><div><h2>${salam}, ${esc(isSuper() ? 'Bos' : (S.staff?.nama || '').split(' ')[0])}</h2>
    <p class="muted">${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div></div>
  ${askNotif ? `<div class="notif-ask">${icon('bell')}<div><b>Aktifkan notifikasi booking</b><small>HP/komputer ini akan berbunyi setiap ada booking online masuk.</small></div>
    <button class="btn sm primary" id="nAsk">Aktifkan</button><button class="icon-btn" id="nSkip" title="Nanti">${icon('x')}</button></div>` : ''}
  ${S.kas ? (kasStale(S.kas) ? `<div class="notif-ask warn">${icon('alert')}<div><b>Kas ${fmtDate(kasDay(S.kas))} belum ditutup</b><small>Tutup kas tersebut sebelum transaksi hari ini.</small></div><a class="btn sm primary" href="#kas">Tutup kas</a></div>`
      : `<div class="kas-strip">${icon('cash')}<span><b>Kas buka</b> sejak ${fmtDT(S.kas.openedAt).split(' ').pop()} · ${esc(showName(S.kas.kasirNama || S.kas.openedNama))}</span><a href="#kas">Kas Harian →</a></div>`)
    : `<div class="notif-ask">${icon('cash')}<div><b>Kas belum dibuka</b><small>${isKasir() ? 'Buka kas dulu agar bisa menerima pembayaran.' : 'Kasir belum membuka kas hari ini.'}</small></div><a class="btn sm primary" href="#kas">Buka kas</a></div>`}
  <div id="dueBox"></div>
  ${gajian ? `<div class="notif-ask">${icon('wallet')}<div><b>${gajian}</b><small>Bayar gaji pokok + komisi mekanik sekaligus di menu Penggajian.</small></div>
    <a class="btn sm primary" href="#penggajian">Buka Penggajian</a></div>` : ''}
  <div class="kpis">
    ${kpiClick('rev', kpi('Pendapatan hari ini', rp(sum(lunas, (o) => o.total)), 'cash', `${lunas.length} transaksi lunas`, true))}
    ${kpiClick('in', kpi('Motor masuk hari ini', masuk.length, 'wrench', 'work order dibuat'))}
    ${kpiClick('act', kpi('Di bengkel sekarang', aktif.length, 'clock', `${aktif.filter((o) => o.status === 'selesai').length} siap diambil`))}
    ${kpiClick('book', kpi('Booking baru', bookBaru.length, 'calendar', `${bookToday} jadwal hari ini`))}
  </div>
  <div class="cols">
    <section class="card">
      <div class="card-head"><h2>Antrean Bengkel</h2><a href="#servis">Lihat semua →</a></div>
      ${aktif.length ? `<div class="queue">${aktif.map(queueItem).join('')}</div>` : empty('Tidak ada motor dalam antrean.')}
    </section>
    <div class="stack">
      <section class="card">
        <div class="card-head"><h2>Stok Menipis</h2><a href="#sparepart">Kelola →</a></div>
        ${low.length ? `<ul class="mini-list">${low.slice(0, 8).map((p) => `<li><span>${esc(p.nama)}<small>${esc(p.kode || '')}</small></span><b class="low">${num(p.stok)} ${esc(p.satuan || '')}</b></li>`).join('')}</ul>` : '<p class="muted small">Semua stok aman.</p>'}
      </section>
      <section class="card">
        <div class="card-head"><h2>Booking Masuk</h2><a href="#booking">Kelola →</a></div>
        ${bookBaru.length ? `<ul class="mini-list">${bookBaru.sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam)).slice(0, 6).map((b) => `<li><span>${esc(b.nama)}<small>${esc(b.nopol)} · ${esc(b.kendaraan || '')}</small></span><b>${fmtDate(b.tanggal)}<small>${esc(b.jam || '')}</small></b></li>`).join('')}</ul>` : '<p class="muted small">Belum ada booking baru.</p>'}
      </section>
    </div>
  </div>`;
  const kpiOpen = (k) => dashDetail(k, { lunas, masuk, aktif, bookBaru });
  $$('[data-k]').forEach((el) => {
    el.onclick = () => kpiOpen(el.dataset.k);
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); kpiOpen(el.dataset.k); } };
  });
  $('#nAsk') && ($('#nAsk').onclick = async () => {
    try { const push = await enableNotifications(); toast(push ? 'Notifikasi aktif (termasuk saat aplikasi ditutup)' : 'Notifikasi aktif saat aplikasi terbuka'); pageDashboard(); }
    catch (e) { toast(e.message, 'err'); }
  });
  $('#nSkip') && ($('#nSkip').onclick = () => { localStorage.setItem('as_notif_skip', '1'); $('.notif-ask')?.remove(); });
}

function queueItem(o) {
  return `<a class="q-item" href="#order/${o.id}" style="--c:${STATUS[o.status]?.color}">
    ${plate(o.nopol)}
    <div class="q-main"><b>${esc(o.kendaraan || '-')}</b><small>${esc(o.customerNama || '')} · ${esc(o.mechanicNama || 'Belum ada mekanik')}</small>
    <small class="q-kel">${esc(o.keluhan || '')}</small></div>
    <div class="q-side">${chip(o.status)}<small>${timeAgo(o.createdAt)}</small></div>
  </a>`;
}

/* =========================================================
   DAFTAR SERVIS / WORK ORDER
   ========================================================= */
// Cari motor berdasarkan no. polisi di SELURUH riwayat (pakai index nopolKey, hemat kuota)
async function findOrdersByPlate(q) {
  const k = normPlate(q);
  const forms = [...new Set([fmtPlate(q), plateCanon(q)])];
  const [a, b] = await Promise.all([db.find('orders', [['nopolKey', '==', k]]), db.find('orders', [['nopol', 'in', forms]])]);
  const m = new Map([...a, ...b].map((o) => [o.id, o]));
  return [...m.values()].sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || ''));
}

async function pageOrders() {
  setTitle('Servis', `<a class="btn" href="#jual">${icon('cart')}<span>Jual Sparepart</span></a><a class="btn primary" href="#servis-baru">${icon('plus')}<span>Servis Baru</span></a>`);
  const TABS = [['aktif', 'Aktif'], ['antri', 'Antri'], ['dikerjakan', 'Dikerjakan'], ['selesai', 'Selesai'], ['lunas', 'Lunas'], ['batal', 'Batal'], ['semua', 'Semua']];
  const PERIOD_TABS = ['lunas', 'batal', 'semua'];
  const active = await db.find('orders', [['status', 'in', [...ACTIVE, 'draft']]]);
  setBadge('servis', active.filter((o) => o.status !== 'draft').length);
  let periodRows = null, periodKey = '', allSearch = null;

  view.innerHTML = `
    <div class="tabs" id="tabs"></div>
    <div id="per" hidden>${periodPicker('today')}</div>
    <div class="toolbar">
      <div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari no. polisi, nama, no. WO…"></div>
      <button class="btn sm" id="qAll" hidden>${icon('search')}Cari no. polisi di semua tanggal</button>
    </div>
    <div class="card flush" id="list"></div>`;

  const loadPeriod = async () => {
    const from = $('#dFrom').value, to = $('#dTo').value;
    const key = `${S.orderTab}|${from}|${to}`;
    if (key === periodKey && periodRows) return;
    const [s0, e0] = rangeISO(from, to);
    $('#list').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    periodRows = S.orderTab === 'lunas'
      ? await db.find('orders', [['paidAt', '>=', s0], ['paidAt', '<=', e0]])
      : await db.find('orders', [['createdAt', '>=', s0], ['createdAt', '<=', e0]]);
    periodKey = key;
  };
  const draw = async () => {
    const tab = S.orderTab;
    const isPer = PERIOD_TABS.includes(tab);
    $('#per').hidden = !isPer || !!allSearch;
    $('#tabs').innerHTML = TABS.map(([k, l]) => {
      const n = ACTIVE.includes(k) ? active.filter((o) => o.status === k).length : k === 'aktif' ? active.length : '';
      return `<button data-tab="${k}" class="${k === tab && !allSearch ? 'on' : ''}">${l}${n !== '' ? `<span>${n}</span>` : ''}</button>`;
    }).join('');
    const q = $('#q').value.trim().toLowerCase();
    const qp = normPlate(q);
    $('#qAll').hidden = qp.length < 4;
    let base, note = '';
    if (allSearch) { base = allSearch; note = `<div class="hint m">Hasil pencarian <b>${esc(fmtPlate(q))}</b> di semua tanggal · <a href="#" id="qBack">kembali</a></div>`; }
    else if (isPer) {
      try { await loadPeriod(); } catch (e) { $('#list').innerHTML = errHTML(e); return; }
      base = periodRows.filter((o) => tab === 'semua' || o.status === tab);
    } else base = active.filter((o) => tab === 'aktif' || o.status === tab);
    const rows = base
      .filter((o) => allSearch || !q || (qp && normPlate(o.nopol).includes(qp)) || [o.customerNama, o.no, o.kendaraan, o.mechanicNama].some((x) => String(x || '').toLowerCase().includes(q)))
      .sort((a, b) => (b.paidAt || b.createdAt || '').localeCompare(a.paidAt || a.createdAt || ''));
    $('#list').innerHTML = note + (rows.length ? table([
      { label: 'No. WO', render: (o) => `<b>${esc(o.no)}</b><div class="muted small">${fmtDT(o.createdAt)}</div>` },
      { label: 'Kendaraan', render: (o) => (isJual(o) ? `<span class="sale-badge sm">${icon('cart')}Penjualan</span>` : `${plate(o.nopol)}<div class="small">${esc(o.kendaraan || '')}</div>`) },
      { label: 'Pelanggan', render: (o) => esc(o.customerNama || '-') },
      { label: 'Mekanik', render: (o) => esc(o.mechanicNama || '—') },
      { label: 'Status', render: (o) => chip(o.status) },
      { label: 'Total', cls: 'r', render: (o) => `<b>${rp(o.total)}</b>` },
    ], rows, { rowHref: (o) => `#order/${o.id}` }) : empty(isPer && !allSearch ? 'Tidak ada data pada periode ini. Coba pilih 7 hari / bulan ini.' : 'Tidak ada data servis.'));
    $('#qBack') && ($('#qBack').onclick = (e) => { e.preventDefault(); allSearch = null; $('#q').value = ''; draw(); });
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { S.orderTab = b.dataset.tab; allSearch = null; draw(); } };
  $('#q').oninput = () => { if (allSearch) allSearch = null; draw(); };
  $('#qAll').onclick = async () => {
    try { allSearch = await findOrdersByPlate($('#q').value); draw(); } catch (e) { $('#list').innerHTML = errHTML(e); }
  };
  bindPeriod(() => { periodKey = ''; draw(); });
  draw();
}

/* ---------- Form Servis Baru ---------- */
async function findVehicle(nopol) {
  const k = normPlate(nopol);
  if (k.length < 3) return null;
  let r = await db.find('vehicles', [['nopolKey', '==', k]], { limit: 1 });
  if (!r.length) r = await db.find('vehicles', [['nopol', 'in', [...new Set([fmtPlate(nopol), plateCanon(nopol)])]]], { limit: 1 });
  return r[0] || null;
}
async function findCustomerByHp(hp) {
  const k = normHp(hp);
  if (k.length < 9) return null;
  let r = await db.find('customers', [['hpKey', '==', k]], { limit: 1 });
  if (!r.length) r = await db.find('customers', [['hp', '==', String(hp).trim()]], { limit: 1 });
  return r[0] || null;
}
// No. mesin: huruf besar, tanpa spasi/tanda baca → kunci anti-duplikasi
const normMesin = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function findByMesin(no) {
  const k = normMesin(no);
  if (k.length < 5) return null;
  return (await db.find('vehicles', [['noMesinKey', '==', k]], { limit: 1 }))[0] || null;
}
const custKeys = (d) => ({ hpKey: normHp(d.hp), namaKey: String(d.nama || '').trim().toLowerCase() });

async function pageOrderNew() {
  setTitle('Servis Baru', `<a class="btn ghost" href="#servis">${icon('back')}<span>Kembali</span></a>`);
  const [mechanics, active] = await Promise.all([db.list('mechanics'), db.find('orders', [['status', 'in', ['antri', 'dikerjakan']]])]);
  const pre = S.prefill || {};
  S.prefill = null;
  const busy = (mid) => active.filter((o) => o.mechanicId === mid).length;
  let foundVeh = null, foundOwner = null, foundCust = null, mesinVeh = null, useMesinVeh = false;

  view.innerHTML = `
  <form class="card form-page" id="fNew" novalidate>
    ${pre.bookingId ? `<div class="hint ok">Dari booking online: <b>${esc(pre.nama)}</b> · ${fmtDate(pre.tanggal)} ${esc(pre.jam || '')}</div>` : ''}
    <h2>Kendaraan</h2>
    <div class="grid-form three">
      <label class="field"><span>No. Polisi <b class="req">*</b></span><input name="nopol" required placeholder="B 1234 XYZ" autocomplete="off" class="upper" value="${esc(pre.nopol || '')}"></label>
      <label class="field"><span>Merk</span><input name="merk" list="dlMerk" placeholder="Honda"></label>
      <label class="field"><span>Tipe / Model</span><input name="tipe" placeholder="Vario 125" value="${esc(pre.kendaraan || '')}"></label>
      <label class="field"><span>Tahun</span><input name="tahun" type="number" min="1970" max="2100" placeholder="2021"></label>
      <label class="field"><span>Warna</span><input name="warna" placeholder="Hitam"></label>
      <label class="field"><span>Kilometer (odometer)</span><input name="km" type="number" min="0" placeholder="12500"></label>
      <label class="field"><span>No. Mesin <b class="req">*</b></span><input name="noMesin" required minlength="5" placeholder="JM31E-1234567" autocomplete="off" class="upper"></label>
      <label class="field"><span>No. Rangka (opsional)</span><input name="noRangka" autocomplete="off" class="upper" placeholder="MH1JM31…"></label>
    </div>
    <div class="hint" id="vehHint"></div>
    <div class="hint" id="mesinHint" hidden></div>

    <h2>Pemilik</h2>
    <div class="grid-form">
      <label class="field"><span>Nama pelanggan <b class="req">*</b></span><input name="nama" required value="${esc(pre.nama || '')}"></label>
      <label class="field"><span>No. HP / WhatsApp</span><input name="hp" type="tel" placeholder="08xxxxxxxxxx" value="${esc(pre.hp || '')}"></label>
    </div>
    <div class="hint" id="custHint"></div>

    <h2>Pekerjaan</h2>
    <div class="grid-form">
      <label class="field full"><span>Keluhan / permintaan <b class="req">*</b></span><textarea name="keluhan" rows="3" required placeholder="Contoh: servis rutin, rem depan bunyi, ganti oli">${esc(pre.keluhan || '')}</textarea></label>
      <label class="field"><span>Mekanik</span><select name="mechanicId"><option value="">— Tentukan nanti —</option>
        ${mechanics.filter((m) => m.aktif !== false).sort((a, b) => busy(a.id) - busy(b.id)).map((m) => `<option value="${m.id}">${esc(m.nama)} (${busy(m.id)} antrean)</option>`).join('')}</select></label>
      <label class="field"><span>Estimasi selesai</span><input name="estimasi" type="datetime-local"></label>
    </div>
    <div class="form-actions"><a href="#servis" class="btn ghost">Batal</a><button class="btn primary" type="submit">${icon('check')}Buat Work Order</button></div>
  </form>
  <datalist id="dlMerk">${['Honda', 'Yamaha', 'Suzuki', 'Kawasaki', 'TVS', 'Vespa', 'Benelli', 'Royal Enfield', 'KTM', 'Viar'].map((m) => `<option value="${m}">`).join('')}</datalist>`;

  const f = $('#fNew');
  let seq = 0;
  const lookupVehicle = async () => {
    const my = ++seq;
    const hint = $('#vehHint');
    const val = f.nopol.value.trim();
    if (!val) { foundVeh = null; hint.textContent = ''; return; }
    hint.className = 'hint'; hint.textContent = 'Mencari data kendaraan…';
    try {
      const v = await findVehicle(val);
      if (my !== seq) return;
      foundVeh = v;
      if (v) {
        const [c, hist] = await Promise.all([v.customerId ? db.get('customers', v.customerId) : null, db.find('orders', [['vehicleId', '==', v.id]])]);
        if (my !== seq) return;
        foundOwner = c;
        ['merk', 'tipe', 'tahun', 'warna', 'noMesin', 'noRangka'].forEach((k) => (f[k].value = v[k] || ''));
        if (!v.noMesin) setTimeout(() => f.noMesin.focus(), 50);
        if (c) { f.nama.value = c.nama; f.hp.value = c.hp || ''; }
        const last = hist.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
        hint.className = 'hint ok';
        hint.innerHTML = `Kendaraan terdaftar${c ? ` milik <b>${esc(c.nama)}</b>` : ''} · ${hist.length}× servis.${last ? ` Terakhir ${fmtDate(last.createdAt)} (${last.km ? num(last.km) + ' km' : '-'}) — ${esc(last.keluhan || '')}` : ''}`
          + (v.noMesin ? '' : '<br><b>No. mesin belum tercatat — wajib dilengkapi sekarang.</b>');
      } else { foundOwner = null; hint.className = 'hint'; hint.textContent = 'Kendaraan baru — akan didaftarkan otomatis.'; }
    } catch (e) { hint.className = 'hint err'; hint.textContent = e.message; }
  };
  const lookupCustomer = async () => {
    const h = $('#custHint');
    if (foundVeh) return;
    try {
      foundCust = f.hp.value ? await findCustomerByHp(f.hp.value) : null;
      if (foundCust) { f.nama.value = foundCust.nama; h.className = 'hint ok'; h.innerHTML = `Pelanggan terdaftar: <b>${esc(foundCust.nama)}</b>`; }
      else h.textContent = '';
    } catch {}
  };
  // Cek no. mesin: cegah motor yang sama terdaftar dua kali (mis. pelat berganti)
  const lookupMesin = async () => {
    const h = $('#mesinHint'); useMesinVeh = false; mesinVeh = null;
    const k = normMesin(f.noMesin.value);
    if (k.length < 5) { h.hidden = true; return; }
    try {
      const v = await findByMesin(k);
      if (!v || (foundVeh && v.id === foundVeh.id)) { h.hidden = true; return; }
      mesinVeh = v;
      const c = v.customerId ? await db.get('customers', v.customerId).catch(() => null) : null;
      h.hidden = false; h.className = 'hint err';
      h.innerHTML = `No. mesin <b>${esc(v.noMesin)}</b> sudah terdaftar untuk ${plate(v.nopol)} ${esc(`${v.merk || ''} ${v.tipe || ''}`.trim())}${c ? ` milik <b>${esc(c.nama)}</b>` : ''}.
        <div class="btn-row wrap" style="margin-top:8px"><button type="button" class="btn sm primary" id="useMv">Ini motor yang sama (pelat berganti)</button><button type="button" class="btn sm ghost" id="fixMv">Saya salah ketik</button></div>`;
      $('#useMv').onclick = () => {
        useMesinVeh = true; foundVeh = v; foundOwner = c;
        ['merk', 'tipe', 'tahun', 'warna', 'noRangka'].forEach((x) => (f[x].value = f[x].value || v[x] || ''));
        if (c && !f.nama.value) { f.nama.value = c.nama; f.hp.value = c.hp || ''; }
        h.className = 'hint ok'; h.innerHTML = `Memakai data kendaraan yang sama. No. polisi akan diperbarui dari ${plate(v.nopol)} menjadi <b>${esc(plateCanon(f.nopol.value) || '-')}</b>.`;
      };
      $('#fixMv').onclick = () => { f.noMesin.value = ''; f.noMesin.focus(); h.hidden = true; mesinVeh = null; };
    } catch {}
  };
  f.noMesin.addEventListener('change', lookupMesin);
  f.nopol.addEventListener('change', lookupVehicle);
  f.hp.addEventListener('change', lookupCustomer);
  if (pre.nopol) lookupVehicle();

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.checkValidity()) return f.reportValidity();
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      const d = formData(f);
      const nopol = plateCanon(d.nopol);
      const mKey = normMesin(d.noMesin);
      if (mKey.length < 5) { toast('No. mesin wajib diisi dengan benar (min. 5 karakter)', 'err'); f.noMesin.focus(); btn.disabled = false; return; }
      let veh = useMesinVeh && mesinVeh ? mesinVeh : foundVeh && normPlate(foundVeh.nopol) === normPlate(nopol) ? foundVeh : await findVehicle(nopol);
      const byMesin = await findByMesin(mKey);
      if (byMesin && byMesin.id !== veh?.id) {
        toast(`No. mesin sudah terdaftar untuk ${byMesin.nopol}. Periksa kembali.`, 'err');
        await lookupMesin(); f.noMesin.focus(); btn.disabled = false; return;
      }
      if (veh?.noMesin && normMesin(veh.noMesin) !== mKey && !useMesinVeh
        && !(await confirmBox(`No. polisi ${veh.nopol} tercatat dengan no. mesin ${veh.noMesin}, berbeda dengan yang diisi (${d.noMesin.toUpperCase()}). Perbarui no. mesin kendaraan ini?`, 'Perbarui'))) { btn.disabled = false; return; }
      // Pelat berganti: pastikan no. polisi baru belum dipakai kendaraan lain
      if (useMesinVeh && veh && normPlate(veh.nopol) !== normPlate(nopol)) {
        const other = await findVehicle(nopol);
        if (other && other.id !== veh.id) { toast(`No. polisi ${nopol} sudah dipakai kendaraan lain`, 'err'); btn.disabled = false; return; }
      }
      // Tentukan pelanggan: cocokkan HP → pemilik kendaraan (nama sama) → buat baru
      let cust = (d.hp && (foundCust && normHp(foundCust.hp) === normHp(d.hp) ? foundCust : await findCustomerByHp(d.hp)))
        || (veh && foundOwner && foundOwner.id === veh.customerId && foundOwner.nama.toLowerCase() === d.nama.toLowerCase() ? foundOwner : null);
      if (!cust) {
        const cd = { nama: d.nama, hp: d.hp, alamat: '', ...custKeys(d) };
        const id = await db.add('customers', cd);
        cust = { id, ...cd };
      } else if (!cust.hp && d.hp) await db.update('customers', cust.id, { hp: d.hp, hpKey: normHp(d.hp) });

      const vdata = { nopol, nopolKey: normPlate(nopol), merk: d.merk, tipe: d.tipe, tahun: d.tahun || '', warna: d.warna, customerId: cust.id, kmTerakhir: d.km || 0,
        noMesin: d.noMesin.toUpperCase(), noMesinKey: mKey, noRangka: (d.noRangka || '').toUpperCase() };
      if (veh && normPlate(veh.nopol) !== normPlate(nopol)) vdata.nopolLama = [...(veh.nopolLama || []), veh.nopol];
      let vehicleId = veh?.id;
      if (veh) {
        await db.update('vehicles', veh.id, vdata);
        if (vdata.nopolLama) audit('Ganti no. polisi', `${veh.nopol} → ${nopol}`, `No. mesin ${vdata.noMesin}`);
      }
      else vehicleId = await db.add('vehicles', vdata);

      const mech = mechanics.find((m) => m.id === d.mechanicId);
      const order = {
        no: genNo(), status: 'antri', customerId: cust.id, customerNama: cust.nama || d.nama, hp: d.hp || cust.hp || '',
        vehicleId, nopol, nopolKey: normPlate(nopol), kendaraan: `${d.merk} ${d.tipe}`.trim(), noMesin: vdata.noMesin, km: d.km || 0, keluhan: d.keluhan,
        mechanicId: mech?.id || '', mechanicNama: mech?.nama || '', estimasi: d.estimasi ? new Date(d.estimasi).toISOString() : '',
        items: [], diskon: 0, total: 0, stokDipotong: false, bookingId: pre.bookingId || '', dibuatOleh: S.staff?.nama || S.user.email,
        ...orderKeys({ status: 'antri', createdAt: nowISO() }),
      };
      const id = await db.add('orders', order);
      if (pre.bookingId) await db.update('bookings', pre.bookingId, { status: 'diproses', orderId: id });
      audit('Buat work order', `${order.no} · ${nopol}`, `${order.customerNama} — ${d.keluhan}`);
      toast('Work order dibuat');
      refreshBadges();
      location.hash = '#order/' + id;
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  });
}

function genNo(prefix = 'WO') {
  const d = new Date();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r = '';
  for (let i = 0; i < 4; i++) r += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${r}`;
}

/* ---------- Diskon: helper bersama ---------- */
const newUid = () => Math.random().toString(36).slice(2, 10);
const itemDisc = (o, it) => (it?.uid ? Math.min(Number(o.diskonItem?.[it.uid]) || 0, it.qty * it.harga) : 0);
const lineNet = (o, it) => it.qty * it.harga - itemDisc(o, it);
const discTotal = (o) => sum(o.items || [], (it) => itemDisc(o, it)) + (Number(o.diskon) || 0);
const calcTotal = (o) => Math.max(0, sum(o.items || [], (it) => it.qty * it.harga) - discTotal(o));
const isJual = (o) => o?.jenis === 'jual';
const orderLabel = (o) => (isJual(o) ? `${o.no} · Penjualan` : `${o.no} · ${o.nopol}`);
const EDITABLE = ['antri', 'dikerjakan', 'draft'];

/* ---------- Detail Work Order / Penjualan Langsung ---------- */
async function pageOrder(id) {
  const [o, parts, jasa, mechanics] = await Promise.all([db.get('orders', id), db.list('parts'), db.list('services'), db.list('mechanics')]);
  if (!o) { setTitle('Servis'); view.innerHTML = empty('Transaksi tidak ditemukan.'); return; }
  o.id = id;
  o.items ||= [];
  o.items.forEach((it) => { it.uid ||= newUid(); });
  const jual = isJual(o);
  const partMap = Object.fromEntries(parts.map((p) => [p.id, p]));
  let pending = []; // permintaan diskon yang menunggu persetujuan

  const calc = () => {
    const jasaT = sum(o.items.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
    const partT = sum(o.items.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
    const dItem = sum(o.items, (it) => itemDisc(o, it));
    return { jasaT, partT, dItem, total: calcTotal(o) };
  };
  const persistItems = async () => {
    o.total = calcTotal(o);
    await db.update('orders', id, { items: o.items, total: o.total });
  };
  const setStatus = async (status, extra = {}) => {
    const patch = { status, ...extra, total: calcTotal(o) };
    const k = orderKeys({ ...o, ...patch });
    patch.aktif = k.aktif; patch.bulanBayar = k.bulanBayar;
    if (!o.bulanMasuk) patch.bulanMasuk = k.bulanMasuk;
    await db.update('orders', id, patch);
    Object.assign(o, patch);
    refreshBadges();
  };
  const deduct = async () => {
    if (o.stokDipotong) return;
    for (const it of o.items.filter((i) => i.type === 'part' && i.refId)) {
      await db.adjustStock(it.refId, -it.qty);
      if (partMap[it.refId]) partMap[it.refId].stok = (Number(partMap[it.refId].stok) || 0) - it.qty;
    }
    o.stokDipotong = true;
  };
  const restore = async () => {
    if (!o.stokDipotong) return;
    for (const it of o.items.filter((i) => i.type === 'part' && i.refId)) {
      await db.adjustStock(it.refId, it.qty);
      if (partMap[it.refId]) partMap[it.refId].stok = (Number(partMap[it.refId].stok) || 0) + it.qty;
    }
    o.stokDipotong = false;
  };
  const pendFor = (uid) => pending.find((p) => p.itemUid === uid);
  const canDisc = () => EDITABLE.includes(o.status) || o.status === 'selesai';

  function itemsTable(editable) {
    return `<div class="table-wrap"><table class="tbl items"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th><th></th></tr></thead><tbody>
    ${o.items.map((it, i) => {
      const d = itemDisc(o, it), pd = pendFor(it.uid);
      return `<tr>
      <td data-label="Item"><span class="tag ${it.type}">${it.type === 'jasa' ? 'Jasa' : 'Part'}</span> ${esc(it.nama)}${it.kode ? `<div class="muted small">${esc(it.kode)}</div>` : ''}</td>
      <td class="r" data-label="Qty">${editable ? `<input type="number" min="1" step="1" value="${it.qty}" data-qty="${i}" class="inp-sm r">` : num(it.qty)}</td>
      <td class="r" data-label="Harga">${editable && isAdmin() ? `<input type="number" min="0" step="500" value="${it.harga}" data-price="${i}" class="inp-md r">` : rp(it.harga)}</td>
      <td class="r" data-label="Jumlah">${d ? `<s class="muted small">${rp(it.qty * it.harga)}</s><div class="disc-line">− ${rp(d)}</div>` : ''}<b>${rp(lineNet(o, it))}</b>${pd ? `<div><span class="chip s-kerja">Diskon ${rp(pd.nilai)} menunggu</span></div>` : ''}</td>
      <td class="r nowrap" data-label="">${canDisc() ? `<button class="icon-btn" data-disc="${i}" title="${isAdmin() ? 'Diskon item' : 'Minta diskon'}">${icon('tag')}</button>` : ''}${editable ? `<button class="icon-btn" data-rm="${i}" title="Hapus">${icon('trash')}</button>` : ''}</td>
    </tr>`;
    }).join('')}</tbody></table></div>`;
  }

  function actionsHTML() {
    const a = (act, label, ic, cls = '') => `<button class="btn ${cls}" data-act="${act}">${icon(ic)}${label}</button>`;
    if (jual) {
      switch (o.status) {
        case 'draft': return a('pay', 'Terima Pembayaran', 'cash', 'primary') + a('print', 'Cetak Estimasi', 'printer') + a('cancel', 'Batalkan Penjualan', 'x', 'ghost danger');
        case 'lunas': return a('receipt', 'Kuitansi PDF & WhatsApp', 'receipt', 'primary') + a('print', 'Cetak Nota', 'printer') + (isAdmin() ? a('unpay', 'Batalkan Pembayaran', 'undo', 'ghost danger') : a('koreksi', 'Ajukan Koreksi (salah input)', 'edit', 'ghost')) + (isSuper() ? a('delete', 'Hapus (Management)', 'trash', 'ghost danger') : '');
        case 'batal': return a('reactivate', 'Aktifkan Lagi', 'undo', 'dark') + (isAdmin() ? a('delete', 'Hapus', 'trash', 'ghost danger') : '');
        default: return '';
      }
    }
    switch (o.status) {
      case 'antri': return a('start', 'Mulai Kerjakan', 'play', 'dark') + a('cancel', 'Batalkan WO', 'x', 'ghost danger') + (isAdmin() ? a('delete', 'Hapus WO', 'trash', 'ghost danger') : '');
      case 'dikerjakan': return a('finish', 'Tandai Selesai', 'check', 'ok') + a('print', 'Cetak Estimasi', 'printer') + (isAdmin() ? a('cancel', 'Batalkan WO', 'x', 'ghost danger') : '');
      case 'selesai': return a('pay', 'Terima Pembayaran', 'cash', 'primary') + (o.hp ? a('wa', 'Kabari Pelanggan (WA)', 'chat', 'wa') : '') + a('print', 'Cetak Tagihan', 'printer') + a('reopen', 'Buka Kembali', 'undo', 'ghost');
      case 'lunas': return a('receipt', 'Kuitansi PDF & WhatsApp', 'receipt', 'primary') + a('print', 'Cetak Nota', 'printer') + (isAdmin() ? a('unpay', 'Batalkan Pembayaran', 'undo', 'ghost danger') : a('koreksi', 'Ajukan Koreksi (salah input)', 'edit', 'ghost')) + (isSuper() ? a('delete', 'Hapus WO (Management)', 'trash', 'ghost danger') : '');
      case 'batal': return a('reactivate', 'Aktifkan Lagi', 'undo', 'dark') + (isAdmin() ? a('delete', 'Hapus WO', 'trash', 'ghost danger') : '');
      default: return '';
    }
  }

  function headHTML(closed) {
    if (jual) return `
          <div class="wo-head">
            <div class="wo-id"><span class="sale-badge">${icon('cart')}PENJUALAN</span><div><div class="big">${esc(o.customerNama || 'Pembeli Umum')}</div><div class="muted small">${esc(o.no)} · ${fmtDT(o.createdAt)}</div></div></div>
            ${chip(o.status)}
          </div>
          ${o.status === 'batal' ? '<div class="hint err">Penjualan ini dibatalkan.</div>' : ''}
          <dl class="info-list">
            <dt>Pembeli</dt><dd>${esc(o.customerNama || 'Pembeli Umum')}${o.hp ? ` · <a href="${waLink(o.hp)}" target="_blank" rel="noopener">${esc(o.hp)}</a>` : ''}</dd>
            ${o.catatan ? `<dt>Catatan</dt><dd class="pre">${esc(o.catatan)}</dd>` : ''}
          </dl>
          ${!closed ? `<button class="btn sm" id="btnEditInfo">${icon('edit')}Ubah pembeli</button>` : ''}`;
    const step = { antri: 0, dikerjakan: 1, selesai: 2, lunas: 3 }[o.status] ?? -1;
    return `
          <div class="wo-head">
            <div class="wo-id">${plate(o.nopol)}<div><div class="big">${esc(o.kendaraan || '-')}</div><div class="muted small">${esc(o.no)} · masuk ${fmtDT(o.createdAt)}${o.noMesin ? ' · No. mesin ' + esc(o.noMesin) : ''}</div></div></div>
            ${chip(o.status)}
          </div>
          ${o.status === 'batal' ? '<div class="hint err">Work order ini dibatalkan.</div>' : `
          <div class="progress">${[0, 1, 2, 3].map((i) => `<div class="${i <= step ? 'on' : ''}"></div>`).join('')}</div>
          <div class="progress-labels"><span>Antri</span><span>Dikerjakan</span><span>Selesai</span><span>Lunas</span></div>`}
          <dl class="info-list">
            <dt>Pelanggan</dt><dd>${o.customerId ? `<a href="#pelanggan/${o.customerId}">${esc(o.customerNama)}</a>` : esc(o.customerNama || '-')}${o.hp ? ` · <a href="${waLink(o.hp)}" target="_blank" rel="noopener">${esc(o.hp)}</a>` : ''}</dd>
            <dt>Kilometer</dt><dd>${o.km ? num(o.km) + ' km' : '-'}</dd>
            <dt>Keluhan</dt><dd class="pre">${esc(o.keluhan || '-')}</dd>
            <dt>Estimasi selesai</dt><dd>${o.estimasi ? fmtDT(o.estimasi) : '-'}</dd>
            <dt>Mekanik</dt><dd>${closed ? esc(o.mechanicNama || '-') : `<select id="selMech" class="inline-select"><option value="">— Pilih mekanik —</option>${mechanics.filter((m) => m.aktif !== false || m.id === o.mechanicId).map((m) => `<option value="${m.id}" ${m.id === o.mechanicId ? 'selected' : ''}>${esc(m.nama)}</option>`).join('')}</select>`}</dd>
            ${o.catatan ? `<dt>Catatan</dt><dd class="pre">${esc(o.catatan)}</dd>` : ''}
          </dl>
          ${!closed ? `<button class="btn sm" id="btnEditInfo">${icon('edit')}Ubah info</button>` : ''}`;
  }

  function draw() {
    setTitle(o.no, `<a class="btn ghost" href="#servis">${icon('back')}<span>Kembali</span></a>`);
    const editable = EDITABLE.includes(o.status);
    const closed = ['lunas', 'batal'].includes(o.status);
    const { jasaT, partT, dItem, total } = calc();
    const pNota = pendFor('');
    view.innerHTML = `
    <div class="wo-grid">
      <div class="stack">
        <section class="card">${headHTML(closed)}</section>
        <section class="card flush">
          <div class="card-head pad"><h2>${jual ? 'Sparepart Dibeli' : 'Jasa & Sparepart'}</h2>${editable ? `<div class="btn-row">${jual ? '' : `<button class="btn sm" id="addJasa">${icon('plus')}Jasa</button>`}<button class="btn sm" id="addPart">${icon('plus')}Sparepart</button></div>` : ''}</div>
          ${o.items.length ? itemsTable(editable) : `<div class="empty small-empty"><p>Belum ada item.${editable ? (jual ? ' Tambahkan sparepart yang dibeli.' : ' Tambahkan jasa atau sparepart yang dikerjakan.') : ''}</p></div>`}
          ${o.status === 'selesai' ? '<div class="hint m">Item terkunci karena servis sudah selesai (stok sudah dipotong). Klik “Buka Kembali” untuk mengubah.</div>' : ''}
          ${canDisc() && o.items.length ? `<p class="muted small pad">${icon('tag')} Ketuk ikon label pada item untuk ${isAdmin() ? 'memberi diskon' : 'mengajukan diskon (perlu persetujuan Management)'}.</p>` : ''}
        </section>
      </div>
      <aside class="stack sticky">
        <section class="card">
          <h2>Ringkasan Biaya</h2>
          <div class="totals">
            ${jual ? '' : `<div class="row"><span>Jasa</span><span>${rp(jasaT)}</span></div>`}
            <div class="row"><span>Sparepart</span><span>${rp(partT)}</span></div>
            ${dItem ? `<div class="row disc"><span>Diskon item</span><span>− ${rp(dItem)}</span></div>` : ''}
            <div class="row"><span>Diskon nota</span>${closed || !isAdmin() ? `<span>− ${rp(o.diskon)}</span>` : `<input id="diskon" type="number" min="0" step="1000" value="${Number(o.diskon) || 0}" class="inp-md r">`}</div>
            ${!isAdmin() && canDisc() ? (pNota ? `<div class="row"><span class="chip s-kerja">Diskon nota ${rp(pNota.nilai)} menunggu</span></div>` : `<button class="btn sm ghost" id="reqNota">${icon('tag')}Minta diskon nota</button>`) : ''}
            <div class="row grand"><span>Total</span><span>${rp(total)}</span></div>
            ${o.status === 'lunas' ? `<div class="row"><span>Dibayar (${esc(o.metodeBayar)})</span><span>${rp(o.dibayar)}</span></div>
              <div class="row"><span>Kembali</span><span>${rp(o.kembali)}</span></div>
              <div class="muted small">Lunas ${fmtDT(o.paidAt)}${o.kasir ? ' · kasir ' + esc(showName(o.kasir)) : ''}</div>` : ''}
          </div>
          ${pending.length ? `<div class="hint warn">${pending.length} permintaan diskon menunggu persetujuan Management. Halaman ini otomatis diperbarui.</div>` : ''}
        </section>
        <section class="card"><h2>Tindakan</h2><div class="actions-stack">${actionsHTML()}</div></section>
      </aside>
    </div>`;
    bind();
  }

  function bind() {
    $('#selMech')?.addEventListener('change', async (e) => {
      const m = mechanics.find((x) => x.id === e.target.value);
      o.mechanicId = m?.id || ''; o.mechanicNama = m?.nama || '';
      await db.update('orders', id, { mechanicId: o.mechanicId, mechanicNama: o.mechanicNama });
      audit('Ganti mekanik WO', orderLabel(o), o.mechanicNama || '(kosong)');
      toast('Mekanik diperbarui');
    });
    $('#diskon')?.addEventListener('change', async (e) => {
      const old = Number(o.diskon) || 0; const nv = Math.max(0, Number(e.target.value) || 0); if (nv === old) return;
      o.diskon = nv; o.total = calcTotal(o); await db.update('orders', id, { diskon: nv, total: o.total });
      audit('Ubah diskon nota', orderLabel(o), `${rp(old)} → ${rp(nv)}`); draw();
    });
    $('#reqNota')?.addEventListener('click', () => discountModal(null));
    $('#addJasa')?.addEventListener('click', openJasa);
    $('#addPart')?.addEventListener('click', openPart);
    $('#btnEditInfo')?.addEventListener('click', editInfo);
    $$('[data-qty]').forEach((inp) => inp.addEventListener('change', async () => { const it = o.items[+inp.dataset.qty], old = it.qty; const nv = Math.max(1, Number(inp.value) || 1); if (nv === old) return; it.qty = nv; await persistItems(); audit('Ubah qty item', orderLabel(o), `${it.nama}: ${old} → ${it.qty}`); draw(); }));
    $$('[data-price]').forEach((inp) => inp.addEventListener('change', async () => { const it = o.items[+inp.dataset.price], old = it.harga; const nv = Math.max(0, Number(inp.value) || 0); if (nv === old) return; it.harga = nv; await persistItems(); audit('Ubah harga item', orderLabel(o), `${it.nama}: ${rp(old)} → ${rp(it.harga)}`); draw(); }));
    $$('[data-rm]').forEach((b) => b.addEventListener('click', async () => { const [it] = o.items.splice(+b.dataset.rm, 1); await persistItems(); audit('Hapus item', orderLabel(o), `${it.nama} x${it.qty} @ ${rp(it.harga)}`); draw(); }));
    $$('[data-disc]').forEach((b) => b.addEventListener('click', () => discountModal(o.items[+b.dataset.disc])));
    $$('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act, b)));
  }

  // Diskon: Admin/Management langsung; Kasir mengajukan ke Management
  function discountModal(it) {
    const base = it ? it.qty * it.harga : sum(o.items, (x) => lineNet(o, x));
    const cur = it ? itemDisc(o, it) : Number(o.diskon) || 0;
    if (!isAdmin() && pendFor(it ? it.uid : '')) return toast('Permintaan diskon untuk ini masih menunggu persetujuan.', 'err');
    modal({
      title: isAdmin() ? (it ? 'Diskon Item' : 'Diskon Nota') : 'Ajukan Diskon', submit: isAdmin() ? 'Terapkan diskon' : 'Kirim ke Management',
      body: `<div class="disc-head"><b>${esc(it ? it.nama : 'Seluruh nota')}</b><span>${it ? `${num(it.qty)} × ${rp(it.harga)} = ` : 'Subtotal '}${rp(base)}</span>${cur ? `<small>Diskon saat ini: ${rp(cur)}</small>` : ''}</div>
        <div class="grid-form">
          ${field({ name: 'mode', label: 'Jenis diskon', type: 'select', options: [['rp', 'Nominal (Rp)'], ['pct', 'Persen (%)']] })}
          ${field({ name: 'nilai', label: 'Besar diskon', type: 'number', step: 1, required: true, attrs: 'min="0"' }, cur || '')}
          ${field({ name: 'alasan', label: isAdmin() ? 'Catatan (opsional)' : 'Alasan diskon', full: true, required: !isAdmin(), placeholder: 'Contoh: pelanggan langganan, promo, barang cacat kemasan' })}
        </div>
        <div class="pay-change"><span>Potongan</span><strong id="dPrev">Rp 0</strong></div>
        ${isAdmin() ? '' : '<p class="muted small">Diskon baru berlaku setelah disetujui Management. Halaman akan diperbarui otomatis.</p>'}`,
      onOpen(form) {
        const prev = () => { const v = Number(form.nilai.value) || 0; const n = form.mode.value === 'pct' ? Math.round(base * Math.min(v, 100) / 100) : Math.min(v, base); $('#dPrev', form).textContent = `${rp(n)} → total item ${rp(base - n)}`; };
        form.nilai.oninput = prev; form.mode.onchange = prev; prev();
      },
      onSubmit: async (d) => {
        const n = d.mode === 'pct' ? Math.round(base * Math.min(d.nilai, 100) / 100) : Math.min(Number(d.nilai) || 0, base);
        const pct = base ? Math.round((n / base) * 1000) / 10 : 0;
        if (isAdmin()) {
          if (it) { o.diskonItem = { ...(o.diskonItem || {}), [it.uid]: n }; } else o.diskon = n;
          o.total = calcTotal(o);
          await db.update('orders', id, { items: o.items, ...(it ? { diskonItem: o.diskonItem } : { diskon: n }), total: o.total });
          audit(it ? 'Diskon item' : 'Diskon nota', orderLabel(o), `${it ? it.nama + ': ' : ''}${rp(n)} (${pct}%)${d.alasan ? ' · ' + d.alasan : ''}`);
          toast('Diskon diterapkan'); draw();
        } else {
          if (n <= 0) { toast('Isi besar diskon', 'err'); return false; }
          await persistItems(); // pastikan ID item tersimpan
          const req = { orderId: id, orderNo: o.no, jenisTransaksi: jual ? 'jual' : 'servis', label: orderLabel(o), itemUid: it ? it.uid : '', itemNama: it ? it.nama : 'Seluruh nota', dasar: base, nilai: n, persen: pct, alasan: d.alasan, status: 'menunggu', requestedBy: S.user.uid, requestedNama: S.staff?.nama || '' };
          await db.add('discountRequests', req);
          audit('Ajukan diskon', orderLabel(o), `${req.itemNama}: ${rp(n)} (${pct}%) · ${d.alasan}`);
          toast('Permintaan diskon dikirim ke Management');
        }
      },
    });
  }

  async function act(a, btn) {
    btn.disabled = true;
    try {
      if (a === 'start') { await setStatus('dikerjakan', { mulaiAt: nowISO() }); toast('Servis mulai dikerjakan'); }
      else if (a === 'finish') {
        if (!o.items.length && !(await confirmBox('Belum ada item jasa/sparepart. Tetap tandai selesai?'))) return draw();
        const kurang = o.items.filter((i) => i.type === 'part' && partMap[i.refId] && (Number(partMap[i.refId].stok) || 0) < i.qty);
        if (kurang.length && !(await confirmBox(`Stok tidak mencukupi untuk: ${kurang.map((i) => i.nama).join(', ')}. Stok akan menjadi minus. Lanjutkan?`))) return draw();
        await deduct();
        await setStatus('selesai', { selesaiAt: nowISO(), stokDipotong: true });
        toast('Servis selesai — stok sparepart dipotong');
      } else if (a === 'reopen') { await restore(); await setStatus('dikerjakan', { stokDipotong: false }); toast('Work order dibuka kembali, stok dikembalikan'); }
      else if (a === 'cancel') {
        if (!(await confirmBox(jual ? 'Batalkan penjualan ini?' : 'Batalkan work order ini?', 'Ya, batalkan', true))) return draw();
        await restore(); await setStatus('batal', { stokDipotong: false, batalAt: nowISO() }); toast('Dibatalkan');
      } else if (a === 'reactivate') { await setStatus(jual ? 'draft' : 'antri'); }
      else if (a === 'pay') {
        if (!o.items.length) { toast('Belum ada item.', 'err'); return draw(); }
        if (jual && !o.stokDipotong) {
          const kurang = o.items.filter((i) => i.type === 'part' && partMap[i.refId] && (Number(partMap[i.refId].stok) || 0) < i.qty);
          if (kurang.length && !(await confirmBox(`Stok tidak mencukupi untuk: ${kurang.map((i) => i.nama).join(', ')}. Stok akan menjadi minus. Lanjutkan?`))) return draw();
        }
        if (pending.length && !(await confirmBox(`Masih ada ${pending.length} permintaan diskon yang belum disetujui. Lanjut bayar tanpa diskon tersebut?`, 'Lanjut bayar'))) return draw();
        openPay();
      } else if (a === 'unpay') {
        if (!(await confirmBox('Batalkan pembayaran? Status kembali seperti sebelum dibayar.', 'Batalkan pembayaran', true))) return draw();
        if (o.receiptId) await db.remove('receipts', o.receiptId).catch(() => {});
        if (jual) await restore();
        await setStatus(jual ? 'draft' : 'selesai', { paidAt: '', dibayar: 0, kembali: 0, metodeBayar: '', kasir: '', receiptId: '', ...(jual ? { stokDipotong: false } : {}) });
      } else if (a === 'koreksi') { orderCorrection(o); }
      else if (a === 'print') { printNota(o); }
      else if (a === 'receipt') { receiptModal(o); }
      else if (a === 'wa') { window.open(waLink(o.hp, waMessage(o)), '_blank', 'noopener'); }
      else if (a === 'delete') {
        if (!(await confirmDelete(`Hapus permanen ${o.no}? Tindakan ini tidak bisa dibatalkan.`))) return draw();
        await restore(); if (o.receiptId) await db.remove('receipts', o.receiptId).catch(() => {}); await db.remove('orders', id);
        audit(jual ? 'Hapus penjualan' : 'Hapus work order', orderLabel(o), `Status ${o.status} · total ${rp(o.total)} · ${o.customerNama} · item: ${(o.items || []).map((i) => i.nama + ' x' + i.qty).join(', ')}`);
        toast('Dihapus'); refreshBadges(); location.hash = '#servis'; return;
      }
      const LBL = { start: 'Mulai kerjakan WO', finish: 'Tandai WO selesai (stok dipotong)', reopen: 'Buka kembali WO (stok dikembalikan)', cancel: jual ? 'Batalkan penjualan' : 'Batalkan WO', reactivate: 'Aktifkan lagi', unpay: 'Batalkan pembayaran' };
      if (LBL[a]) audit(LBL[a], orderLabel(o), `Total ${rp(o.total)}`);
      draw();
    } catch (e) { toast(e.message, 'err'); draw(); }
  }

  function openJasa() {
    const list = [...jasa].sort((a, b) => a.nama.localeCompare(b.nama));
    modal({
      title: 'Tambah Jasa', submit: 'Tambahkan',
      body: `<div class="grid-form">
        <label class="field full"><span>Pilih dari daftar jasa</span><select name="refId" ${isAdmin() ? '' : 'required'}><option value="">${isAdmin() ? '— Jasa lain (isi manual) —' : '— Pilih jasa —'}</option>
          ${list.map((j) => `<option value="${j.id}">${esc(j.nama)} — ${rp(j.harga)}</option>`).join('')}</select></label>
        ${field({ name: 'nama', label: 'Nama jasa', required: true, full: true, attrs: isAdmin() ? '' : 'readonly' })}
        ${field({ name: 'qty', label: 'Qty', type: 'number', min: 1 }, 1)}
        ${field({ name: 'harga', label: 'Harga (Rp)', type: 'number', step: 500, required: true, attrs: isAdmin() ? '' : 'readonly' })}
      </div>`,
      onOpen(form) {
        form.refId.onchange = () => { const j = jasa.find((x) => x.id === form.refId.value); if (j) { form.nama.value = j.nama; form.harga.value = j.harga; } };
      },
      onSubmit: async (d) => {
        o.items.push({ uid: newUid(), type: 'jasa', refId: d.refId || '', nama: d.nama, qty: Math.max(1, d.qty || 1), harga: d.harga });
        await persistItems(); audit('Tambah jasa', orderLabel(o), `${d.nama} x${Math.max(1, d.qty || 1)} @ ${rp(d.harga)}`); draw(); toast('Jasa ditambahkan');
      },
    });
  }

  function openPart() {
    const list = [...parts].sort((a, b) => a.nama.localeCompare(b.nama));
    const opts = (q = '') => list.filter((p) => !q || `${p.nama} ${p.kode} ${p.kategori}`.toLowerCase().includes(q.toLowerCase()))
      .map((p) => `<option value="${p.id}">${esc(p.nama)} · stok ${num(p.stok)} · ${rp(p.hargaJual)}</option>`).join('');
    modal({
      title: 'Tambah Sparepart', submit: 'Tambahkan',
      body: `<label class="field full"><span>Cari sparepart</span><input type="search" id="pq" placeholder="Ketik nama, kode, atau kategori…"></label>
        <label class="field full"><span>Sparepart <b class="req">*</b></span><select name="refId" required size="7" class="listbox">${opts()}</select></label>
        <div class="grid-form">${field({ name: 'qty', label: 'Qty', type: 'number', min: 1 }, 1)}${field({ name: 'harga', label: 'Harga satuan (Rp)', type: 'number', step: 500, required: true, attrs: isAdmin() ? '' : 'readonly' })}</div>
        <div class="hint" id="stokInfo"></div>`,
      onOpen(form) {
        const info = () => {
          const p = partMap[form.refId.value];
          const el = $('#stokInfo', form);
          if (!p) { el.textContent = ''; return; }
          const kurang = (Number(p.stok) || 0) < (Number(form.qty.value) || 1);
          el.className = 'hint ' + (kurang ? 'warn' : 'ok');
          el.textContent = `Stok tersedia: ${num(p.stok)} ${p.satuan || ''}${kurang ? ' — stok tidak mencukupi!' : ''}`;
        };
        $('#pq', form).oninput = (e) => { form.refId.innerHTML = opts(e.target.value); info(); };
        form.refId.onchange = () => { const p = partMap[form.refId.value]; if (p) form.harga.value = p.hargaJual || 0; info(); };
        form.qty.oninput = info;
      },
      onSubmit: async (d) => {
        const p = partMap[d.refId];
        if (!p) { toast('Pilih sparepart', 'err'); return false; }
        const ex = o.items.find((i) => i.type === 'part' && i.refId === p.id && i.harga === d.harga && !itemDisc(o, i));
        if (ex) ex.qty += Math.max(1, d.qty || 1);
        else o.items.push({ uid: newUid(), type: 'part', refId: p.id, kode: p.kode || '', nama: p.nama, qty: Math.max(1, d.qty || 1), harga: d.harga });
        await persistItems(); audit('Tambah sparepart', orderLabel(o), `${p.nama} x${Math.max(1, d.qty || 1)} @ ${rp(d.harga)}`); draw(); toast('Sparepart ditambahkan');
      },
    });
  }

  function editInfo() {
    if (jual) {
      return modal({
        title: 'Ubah Pembeli',
        body: fieldsHTML([
          { name: 'customerNama', label: 'Nama pembeli', full: true, placeholder: 'Pembeli Umum' },
          { name: 'hp', label: 'No. WhatsApp (untuk kirim kuitansi)', type: 'tel', full: true },
          { name: 'catatan', label: 'Catatan', type: 'textarea', full: true },
        ], o),
        onSubmit: async (d) => {
          const patch = { customerNama: d.customerNama || 'Pembeli Umum', hp: d.hp, catatan: d.catatan };
          await db.update('orders', id, patch);
          audit('Ubah data pembeli', orderLabel(o), diffText(o, patch, ['customerNama', 'hp', 'catatan'], { customerNama: 'Nama', hp: 'HP', catatan: 'Catatan' }));
          Object.assign(o, patch); draw(); toast('Tersimpan');
        },
      });
    }
    modal({
      title: 'Ubah Info Servis',
      body: fieldsHTML([
        { name: 'km', label: 'Kilometer', type: 'number' },
        { name: 'estimasi', label: 'Estimasi selesai', type: 'datetime-local' },
        { name: 'keluhan', label: 'Keluhan / permintaan', type: 'textarea', full: true, required: true },
        { name: 'catatan', label: 'Catatan mekanik / internal', type: 'textarea', full: true, placeholder: 'Temuan saat pengecekan, rekomendasi servis berikutnya…' },
      ], { ...o, estimasi: toLocalInput(o.estimasi) }),
      onSubmit: async (d) => {
        const patch = { km: d.km, keluhan: d.keluhan, catatan: d.catatan, estimasi: d.estimasi ? new Date(d.estimasi).toISOString() : '' };
        await db.update('orders', id, patch);
        if (o.vehicleId && d.km) db.update('vehicles', o.vehicleId, { kmTerakhir: d.km }).catch(() => {});
        audit('Ubah info WO', orderLabel(o), diffText(o, patch, ['km', 'keluhan', 'catatan'], { km: 'KM', keluhan: 'Keluhan', catatan: 'Catatan' }));
        Object.assign(o, patch); draw(); toast('Info diperbarui');
      },
    });
  }

  function openPay() {
    if (!kasReady()) return;
    const total = calcTotal(o);
    const up = (n, s) => Math.ceil(n / s) * s;
    const quick = [...new Set([total, up(total, 10000), up(total, 50000), up(total, 100000)])].filter((v) => v > 0);
    modal({
      title: 'Terima Pembayaran', submit: 'Simpan — Lunas',
      body: `<div class="pay-total"><span>Total tagihan</span><strong>${rp(total)}</strong></div>
        <div class="grid-form">
          ${field({ name: 'metodeBayar', label: 'Metode pembayaran', type: 'select', options: ['Tunai', 'Transfer', 'QRIS', 'Debit'] })}
          ${field({ name: 'dibayar', label: 'Jumlah dibayar (Rp)', type: 'number', step: 500, required: true }, total)}
        </div>
        <div class="quick-cash">${quick.map((v) => `<button type="button" class="btn sm" data-cash="${v}">${rp(v)}</button>`).join('')}</div>
        <div class="pay-change">Kembalian <strong id="kembali">Rp 0</strong></div>`,
      onOpen(form) {
        const upd = () => ($('#kembali', form).textContent = rp(Math.max(0, (Number(form.dibayar.value) || 0) - total)));
        form.dibayar.oninput = upd;
        $$('[data-cash]', form).forEach((b) => (b.onclick = () => { form.dibayar.value = b.dataset.cash; upd(); }));
        form.metodeBayar.onchange = () => { if (form.metodeBayar.value !== 'Tunai') { form.dibayar.value = total; upd(); } };
        upd();
      },
      onSubmit: async (d) => {
        if (d.dibayar < total) { toast('Jumlah dibayar kurang dari total tagihan', 'err'); return false; }
        await deduct();
        const mk = mechanics.find((m) => m.id === o.mechanicId);
        await setStatus('lunas', { komisi: komisiSnapshot(o, mk), metodeBayar: d.metodeBayar, dibayar: d.dibayar, kembali: d.dibayar - total, paidAt: nowISO(), kasir: S.staff?.nama || S.user.email, stokDipotong: true });
        await ensureReceipt(o).catch((e) => console.error(e));
        if (!isJual(o) && o.vehicleId) db.update('vehicles', o.vehicleId, vehServisPatch(o)).catch(() => {});
        draw();
        audit('Terima pembayaran', orderLabel(o), `${rp(total)} · ${d.metodeBayar} · dibayar ${rp(d.dibayar)}`);
        toast('Pembayaran tersimpan — LUNAS');
        setTimeout(() => receiptModal(o, true), 60);
      },
    });
  }

  // Pantau permintaan diskon untuk transaksi ini (realtime). Bila diputuskan → muat ulang data.
  let firstWatch = true;
  S.unsub = db.watchQ('discountRequests', [['orderId', '==', id]], async (rows) => {
    const before = pending.map((p) => p.id).join();
    pending = rows.filter((r) => r.status === 'menunggu');
    const decided = rows.filter((r) => r.status !== 'menunggu' && r.keputusanAt && Date.now() - new Date(r.keputusanAt) < 60000);
    if (!firstWatch && before !== pending.map((p) => p.id).join()) {
      const fresh = await db.get('orders', id);
      if (fresh) { Object.assign(o, fresh); o.items ||= []; }
      const last = decided.sort((a, b) => (b.keputusanAt || '').localeCompare(a.keputusanAt || ''))[0];
      if (last) { beep(); toast(last.status === 'disetujui' ? `✓ Diskon ${rp(last.nilai)} disetujui` : `✗ Diskon ditolak${last.catatanKeputusan ? ': ' + last.catatanKeputusan : ''}`, last.status === 'disetujui' ? 'ok' : 'err'); }
    }
    firstWatch = false;
    if ($('.wo-grid') || !view.innerHTML.includes('wo-grid')) draw();
  }, () => { draw(); });
}

/* =========================================================
   PERSETUJUAN DISKON (Management & Admin)
   ========================================================= */
async function decideDiscount(req, approve, note = '') {
  const o = await db.get('orders', req.orderId);
  let status = approve ? 'disetujui' : 'ditolak';
  if (!o || !EDITABLE.concat('selesai').includes(o.status)) status = 'kedaluwarsa';
  if (status === 'disetujui') {
    const patch = {};
    if (req.itemUid) {
      const it = (o.items || []).find((i) => i.uid === req.itemUid);
      if (!it) status = 'kedaluwarsa';
      else patch.diskonItem = { ...(o.diskonItem || {}), [req.itemUid]: Math.min(Number(req.nilai) || 0, it.qty * it.harga) };
    } else patch.diskon = Number(req.nilai) || 0;
    if (status === 'disetujui') { patch.total = calcTotal({ ...o, ...patch }); await db.update('orders', o.id, patch); }
  }
  await db.update('discountRequests', req.id, { status, keputusanOleh: S.staff?.nama || '', keputusanUid: S.user.uid, keputusanAt: nowISO(), catatanKeputusan: note });
  audit(status === 'disetujui' ? 'Setujui diskon' : status === 'ditolak' ? 'Tolak diskon' : 'Diskon kedaluwarsa', req.label || req.orderNo, `${req.itemNama}: ${rp(req.nilai)} (${req.persen}%) · diajukan ${showName(req.requestedNama)}${note ? ' · ' + note : ''}`);
  return status;
}

/* =========================================================
   KAS HARIAN (buka & tutup kas laci kasir)
   - Kasir: buka kas (modal awal) → transaksi → tutup kas (hitung uang fisik, tanpa
     melihat angka "seharusnya") → setor ke Management.
   - Management/Admin: akses penuh — buka/tutup atas nama kasir, verifikasi setoran,
     buka ulang, ubah, hitung ulang, hapus.
   Uang seharusnya di laci = modal awal + penerimaan TUNAI − pengeluaran tunai dari laci.
   ========================================================= */
const PECAHAN = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
const KAS_ST = { buka: { label: 'Buka', cls: 's-kerja' }, tutup: { label: 'Menunggu verifikasi', cls: 's-antri' }, diverifikasi: { label: 'Terverifikasi', cls: 's-selesai' } };
const kasDay = (s) => dayKey(s?.openedAt || '');
const kasStale = (s) => s && kasDay(s) < today();
const jamTutup = () => (/^\d{1,2}:\d{2}$/.test(S.settings.jamTutupKas || '') ? S.settings.jamTutupKas : '17:00');

function kasBadge() {
  const b = $('#nav a[data-r="kas"] .badge');
  if (b) { b.textContent = S.kas ? (kasStale(S.kas) ? '!' : 'Buka') : 'Tutup'; b.hidden = false; b.classList.toggle('off', !S.kas); }
}
function startKasWatch() {
  S.kasWatch?.(); S.corWatch?.(); clearInterval(S.kasTimer);
  let first = true;
  S.kasWatch = db.watchQ('cashSessions', [['status', '==', 'buka']], (rows) => {
    S.kas = rows.sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''))[0] || null;
    kasBadge();
    if (first) { first = false; if (isKasir() && !S.kasPrompted) { S.kasPrompted = true; clearTimeout(S.kasPromptT); S.kasPromptT = setTimeout(() => kasPrompt(), 700); } }
    if (/^#(kas|dashboard)?$/.test(location.hash || '') && !$('.modal-wrap')) router();
  }, () => {});
  if (isKasir()) {
    S.kasTimer = setInterval(kasReminder, 60000);
    // Kasir: kabar keputusan koreksi dari Management
    let known = null;
    S.corWatch = db.watchQ('corrections', [['byUid', '==', S.user.uid]], (rows) => {
      if (known) rows.filter((r) => r.status !== 'menunggu' && known.get(r.id) === 'menunggu').forEach((r) => {
        beep(); toast(r.status === 'disetujui' ? `✓ Koreksi disetujui: ${r.label}` : `✗ Koreksi ditolak: ${r.label}${r.catatanKeputusan ? ' — ' + r.catatanKeputusan : ''}`, r.status === 'disetujui' ? 'ok' : 'err');
      });
      known = new Map(rows.map((r) => [r.id, r.status]));
    }, () => {});
  }
}

// Pop-up saat kasir masuk: buka kas / tutup kas kemarin
function kasPrompt(force = false) {
  if ($('.modal-wrap') && !force) return;
  if (S.kas && kasStale(S.kas)) {
    return modal({
      title: 'Kas belum ditutup', submit: 'Tutup kas sekarang',
      body: `<div class="kas-pop warn">${icon('alert')}<div><b>Kas tanggal ${fmtDate(kasDay(S.kas))} masih terbuka.</b><small>Tutup dulu kas tersebut sebelum memulai transaksi hari ini.</small></div></div>`,
      onSubmit: () => { setTimeout(() => openCloseKas(S.kas), 50); },
    });
  }
  if (!S.kas) openOpenKas(true);
}
let kasLastRemind = 0;
function kasReminder() {
  if (!S.kas || !isKasir()) return;
  const now = new Date(), [h, m] = jamTutup().split(':').map(Number);
  const due = kasStale(S.kas) || now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
  if (!due || Date.now() - kasLastRemind < 30 * 60000 || $('.modal-wrap')) return;
  kasLastRemind = Date.now();
  beep(); showSysNotif('Waktunya tutup kas', `Jam tutup kas ${jamTutup()}. Hitung uang di laci lalu tutup kas.`, 'kas-tutup', './index.html#kas');
  modal({
    title: 'Waktunya Tutup Kas', submit: 'Tutup kas sekarang',
    body: `<div class="kas-pop">${icon('clock')}<div><b>Sudah lewat jam tutup kas (${jamTutup()}).</b><small>Jika masih ada transaksi, pilih "Nanti" — pengingat muncul lagi 30 menit kemudian.</small></div></div>`,
    onSubmit: () => { setTimeout(() => openCloseKas(S.kas), 50); },
  });
}
// Dipanggil sebelum kasir menerima uang / mencatat pengeluaran tunai
function kasReady() {
  if (!isKasir()) return true;
  if (S.kas && !kasStale(S.kas)) return true;
  toast(S.kas ? 'Tutup dulu kas kemarin' : 'Buka kas dulu sebelum menerima pembayaran', 'err');
  kasPrompt(true);
  return false;
}

async function lastClosedKas() {
  const rows = await db.find('cashSessions', [['tanggal', '>=', addDays(today(), -14)]]).catch(() => []);
  return rows.filter((r) => r.status !== 'buka').sort((a, b) => (b.closedAt || '').localeCompare(a.closedAt || ''))[0] || null;
}

async function openOpenKas(fromPrompt = false) {
  if (S.kas) { toast('Kas sudah dibuka', 'err'); return; }
  const last = await lastClosedKas();
  const kasir = isAdmin() ? (await db.list('staff')).filter((s) => ['staf', 'admin'].includes(s.role)) : [];
  if ($('.modal [name=modalAwal]')) return;
  modal({
    title: 'Buka Kas', submit: 'Buka kas',
    body: `${fromPrompt ? `<div class="kas-pop">${icon('cash')}<div><b>Kas hari ini belum dibuka.</b><small>Hitung uang modal (kembalian) di laci, lalu buka kas agar bisa menerima pembayaran.</small></div></div>` : ''}
      ${last ? `<p class="muted small">Sisa laci dari penutupan terakhir (${fmtDT(last.closedAt)}): <b>${rp(last.sisaLaci)}</b></p>` : ''}`
      + fieldsHTML([
        { name: 'modalAwal', label: 'Uang modal di laci (Rp)', type: 'number', step: 500, required: true, full: true },
        ...(isAdmin() && kasir.length ? [{ name: 'atasNama', label: 'Kasir yang bertugas', type: 'select', full: true, options: [['', '— Saya sendiri —'], ...kasir.map((s) => [s.id, showName(s.nama)])] }] : []),
        { name: 'catatanBuka', label: 'Catatan (opsional)', full: true },
      ], { modalAwal: last ? Number(last.sisaLaci) || 0 : 0 }),
    onSubmit: async (d) => {
      if (S.kas) { toast('Kas sudah dibuka', 'err'); return; }
      const who = d.atasNama ? kasir.find((s) => s.id === d.atasNama) : null;
      const rec = { status: 'buka', tanggal: today(), modalAwal: d.modalAwal, openedAt: nowISO(), openedUid: S.user.uid, openedNama: S.staff?.nama || '',
        kasirUid: who?.id || S.user.uid, kasirNama: who ? who.nama : S.staff?.nama || '', catatanBuka: d.catatanBuka || '' };
      if (last && d.modalAwal !== Number(last.sisaLaci || 0)) rec.selisihBuka = d.modalAwal - Number(last.sisaLaci || 0);
      const id = await db.add('cashSessions', rec);
      S.kas = { id, ...rec }; kasBadge();
      audit('Buka kas', fmtDate(rec.tanggal), `Modal awal ${rp(d.modalAwal)}${who ? ' · kasir ' + who.nama : ''}${rec.selisihBuka ? ' · beda dengan sisa laci terakhir ' + rp(rec.selisihBuka) : ''}`);
      toast('Kas dibuka — ' + rp(d.modalAwal));
      if ((location.hash || '').match(/^#(kas|dashboard)?$/)) router();
    },
  });
}

async function kasSummary(s) {
  const a0 = s.openedAt, a1 = s.closedAt || nowISO();
  const [ords, exps] = await Promise.all([
    db.find('orders', [['paidAt', '>=', a0], ['paidAt', '<=', a1]]),
    db.find('expenses', [['dariKas', '==', true], ['kasId', '==', s.id]]),
  ]);
  const lunas = ords.filter((o) => o.status === 'lunas');
  const tunai = lunas.filter((o) => o.metodeBayar === 'Tunai');
  const nonTunai = {};
  lunas.filter((o) => o.metodeBayar !== 'Tunai').forEach((o) => { nonTunai[o.metodeBayar || '-'] = (nonTunai[o.metodeBayar || '-'] || 0) + (Number(o.total) || 0); });
  const keluar = exps.filter((e) => e.metode === 'Tunai');
  const masukTunai = sum(tunai, (o) => o.total), keluarTunai = sum(keluar, (e) => e.jumlah);
  return { masukTunai, nTunai: tunai.length, nonTunai, nTrx: lunas.length, keluarTunai, nKeluar: keluar.length, seharusnya: (Number(s.modalAwal) || 0) + masukTunai - keluarTunai, ords: lunas, exps: keluar };
}

const pecahanHTML = () => `<div class="pecahan">${PECAHAN.map((p) => `<label><span>${p >= 1000 ? num(p / 1000) + 'rb' : num(p)}</span><input type="number" min="0" step="1" inputmode="numeric" data-pc="${p}" placeholder="0"><b data-pt="${p}">0</b></label>`).join('')}</div>`;

async function openCloseKas(s) {
  if (!s) { toast('Tidak ada kas yang terbuka', 'err'); return; }
  const sm = isAdmin() ? await kasSummary(s) : null;
  modal({
    title: 'Tutup Kas — ' + fmtDate(kasDay(s)), submit: 'Tutup kas', wide: true,
    body: `<p class="muted small">Dibuka ${fmtDT(s.openedAt)} oleh ${esc(showName(s.openedNama))} · modal awal <b>${rp(s.modalAwal)}</b></p>
      ${sm ? `<div class="pl kas-exp"><div class="pl-row"><span>Modal awal</span><span>${rp(s.modalAwal)}</span></div>
        <div class="pl-row"><span>+ Penerimaan tunai (${sm.nTunai})</span><span>${rp(sm.masukTunai)}</span></div>
        <div class="pl-row minus"><span>− Pengeluaran tunai dari laci (${sm.nKeluar})</span><span>${rp(sm.keluarTunai)}</span></div>
        <div class="pl-row grand"><span>Seharusnya di laci</span><span>${rp(sm.seharusnya)}</span></div></div>`
        : `<div class="hint">${icon('alert')}<div>Hitung <b>semua uang di laci</b> per pecahan. Angka "seharusnya" akan muncul setelah kas ditutup.</div></div>`}
      <h4 class="sub-h">Hitung uang fisik</h4>${pecahanHTML()}`
      + fieldsHTML([
        { name: 'fisik', label: 'Total uang di laci (Rp)', type: 'number', step: 100, required: true },
        { name: 'setor', label: 'Disetor ke Management (Rp)', type: 'number', step: 500 },
        { name: 'catatanTutup', label: 'Catatan (opsional)', full: true, placeholder: 'mis. ada uang pecahan rusak' },
      ], { fisik: 0, setor: 0 })
      + `<div class="pay-change"><span>Sisa di laci (modal besok)</span><strong id="sisaL">Rp 0</strong></div>`,
    onOpen(form) {
      let manual = false;
      const upd = () => ($('#sisaL', form).textContent = rp(Math.max(0, (Number(form.fisik.value) || 0) - (Number(form.setor.value) || 0))));
      const calc = () => {
        let t = 0;
        $$('[data-pc]', form).forEach((i) => { const v = (Number(i.value) || 0) * Number(i.dataset.pc); t += v; $(`[data-pt="${i.dataset.pc}"]`, form).textContent = num(v); });
        if (!manual || t) { form.fisik.value = t; manual = false; }
        form.setor.value = Math.max(0, (Number(form.fisik.value) || 0) - (Number(s.modalAwal) || 0));
        upd();
      };
      $$('[data-pc]', form).forEach((i) => (i.oninput = calc));
      form.fisik.oninput = () => { manual = true; form.setor.value = Math.max(0, (Number(form.fisik.value) || 0) - (Number(s.modalAwal) || 0)); upd(); };
      form.setor.oninput = upd;
    },
    onSubmit: async (d, form) => {
      if (d.setor > d.fisik) { toast('Setoran melebihi uang di laci', 'err'); return false; }
      const fresh = await db.get('cashSessions', s.id);
      if (!fresh || fresh.status !== 'buka') { toast('Kas ini sudah ditutup', 'err'); return; }
      const closedAt = nowISO();
      const r = await kasSummary({ ...s, closedAt });
      const pecahan = {}; $$('[data-pc]', form).forEach((i) => { if (Number(i.value)) pecahan[i.dataset.pc] = Number(i.value); });
      const patch = { status: 'tutup', closedAt, closedUid: S.user.uid, closedNama: S.staff?.nama || '', fisik: d.fisik, pecahan, setor: d.setor || 0, sisaLaci: d.fisik - (d.setor || 0),
        catatanTutup: d.catatanTutup || '', masukTunai: r.masukTunai, nonTunai: r.nonTunai, nTrx: r.nTrx, keluarTunai: r.keluarTunai, seharusnya: r.seharusnya, selisih: d.fisik - r.seharusnya };
      await db.update('cashSessions', s.id, patch);
      S.kas = null; kasBadge();
      audit('Tutup kas', fmtDate(kasDay(s)), `Fisik ${rp(d.fisik)} · seharusnya ${rp(r.seharusnya)} · selisih ${rp(patch.selisih)} · setor ${rp(patch.setor)}`);
      setTimeout(() => kasResult({ ...s, ...patch }), 60);
    },
  });
}

function kasResult(s) {
  const sel = Number(s.selisih) || 0;
  modal({
    title: 'Kas Ditutup', submit: sel ? 'Kirim penjelasan' : 'Selesai', hideSubmit: !sel,
    body: `<div class="kas-res ${sel === 0 ? 'ok' : sel > 0 ? 'lebih' : 'kurang'}">
        <span>${sel === 0 ? 'Kas COCOK' : sel > 0 ? 'Kas LEBIH' : 'Kas KURANG'}</span><strong>${sel ? (sel > 0 ? '+ ' : '− ') + rp(Math.abs(sel)) : rp(0)}</strong></div>
      <div class="pl">
        <div class="pl-row"><span>Seharusnya di laci</span><span>${rp(s.seharusnya)}</span></div>
        <div class="pl-row"><span>Uang fisik</span><span>${rp(s.fisik)}</span></div>
        <div class="pl-row"><span>Disetor ke Management</span><span>${rp(s.setor)}</span></div>
        <div class="pl-row sub"><span>Sisa di laci (modal besok)</span><span>${rp(s.sisaLaci)}</span></div>
      </div>
      ${sel ? fieldsHTML([{ name: 'catatanSelisih', label: 'Penjelasan selisih (dikirim ke Management)', type: 'textarea', rows: 2, full: true, required: true }]) : '<p class="muted small">Serahkan setoran ke Management. Management akan memverifikasi.</p>'}`,
    onSubmit: async (d) => { await db.update('cashSessions', s.id, { catatanSelisih: d.catatanSelisih }); toast('Penjelasan terkirim'); },
    onClose: () => { if ((location.hash || '').match(/^#(kas|dashboard)?$/)) router(); },
  });
}

async function kasExcel(rows, from, to) {
  const sheets = [{ name: 'Kas Harian', title: 'REKAP KAS HARIAN', subtitle: `${fmtDate(from)} – ${fmtDate(to)}`,
    columns: [{ label: 'Tanggal', width: 13 }, { label: 'Kasir', width: 16 }, { label: 'Buka', width: 16 }, { label: 'Tutup', width: 16 }, { label: 'Modal Awal', width: 14, type: 'money' }, { label: 'Tunai Masuk', width: 14, type: 'money' }, { label: 'Tunai Keluar', width: 14, type: 'money' }, { label: 'Seharusnya', width: 14, type: 'money' }, { label: 'Fisik', width: 14, type: 'money' }, { label: 'Selisih', width: 12, type: 'money' }, { label: 'Setor', width: 14, type: 'money' }, { label: 'Status', width: 16 }, { label: 'Catatan', width: 34 }],
    rows: rows.map((s) => [fmtDate(kasDay(s)), showName(s.kasirNama || s.openedNama), fmtDT(s.openedAt), s.closedAt ? fmtDT(s.closedAt) : '-', Number(s.modalAwal) || 0, Number(s.masukTunai) || 0, Number(s.keluarTunai) || 0, Number(s.seharusnya) || 0, Number(s.fisik) || 0, Number(s.selisih) || 0, Number(s.setor) || 0, KAS_ST[s.status]?.label || s.status, [s.catatanTutup, s.catatanSelisih, s.catatanVerif].filter(Boolean).join(' · ')]),
    totals: ['TOTAL', '', '', '', '', 'SUM', 'SUM', '', '', 'SUM', 'SUM', '', ''] }];
  download(`Kas-Harian-${from}_${to}.xlsx`, await buildXlsx(sheets));
}

async function verifyKas(s) {
  modal({
    title: 'Verifikasi Kas — ' + fmtDate(kasDay(s)), submit: 'Verifikasi',
    body: `<div class="kas-res ${!s.selisih ? 'ok' : s.selisih > 0 ? 'lebih' : 'kurang'}"><span>Selisih</span><strong>${rp(s.selisih)}</strong></div>
      ${s.catatanSelisih ? `<p class="appr-why">“${esc(s.catatanSelisih)}”</p>` : ''}`
      + fieldsHTML([
        { name: 'setorDiterima', label: 'Setoran yang Anda terima (Rp)', type: 'number', step: 500, required: true, full: true },
        { name: 'catatanVerif', label: 'Catatan Management', full: true },
      ], { setorDiterima: s.setor }),
    onSubmit: async (d) => {
      await db.update('cashSessions', s.id, { status: 'diverifikasi', setorDiterima: d.setorDiterima, catatanVerif: d.catatanVerif, verifiedAt: nowISO(), verifiedBy: S.staff?.nama || '' });
      audit('Verifikasi kas', fmtDate(kasDay(s)), `Setoran diterima ${rp(d.setorDiterima)} (dilaporkan ${rp(s.setor)}) · selisih kas ${rp(s.selisih)}${d.catatanVerif ? ' · ' + d.catatanVerif : ''}`);
      toast('Kas terverifikasi'); router();
    },
  });
}

async function reopenKas(s) {
  if (S.kas) { toast('Masih ada kas lain yang terbuka. Tutup dulu.', 'err'); return false; }
  await db.update('cashSessions', s.id, { status: 'buka' });
  await db.unset('cashSessions', s.id, ['closedAt', 'closedUid', 'closedNama', 'fisik', 'pecahan', 'setor', 'sisaLaci', 'seharusnya', 'selisih', 'masukTunai', 'keluarTunai', 'nonTunai', 'nTrx', 'catatanSelisih', 'verifiedAt', 'verifiedBy', 'setorDiterima', 'catatanVerif']);
  return true;
}

async function pageKas() {
  setTitle('Kas Harian', isAdmin() ? '<span class="live"><i></i>Live</span>' : '');
  const s = S.kas;
  const sm = s ? await kasSummary(s) : null;
  const top = s ? `
    <section class="card kas-now open">
      <div class="kas-head"><span class="kas-dot"></span><div><b>KAS BUKA${kasStale(s) ? ' — BELUM DITUTUP SEJAK ' + fmtDate(kasDay(s)).toUpperCase() : ''}</b>
        <small>Sejak ${fmtDT(s.openedAt)} · ${esc(showName(s.kasirNama || s.openedNama))} · modal awal ${rp(s.modalAwal)}</small></div></div>
      <div class="kpis">
        ${kpi('Transaksi lunas', num(sm.nTrx), 'cash', `${sm.nTunai} tunai`)}
        ${isAdmin() ? kpi('Tunai masuk', rp(sm.masukTunai), 'check') : ''}
        ${kpi('Non-tunai', rp(sum(Object.values(sm.nonTunai), (v) => v)), 'receipt', Object.keys(sm.nonTunai).join(', ') || '-')}
        ${kpi('Keluar dari laci', rp(sm.keluarTunai), 'wallet', `${sm.nKeluar} pengeluaran`)}
        ${isAdmin() ? kpi('Seharusnya di laci', rp(sm.seharusnya), 'shield', 'modal + tunai masuk − keluar', true) : ''}
      </div>
      <div class="btn-row wrap"><button class="btn primary" id="kClose">${icon('shield')}Tutup Kas</button></div>
    </section>` : `
    <section class="card kas-now">
      <div class="kas-head"><span class="kas-dot off"></span><div><b>KAS TUTUP</b><small>Buka kas untuk mulai menerima pembayaran${isKasir() ? '' : ' (wajib untuk kasir)'}.</small></div></div>
      <div class="btn-row"><button class="btn primary" id="kOpen">${icon('cash')}Buka Kas</button></div>
    </section>`;
  view.innerHTML = top + (isAdmin() ? periodPicker('7') : '') + '<div id="kHist"></div>' + (isAdmin() ? '' : '<div id="kCor"></div>');
  $('#kOpen') && ($('#kOpen').onclick = () => openOpenKas());
  $('#kClose') && ($('#kClose').onclick = () => openCloseKas(S.kas));

  let rows = [];
  const draw = async () => {
    const from = isAdmin() ? $('#dFrom').value : addDays(today(), -13), to = isAdmin() ? $('#dTo').value : today();
    try { rows = await db.find('cashSessions', [['tanggal', '>=', from], ['tanggal', '<=', to]]); }
    catch (e) { $('#kHist').innerHTML = errHTML(e); return; }
    rows = rows.filter((r) => r.status !== 'buka').sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''));
    if (!isAdmin()) rows = rows.filter((r) => r.kasirUid === S.user.uid || r.openedUid === S.user.uid || r.closedUid === S.user.uid);
    const pend = isAdmin() ? [] : await db.find('corrections', [['byUid', '==', S.user.uid], ['target', '==', 'kas'], ['status', '==', 'menunggu']]).catch(() => []);
    const selTag = (v) => `<b class="${!v ? '' : v > 0 ? 'pos' : 'neg'}">${v > 0 ? '+' : ''}${rp(v)}</b>`;
    $('#kHist').innerHTML = `${isAdmin() ? `<div class="kpis">
        ${kpi('Total disetor', rp(sum(rows, (r) => r.setor)), 'cash', `${rows.length} penutupan`, true)}
        ${kpi('Total selisih', rp(sum(rows, (r) => r.selisih)), 'alert', `${rows.filter((r) => r.selisih).length} hari tidak cocok`)}
        ${kpi('Menunggu verifikasi', num(rows.filter((r) => r.status === 'tutup').length), 'clock')}
        ${kpi('Tunai masuk', rp(sum(rows, (r) => r.masukTunai)), 'check')}
      </div>` : ''}
      <section class="card flush"><div class="card-head pad"><h2>${isAdmin() ? 'Riwayat Kas' : 'Riwayat Kas Saya (14 hari)'}</h2>
        ${isAdmin() && rows.length ? `<button class="btn sm" id="kXls">${icon('download')}Excel</button>` : ''}</div>
      ${rows.length ? table([
        { label: 'Tanggal', render: (r) => `<b>${fmtDate(kasDay(r))}</b><div class="muted small">${esc(showName(r.kasirNama || r.openedNama))}</div>` },
        { label: 'Buka–Tutup', render: (r) => `<span class="small">${fmtDT(r.openedAt).split(' ').pop()} – ${r.closedAt ? fmtDT(r.closedAt).split(' ').pop() : '-'}</span>` },
        ...(isAdmin() ? [{ label: 'Seharusnya', cls: 'r', render: (r) => rp(r.seharusnya) }] : []),
        { label: 'Fisik', cls: 'r', render: (r) => rp(r.fisik) },
        { label: 'Selisih', cls: 'r', render: (r) => selTag(r.selisih) },
        { label: 'Setor', cls: 'r', render: (r) => rp(r.setor) + (r.setorDiterima !== undefined && r.setorDiterima !== r.setor ? `<div class="muted small">diterima ${rp(r.setorDiterima)}</div>` : '') },
        { label: 'Status', render: (r) => chip(r.status, KAS_ST) },
        { label: '', cls: 'r nowrap', render: (r) => isAdmin()
          ? `${r.status === 'tutup' ? `<button class="btn sm ok" data-kv="${r.id}">${icon('check')}Verifikasi</button>` : ''}<button class="icon-btn" data-kd="${r.id}" title="Rincian">${icon('receipt')}</button><button class="icon-btn" data-ke="${r.id}" title="Ubah">${icon('edit')}</button><button class="icon-btn" data-kr="${r.id}" title="Buka ulang">${icon('undo')}</button><button class="icon-btn" data-kx="${r.id}" title="Hapus">${icon('trash')}</button>`
          : r.status === 'tutup' ? (pend.some((p) => p.targetId === r.id) ? '<span class="chip s-antri">Koreksi menunggu</span>' : `<button class="btn sm" data-kk="${r.id}">${icon('edit')}Ajukan koreksi</button>`) : '' },
      ], rows) : empty('Belum ada riwayat kas.')}</section>`;
    $('#kXls') && ($('#kXls').onclick = () => kasExcel(rows, from, to));
  };
  $('#kHist').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const id = b.dataset.kv || b.dataset.kd || b.dataset.ke || b.dataset.kr || b.dataset.kx || b.dataset.kk;
    const r = rows.find((x) => x.id === id); if (!r) return;
    if (b.dataset.kv) verifyKas(r);
    if (b.dataset.kd) {
      const d = await kasSummary(r);
      modal({ title: 'Rincian Kas — ' + fmtDate(kasDay(r)), hideSubmit: true, wide: true,
        body: `<div class="pl"><div class="pl-row"><span>Modal awal</span><span>${rp(r.modalAwal)}</span></div>
          <div class="pl-row"><span>+ Tunai masuk (${d.nTunai})</span><span>${rp(d.masukTunai)}</span></div>
          <div class="pl-row minus"><span>− Keluar dari laci (${d.nKeluar})</span><span>${rp(d.keluarTunai)}</span></div>
          <div class="pl-row sub"><span>Seharusnya (hitung ulang sekarang)</span><span>${rp(d.seharusnya)}</span></div>
          <div class="pl-row"><span>Fisik dilaporkan</span><span>${rp(r.fisik)}</span></div>
          ${Object.entries(d.nonTunai).map(([k, v]) => `<div class="pl-row"><span>${esc(k)} (tidak masuk laci)</span><span>${rp(v)}</span></div>`).join('')}</div>
          ${d.seharusnya !== r.seharusnya ? `<div class="hint">${icon('alert')}<div>Angka berubah sejak kas ditutup (ada transaksi yang dikoreksi). Tekan <i>Ubah</i> → simpan untuk memperbarui.</div></div>` : ''}
          ${r.pecahan && Object.keys(r.pecahan).length ? `<h4 class="sub-h">Pecahan</h4><p class="small">${Object.entries(r.pecahan).sort((a, b) => b[0] - a[0]).map(([p, n]) => `${rp(+p)} × ${n}`).join(' · ')}</p>` : ''}
          <h4 class="sub-h">Penerimaan tunai</h4>${d.ords.filter((o) => o.metodeBayar === 'Tunai').map((o) => `<div class="pl-row"><span>${fmtDT(o.paidAt).split(' ').pop()} · ${esc(orderLabel(o))}</span><span>${rp(o.total)}</span></div>`).join('') || '<p class="muted small">-</p>'}
          <h4 class="sub-h">Pengeluaran dari laci</h4>${d.exps.map((x) => `<div class="pl-row"><span>${esc(x.kategori)} · ${esc(x.keterangan || '')}</span><span>${rp(x.jumlah)}</span></div>`).join('') || '<p class="muted small">-</p>'}
          ${[r.catatanBuka && 'Buka: ' + r.catatanBuka, r.catatanTutup && 'Tutup: ' + r.catatanTutup, r.catatanSelisih && 'Selisih: ' + r.catatanSelisih, r.catatanVerif && 'Management: ' + r.catatanVerif].filter(Boolean).map((t) => `<p class="appr-why">${esc(t)}</p>`).join('')}` });
    }
    if (b.dataset.ke) modal({
      title: 'Ubah Data Kas — ' + fmtDate(kasDay(r)), submit: 'Simpan',
      body: fieldsHTML([
        { name: 'modalAwal', label: 'Modal awal', type: 'number', step: 500 },
        { name: 'fisik', label: 'Uang fisik', type: 'number', step: 100 },
        { name: 'setor', label: 'Disetor', type: 'number', step: 500 },
        { name: 'catatanVerif', label: 'Catatan Management', full: true },
      ], r) + '<p class="muted small">Angka "seharusnya" & selisih dihitung ulang otomatis dari transaksi.</p>',
      onSubmit: async (d) => {
        const sm2 = await kasSummary({ ...r, modalAwal: d.modalAwal });
        const patch = { ...d, sisaLaci: d.fisik - d.setor, masukTunai: sm2.masukTunai, keluarTunai: sm2.keluarTunai, nonTunai: sm2.nonTunai, nTrx: sm2.nTrx, seharusnya: sm2.seharusnya, selisih: d.fisik - sm2.seharusnya };
        await db.update('cashSessions', r.id, patch);
        audit('Ubah data kas', fmtDate(kasDay(r)), diffText(r, patch, ['modalAwal', 'fisik', 'setor', 'selisih']));
        toast('Data kas diperbarui'); draw();
      },
    });
    if (b.dataset.kr && (await confirmBox(`Buka ulang kas ${fmtDate(kasDay(r))}? Kasir bisa menghitung & menutup ulang.`, 'Buka ulang'))) {
      if (await reopenKas(r)) { audit('Buka ulang kas', fmtDate(kasDay(r))); toast('Kas dibuka ulang'); }
    }
    if (b.dataset.kx && (await confirmDelete(`Hapus catatan kas ${fmtDate(kasDay(r))}? Transaksi tidak ikut terhapus.`))) {
      await db.remove('cashSessions', r.id); audit('Hapus catatan kas', fmtDate(kasDay(r)), `Fisik ${rp(r.fisik)} · setor ${rp(r.setor)}`); toast('Dihapus'); draw();
    }
    if (b.dataset.kk) correctionModal({ target: 'kas', targetId: r.id, label: 'Kas ' + fmtDate(kasDay(r)), jenisOpts: [['bukaUlang', 'Salah hitung — buka ulang kas agar bisa dihitung & ditutup lagi']], before: { fisik: r.fisik, setor: r.setor }, done: draw });
  };
  if (isAdmin()) bindPeriod(draw);
  await draw();
  if (!isAdmin()) myCorrections($('#kCor'));
}

/* =========================================================
   KOREKSI SALAH INPUT (kasir ajukan → Management setujui → otomatis diterapkan)
   ========================================================= */
const COR_ST = { menunggu: { label: 'Menunggu', cls: 's-antri' }, disetujui: { label: 'Disetujui', cls: 's-selesai' }, ditolak: { label: 'Ditolak', cls: 's-batal' }, kedaluwarsa: { label: 'Kedaluwarsa', cls: 's-lunas' } };

function correctionModal({ target, targetId, label, jenisOpts, before = {}, fields = [], done }) {
  modal({
    title: 'Ajukan Koreksi', submit: 'Kirim ke Management',
    body: `<p><b>${esc(label)}</b></p>` + fieldsHTML([
      { name: 'jenis', label: 'Jenis koreksi', type: 'select', full: true, options: jenisOpts },
      ...fields,
      { name: 'alasan', label: 'Alasan / apa yang salah', type: 'textarea', rows: 2, full: true, required: true, placeholder: 'Jelaskan kesalahannya agar Management mudah memeriksa' },
    ], before) + '<p class="muted small">Data belum berubah sampai Management menyetujui. Anda akan mendapat notifikasi keputusan.</p>',
    onOpen(form) {
      const sync = () => $$('[data-only]', form).forEach((el) => (el.closest('.field').hidden = !el.dataset.only.split(',').includes(form.jenis.value)));
      fields.forEach((f) => f.only && form[f.name] && (form[f.name].dataset.only = f.only));
      form.jenis.onchange = sync; sync();
    },
    onSubmit: async (d) => {
      const dup = await db.find('corrections', [['byUid', '==', S.user.uid], ['targetId', '==', targetId], ['status', '==', 'menunggu']]).catch(() => []);
      if (dup.length) { toast('Masih ada koreksi yang menunggu untuk data ini', 'err'); return false; }
      const after = {};
      fields.forEach((f) => { if (!f.only || f.only.split(',').includes(d.jenis)) after[f.name] = d[f.name]; });
      const jl = jenisOpts.find((j) => j[0] === d.jenis)?.[1] || d.jenis;
      await db.add('corrections', { target, targetId, label, jenis: d.jenis, jenisLabel: jl, before, after, alasan: d.alasan, status: 'menunggu', byUid: S.user.uid, byNama: S.staff?.nama || '' });
      audit('Ajukan koreksi', label, `${jl} · ${d.alasan}`);
      toast('Koreksi dikirim ke Management'); done?.();
    },
  });
}

function orderCorrection(o, done) {
  correctionModal({
    target: 'order', targetId: o.id, label: `${orderLabel(o)} · ${rp(o.total)}`,
    jenisOpts: [['metode', 'Salah metode bayar (mis. tercatat Tunai padahal Transfer)'], ['unpay', 'Salah item / harga / jumlah — batalkan pembayaran agar bisa diperbaiki']],
    before: { metodeBayar: o.metodeBayar, total: o.total },
    fields: [{ name: 'metodeBayar', label: 'Metode yang benar', type: 'select', options: ['Tunai', 'Transfer', 'QRIS', 'Debit'], only: 'metode' }],
    done,
  });
}

function expenseCorrection(e, done) {
  correctionModal({
    target: 'expense', targetId: e.id, label: `${e.kategori} · ${rp(e.jumlah)} · ${fmtDate(e.tanggal)}`,
    jenisOpts: [['ubah', 'Ubah data (jumlah / tanggal / metode / keterangan salah)'], ['hapus', 'Hapus — tercatat dobel / tidak jadi']],
    before: { tanggal: e.tanggal, jumlah: e.jumlah, metode: e.metode, keterangan: e.keterangan },
    fields: [
      { name: 'tanggal', label: 'Tanggal', type: 'date', only: 'ubah' },
      { name: 'jumlah', label: 'Jumlah benar (Rp)', type: 'number', step: 500, only: 'ubah' },
      { name: 'metode', label: 'Dibayar dengan', type: 'select', options: ['Tunai', 'Transfer', 'QRIS', 'Debit'], only: 'ubah' },
      { name: 'keterangan', label: 'Keterangan', full: true, only: 'ubah' },
    ],
    done,
  });
}

const corDetail = (c) => {
  const L = { metodeBayar: 'Metode', total: 'Total', tanggal: 'Tanggal', jumlah: 'Jumlah', metode: 'Metode', keterangan: 'Keterangan', fisik: 'Fisik', setor: 'Setor' };
  const v = (k, x) => (['total', 'jumlah', 'fisik', 'setor'].includes(k) ? rp(x) : k === 'tanggal' ? fmtDate(x) : esc(x ?? '-'));
  return Object.keys(c.after || {}).filter((k) => String(c.after[k]) !== String(c.before?.[k])).map((k) => `${L[k] || k}: ${v(k, c.before?.[k])} → <b>${v(k, c.after[k])}</b>`).join('<br>');
};

async function applyCorrection(c, approve, note = '') {
  let status = approve ? 'disetujui' : 'ditolak', hasil = '';
  if (approve) {
    if (c.target === 'order') {
      const o = await db.get('orders', c.targetId);
      if (!o || o.status !== 'lunas') status = 'kedaluwarsa';
      else if (c.jenis === 'metode') {
        await db.update('orders', o.id, { metodeBayar: c.after.metodeBayar });
        o.metodeBayar = c.after.metodeBayar;
        if (o.receiptId) await ensureReceipt(o).catch(() => {});
        hasil = `Metode ${c.before.metodeBayar} → ${c.after.metodeBayar}`;
      } else if (c.jenis === 'unpay') {
        if (o.receiptId) await db.remove('receipts', o.receiptId).catch(() => {});
        const patch = { status: isJual(o) ? 'draft' : 'selesai', paidAt: '', dibayar: 0, kembali: 0, metodeBayar: '', kasir: '', receiptId: '' };
        if (isJual(o) && o.stokDipotong) {
          for (const it of (o.items || []).filter((i) => i.type === 'part' && i.refId)) await db.adjustStock(it.refId, it.qty);
          patch.stokDipotong = false;
        }
        const k = orderKeys({ ...o, ...patch }); patch.aktif = k.aktif; patch.bulanBayar = k.bulanBayar;
        await db.update('orders', o.id, patch);
        hasil = 'Pembayaran dibatalkan — transaksi bisa diperbaiki lalu dibayar ulang';
      }
    } else if (c.target === 'expense') {
      const e = await db.get('expenses', c.targetId);
      if (!e) status = 'kedaluwarsa';
      else if (c.jenis === 'hapus') { await db.remove('expenses', e.id); hasil = 'Pengeluaran dihapus'; }
      else { await db.update('expenses', e.id, c.after); hasil = 'Pengeluaran diperbarui'; }
    } else if (c.target === 'kas') {
      const s = await db.get('cashSessions', c.targetId);
      if (!s || s.status !== 'tutup') status = 'kedaluwarsa';
      else if (!(await reopenKas(s))) throw new Error('Masih ada kas lain yang terbuka. Tutup dulu, lalu setujui lagi.');
      else hasil = 'Kas dibuka ulang';
    }
  }
  await db.update('corrections', c.id, { status, keputusanOleh: S.staff?.nama || '', keputusanAt: nowISO(), catatanKeputusan: note, hasil });
  audit(status === 'disetujui' ? 'Setujui koreksi' : status === 'ditolak' ? 'Tolak koreksi' : 'Koreksi kedaluwarsa', c.label, `${c.jenisLabel} · diajukan ${showName(c.byNama)} · ${c.alasan}${note ? ' · ' + note : ''}`);
  return status;
}

async function myCorrections(box) {
  if (!box) return;
  const rows = (await db.find('corrections', [['byUid', '==', S.user.uid]]).catch(() => [])).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 20);
  box.innerHTML = `<section class="card flush"><div class="card-head pad"><h2>Pengajuan Koreksi Saya</h2></div>
    ${rows.length ? table([
      { label: 'Data', render: (c) => `<b>${esc(c.label)}</b><div class="muted small">${esc(c.jenisLabel)}</div>${corDetail(c) ? `<div class="small">${corDetail(c)}</div>` : ''}` },
      { label: 'Diajukan', render: (c) => `<span class="small">${fmtDT(c.createdAt)}</span>` },
      { label: 'Status', render: (c) => chip(c.status, COR_ST) + (c.catatanKeputusan ? `<div class="muted small">${esc(c.catatanKeputusan)}</div>` : '') },
    ], rows) : '<p class="muted small pad">Belum ada pengajuan. Salah input? Buka transaksi / pengeluaran / riwayat kas lalu tekan <b>Ajukan koreksi</b>.</p>'}</section>`;
}

/* =========================================================
   PERSETUJUAN (Management & Admin): diskon, koreksi, verifikasi kas
   ========================================================= */
function startApprovalWatch() {
  S.apprWatch?.();
  const st = { d: [], c: [], k: [] }, known = { d: null, c: null, k: null };
  const upd = () => setBadge('persetujuan', st.d.length + st.c.length + st.k.length);
  const fresh = (key, rows) => { const f = known[key] ? rows.filter((r) => !known[key].has(r.id)) : []; known[key] = new Set(rows.map((r) => r.id)); return f; };
  const ring = (title, body, tag) => { beep(); toast('🔔 ' + title); showSysNotif(title, body, tag, './index.html#persetujuan'); };
  const u1 = db.watchQ('discountRequests', [['status', '==', 'menunggu']], (rows) => {
    st.d = rows; upd();
    const f = fresh('d', rows);
    if (f.length) ring(f.length > 1 ? `${f.length} permintaan diskon` : `Permintaan diskon dari ${showName(f[0].requestedNama)}`, `${f[0].itemNama}: − ${rp(f[0].nilai)} · ${f[0].label || f[0].orderNo} — "${f[0].alasan || ''}"`, 'diskon-' + f[0].id);
  }, () => {});
  const u2 = db.watchQ('corrections', [['status', '==', 'menunggu']], (rows) => {
    st.c = rows; upd();
    const f = fresh('c', rows);
    if (f.length) ring(f.length > 1 ? `${f.length} permintaan koreksi` : `Koreksi dari ${showName(f[0].byNama)}`, `${f[0].label} — ${f[0].jenisLabel}`, 'koreksi-' + f[0].id);
  }, () => {});
  const u3 = db.watchQ('cashSessions', [['status', '==', 'tutup']], (rows) => {
    st.k = rows; upd();
    const f = fresh('k', rows);
    if (f.length) ring(`Kas ditutup oleh ${showName(f[0].closedNama)}`, `Fisik ${rp(f[0].fisik)} · selisih ${rp(f[0].selisih)} · setor ${rp(f[0].setor)}`, 'kas-' + f[0].id);
  }, () => {});
  S.apprWatch = () => { u1?.(); u2?.(); u3?.(); };
}

async function pageApprovals() {
  if (!isAdmin()) { setTitle('Persetujuan'); view.innerHTML = empty('Halaman ini khusus Management.'); return; }
  setTitle('Persetujuan', '<span class="live"><i></i>Live</span>');
  let tab = 'menunggu', hist = [], histKey = '';
  const W = { d: [], c: [], k: [] };
  view.innerHTML = `<div class="tabs" id="tabs"></div><div id="per" hidden>${periodPicker('today')}</div><div id="list" class="appr-list"></div>`;
  const dCard = (r) => `<article class="card appr ${r.status}">
      <div class="appr-top"><div><span class="tag">Diskon</span> <b>${esc(r.itemNama)}</b><small>${esc(r.label || r.orderNo)} · ${r.jenisTransaksi === 'jual' ? 'Penjualan langsung' : 'Servis'}</small></div>
        <div class="appr-amt"><b>− ${rp(r.nilai)}</b><small>${num(r.persen)}% dari ${rp(r.dasar)}</small></div></div>
      <p class="appr-why">“${esc(r.alasan || '-')}”</p>
      <div class="muted small">Diajukan ${esc(showName(r.requestedNama))} · ${fmtDT(r.createdAt)} (${timeAgo(r.createdAt)})${r.keputusanAt ? ` · ${r.status} oleh ${esc(showName(r.keputusanOleh))} ${fmtDT(r.keputusanAt)}` : ''}</div>
      <div class="btn-row wrap">
        ${r.status === 'menunggu' ? `<button class="btn sm ok" data-ap="d:${r.id}">${icon('check')}Setujui</button><button class="btn sm ghost danger" data-rj="d:${r.id}">${icon('x')}Tolak</button>` : chip(r.status, COR_ST)}
        <a class="btn sm ghost" href="#order/${r.orderId}">Lihat transaksi</a></div></article>`;
  const cCard = (c) => `<article class="card appr ${c.status}">
      <div class="appr-top"><div><span class="tag part">Koreksi</span> <b>${esc(c.label)}</b><small>${esc(c.jenisLabel)}</small></div></div>
      ${corDetail(c) ? `<div class="small cor-diff">${corDetail(c)}</div>` : ''}
      <p class="appr-why">“${esc(c.alasan || '-')}”</p>
      <div class="muted small">Diajukan ${esc(showName(c.byNama))} · ${fmtDT(c.createdAt)} (${timeAgo(c.createdAt)})${c.keputusanAt ? ` · ${c.status} oleh ${esc(showName(c.keputusanOleh))}${c.hasil ? ' — ' + esc(c.hasil) : ''}` : ''}</div>
      <div class="btn-row wrap">
        ${c.status === 'menunggu' ? `<button class="btn sm ok" data-ap="c:${c.id}">${icon('check')}Setujui & terapkan</button><button class="btn sm ghost danger" data-rj="c:${c.id}">${icon('x')}Tolak</button>` : chip(c.status, COR_ST)}
        ${c.target === 'order' ? `<a class="btn sm ghost" href="#order/${c.targetId}">Lihat transaksi</a>` : c.target === 'kas' ? '<a class="btn sm ghost" href="#kas">Kas Harian</a>' : '<a class="btn sm ghost" href="#pengeluaran">Pengeluaran</a>'}</div></article>`;
  const kCard = (s) => `<article class="card appr menunggu">
      <div class="appr-top"><div><span class="tag">Tutup kas</span> <b>${fmtDate(kasDay(s))} · ${esc(showName(s.closedNama))}</b><small>Fisik ${rp(s.fisik)} · seharusnya ${rp(s.seharusnya)}</small></div>
        <div class="appr-amt"><b class="${!s.selisih ? '' : s.selisih > 0 ? 'pos' : 'neg'}">${s.selisih > 0 ? '+' : ''}${rp(s.selisih)}</b><small>setor ${rp(s.setor)}</small></div></div>
      ${s.catatanSelisih ? `<p class="appr-why">“${esc(s.catatanSelisih)}”</p>` : ''}
      <div class="muted small">Ditutup ${fmtDT(s.closedAt)} (${timeAgo(s.closedAt)})</div>
      <div class="btn-row wrap"><button class="btn sm ok" data-ap="k:${s.id}">${icon('check')}Verifikasi setoran</button><a class="btn sm ghost" href="#kas">Kas Harian</a></div></article>`;
  const draw = async () => {
    const n = W.d.length + W.c.length + W.k.length;
    $('#tabs').innerHTML = `<button data-tab="menunggu" class="${tab === 'menunggu' ? 'on' : ''}">Menunggu<span>${n}</span></button><button data-tab="riwayat" class="${tab === 'riwayat' ? 'on' : ''}">Riwayat</button>`;
    $('#per').hidden = tab !== 'riwayat';
    let html = '';
    if (tab === 'menunggu') {
      const all = [...W.k.map((x) => ['k', x, x.closedAt]), ...W.c.map((x) => ['c', x, x.createdAt]), ...W.d.map((x) => ['d', x, x.createdAt])].sort((a, b) => (b[2] || '').localeCompare(a[2] || ''));
      html = all.map(([t, x]) => (t === 'k' ? kCard(x) : t === 'c' ? cCard(x) : dCard(x))).join('') || empty('Tidak ada yang menunggu persetujuan.');
    } else {
      const from = $('#dFrom').value, to = $('#dTo').value;
      if (histKey !== from + to) {
        try {
          const [a0, a1] = rangeISO(from, to);
          const [d, c] = await Promise.all([db.find('discountRequests', [['createdAt', '>=', a0], ['createdAt', '<=', a1]]), db.find('corrections', [['createdAt', '>=', a0], ['createdAt', '<=', a1]])]);
          hist = [...d.map((x) => ['d', x]), ...c.map((x) => ['c', x])].filter(([, x]) => x.status !== 'menunggu').sort((a, b) => (b[1].createdAt || '').localeCompare(a[1].createdAt || ''));
          histKey = from + to;
        } catch (e) { $('#list').innerHTML = errHTML(e); return; }
      }
      html = hist.map(([t, x]) => (t === 'c' ? cCard(x) : dCard(x))).join('') || empty('Tidak ada riwayat pada periode ini.');
    }
    $('#list').innerHTML = html;
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; draw(); } };
  $('#list').onclick = async (e) => {
    const b = e.target.closest('[data-ap],[data-rj]'); if (!b) return;
    const [t, id] = (b.dataset.ap || b.dataset.rj).split(':');
    const r = W[t].find((x) => x.id === id); if (!r) return;
    if (t === 'k') return verifyKas(r);
    if (b.dataset.ap) {
      if (t === 'c' && !(await (r.jenis === 'hapus' ? confirmDelete(`Setujui penghapusan ${r.label}? Data langsung dihapus.`, 'Setujui & hapus') : confirmBox(`Setujui koreksi "${r.jenisLabel}" untuk ${r.label}? Perubahan langsung diterapkan.`, 'Setujui & terapkan')))) return;
      b.disabled = true;
      try {
        const stt = t === 'd' ? await decideDiscount(r, true) : await applyCorrection(r, true);
        toast(stt === 'disetujui' ? (t === 'd' ? 'Diskon disetujui' : 'Koreksi diterapkan') : 'Data sudah berubah — permintaan kedaluwarsa', stt === 'disetujui' ? 'ok' : 'err');
      } catch (err) { toast(err.message, 'err'); b.disabled = false; }
    } else {
      modal({
        title: t === 'd' ? 'Tolak Diskon' : 'Tolak Koreksi', submit: 'Tolak', danger: true,
        body: `<p>${esc(t === 'd' ? r.itemNama + ' · ' + rp(r.nilai) : r.label)}</p>${fieldsHTML([{ name: 'note', label: 'Alasan penolakan (dikirim ke kasir)', full: true }])}`,
        onSubmit: async (d) => { t === 'd' ? await decideDiscount(r, false, d.note) : await applyCorrection(r, false, d.note); toast('Ditolak'); },
      });
    }
  };
  bindPeriod(() => { histKey = ''; draw(); });
  const u1 = db.watchQ('discountRequests', [['status', '==', 'menunggu']], (rows) => { W.d = rows; draw(); }, (e) => { $('#list').innerHTML = errHTML(e); });
  const u2 = db.watchQ('corrections', [['status', '==', 'menunggu']], (rows) => { W.c = rows; draw(); }, () => {});
  const u3 = db.watchQ('cashSessions', [['status', '==', 'tutup']], (rows) => { W.k = rows; draw(); }, () => {});
  S.unsub = () => { u1?.(); u2?.(); u3?.(); };
}

/* =========================================================
   PENJUALAN LANGSUNG (sparepart tanpa servis)
   ========================================================= */
async function pageSaleNew() {
  setTitle('Jual Sparepart', `<a class="btn ghost" href="#servis">${icon('back')}<span>Kembali</span></a>`);
  view.innerHTML = `<form class="card form-page" id="fSale" novalidate>
      <h2>Penjualan Langsung</h2>
      <p class="muted small">Untuk pembeli sparepart tanpa servis. Data pembeli boleh dikosongkan; isi No. WhatsApp bila ingin mengirim kuitansi.</p>
      <div class="grid-form">
        <label class="field"><span>Nama pembeli</span><input name="nama" placeholder="Pembeli Umum"></label>
        <label class="field"><span>No. WhatsApp</span><input name="hp" type="tel" placeholder="08xxxxxxxxxx"></label>
      </div>
      <div class="form-actions"><a class="btn ghost" href="#servis">Batal</a><button class="btn primary" type="submit">${icon('cart')}Mulai transaksi</button></div>
    </form>`;
  $('#fSale').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const d = formData(e.target);
      const o = {
        jenis: 'jual', no: genNo('PJ'), status: 'draft', customerId: '', customerNama: d.nama || 'Pembeli Umum', hp: d.hp || '',
        vehicleId: '', nopol: '', kendaraan: '', items: [], diskon: 0, total: 0, stokDipotong: false, mechanicId: '', mechanicNama: '',
        dibuatOleh: S.staff?.nama || S.user.email, ...orderKeys({ status: 'draft', createdAt: nowISO() }),
      };
      const id = await db.add('orders', o);
      audit('Buat penjualan langsung', `${o.no}`, o.customerNama);
      location.hash = '#order/' + id;
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
}

/* ---------- Kuitansi digital ---------- */
async function ensureReceipt(o) {
  const data = buildReceipt(o, S.settings, S.staff?.nama);
  if (o.receiptId) { await db.set('receipts', o.receiptId, data); return o.receiptId; }
  const rid = genToken();
  await db.set('receipts', rid, data);
  await db.update('orders', o.id, { receiptId: rid });
  o.receiptId = rid;
  return rid;
}

function receiptWaText(o, url) {
  if (isJual(o)) return `Halo ${o.customerNama}, terima kasih telah berbelanja di ${S.settings.nama}.\n\n*KUITANSI PEMBAYARAN*\nNo: ${'KW' + String(o.no).replace(/^WO/, '')}\nPembelian sparepart: ${(o.items || []).map((i) => i.nama + ' x' + i.qty).join(', ')}\nTotal: *${rp(o.total)}* — LUNAS (${o.metodeBayar || '-'})\n\nLihat & unduh kuitansi PDF:\n${url}`;
  return `Halo ${o.customerNama}, terima kasih telah servis di ${S.settings.nama}.\n\n`
    + `*KUITANSI PEMBAYARAN*\nNo: ${'KW' + String(o.no).replace(/^WO/, '')}\nKendaraan: ${o.nopol} (${o.kendaraan || '-'})\n`
    + `Total: *${rp(o.total)}* — LUNAS (${o.metodeBayar || '-'})\n\n`
    + `Lihat & unduh kuitansi PDF:\n${url}\n\nSemoga motornya nyaman dipakai. Sampai jumpa di servis berikutnya!`;
}

function receiptModal(o, justPaid = false) {
  let blob = null, rec = null, url = '';
  const prep = (async () => {
    o.id ||= (location.hash.split('/')[1] || '');
    const rid = await ensureReceipt(o);
    url = receiptUrl(rid);
    rec = buildReceipt(o, S.settings, S.staff?.nama);
    await loadLibs();
    blob = await receiptPDF(rec, url);
    return blob;
  })();
  const canShareFile = !!navigator.canShare && navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] });
  modal({
    title: justPaid ? 'Pembayaran Lunas' : 'Kuitansi Digital', hideSubmit: true,
    body: `${justPaid ? `<div class="pay-total"><span>LUNAS · ${esc(o.metodeBayar || '')}</span><strong>${rp(o.total)}</strong></div>` : ''}
      <div class="kw-prep" id="kwPrep"><div class="spinner"></div><span>Menyiapkan kuitansi PDF…</span></div>
      <div class="kw-opts">
        <button type="button" class="kw-opt wa" data-k="wa" ${o.hp ? '' : 'disabled'}>${icon('chat')}<b>Kirim ke WhatsApp ${esc(o.customerNama)}</b><small>${o.hp ? `Langsung ke ${esc(o.hp)} — berisi link kuitansi PDF` : 'Nomor HP pelanggan belum diisi'}</small></button>
        ${canShareFile ? `<button type="button" class="kw-opt" data-k="share">${icon('share')}<b>Bagikan file PDF</b><small>Pilih WhatsApp lalu kontak pelanggan</small></button>` : ''}
        <button type="button" class="kw-opt" data-k="dl">${icon('download')}<b>Unduh PDF</b><small>Simpan kuitansi ke perangkat</small></button>
        <button type="button" class="kw-opt" data-k="view">${icon('receipt')}<b>Lihat kuitansi online</b><small>Halaman verifikasi + QR code</small></button>
        <button type="button" class="kw-opt" data-k="printkw">${icon('printer')}<b>Cetak kuitansi</b><small>½ A4 — 1 lembar atau 2 rangkap</small></button>
        <button type="button" class="kw-opt" data-k="print">${icon('printer')}<b>Cetak nota rincian</b><small>½ A4 — 1 lembar atau 2 rangkap</small></button>
      </div>`,
    onOpen(form) {
      prep.then(() => { $('#kwPrep', form).innerHTML = `${icon('check')}<span>Kuitansi siap · ${esc(receiptFileName(rec))}</span>`; $('#kwPrep', form).classList.add('ok'); })
        .catch((e) => { $('#kwPrep', form).innerHTML = `<span>Gagal membuat PDF: ${esc(e.message)}</span>`; $('#kwPrep', form).classList.add('err'); });
      $$('[data-k]', form).forEach((b) => (b.onclick = async () => {
        const k = b.dataset.k;
        if (k === 'wa') {
          const w = window.open('', '_blank');
          await prep.catch(() => {});
          const link = waLink(o.hp, receiptWaText(o, url || receiptUrl(o.receiptId)));
          if (w) w.location.href = link; else location.href = link;
        } else if (k === 'share') {
          await prep;
          const file = new File([blob], receiptFileName(rec), { type: 'application/pdf' });
          navigator.share({ files: [file], title: 'Kuitansi ' + rec.receiptNo, text: receiptWaText(o, url) }).catch(() => {});
        } else if (k === 'dl') {
          await prep;
          download(receiptFileName(rec), blob, 'application/pdf', false);
        } else if (k === 'view') {
          await prep.catch(() => {});
          window.open(url, '_blank', 'noopener');
        } else if (k === 'printkw') { await prep; printKuitansi(rec, url); }
        else if (k === 'print') printNota(o);
      }));
    },
  });
}

function waMessage(o) {
  const st = S.settings;
  if (isJual(o)) return `Halo ${o.customerNama}, terima kasih telah berbelanja di ${st.nama}. Total: ${rp(o.total)}.`;
  if (o.status === 'lunas')
    return `Halo ${o.customerNama}, terima kasih telah servis di ${st.nama}.\n\nNo. nota: ${o.no}\nKendaraan: ${o.nopol} (${o.kendaraan})\nTotal: ${rp(o.total)} — LUNAS\n\nSemoga motornya nyaman dipakai. Sampai jumpa di servis berikutnya!`;
  const rincian = (o.items || []).map((i) => `- ${i.nama} x${i.qty}: ${rp(i.qty * i.harga)}`).join('\n');
  return `Halo ${o.customerNama}, motor ${o.nopol} (${o.kendaraan}) sudah SELESAI diservis di ${st.nama}.\n\nRincian:\n${rincian}${o.diskon ? `\n- Diskon: -${rp(o.diskon)}` : ''}\nTotal: ${rp(o.total)}\n\nSilakan diambil${st.jamBuka ? ` (jam buka ${st.jamBuka})` : ''}. Terima kasih.`;
}

/* =========================================================
   CETAK ½ A4 (210 × 148 mm, mendatar) — nota & kuitansi
   Kertas A4 tegak dibagi 2: 1 lembar (bagian atas) atau 2 rangkap
   (atas = pelanggan, bawah = arsip bengkel) lalu digunting di garis putus-putus.
   ========================================================= */
const HALF_MAX_ITEMS = 9;
function printSheets(halves, auto = false) {
  $('#print-area').innerHTML = halves.map((h, i) => `<div class="half ${auto ? 'auto' : ''}">${i ? '<span class="cut">✂ - - - gunting di sini - - -</span>' : ''}${h}</div>`).join('');
  const imgs = $$('#print-area img');
  let left = imgs.length;
  const go = () => setTimeout(() => window.print(), 120);
  if (!left) return go();
  imgs.forEach((im) => { if (im.complete) { if (!--left) go(); } else im.onload = im.onerror = () => { if (!--left) go(); }; });
}
function choosePrint(title, build, nItems = 0) {
  if (nItems > HALF_MAX_ITEMS) {
    toast(`Item banyak (${nItems}) — dicetak 1 lembar ukuran penuh`);
    return printSheets([build('')], true);
  }
  const pref = (() => { try { return localStorage.getItem('as_print') || '2'; } catch { return '2'; } })();
  modal({
    title, submit: 'Cetak',
    body: `<div class="print-pick">
      <label class="${pref === '1' ? 'on' : ''}"><input type="radio" name="rangkap" value="1" ${pref === '1' ? 'checked' : ''}><span class="pp-ic one"><i></i></span><b>1 lembar</b><small>½ A4 bagian atas — sisa kertas bisa dipakai lagi</small></label>
      <label class="${pref === '2' ? 'on' : ''}"><input type="radio" name="rangkap" value="2" ${pref === '2' ? 'checked' : ''}><span class="pp-ic two"><i></i><i></i></span><b>2 rangkap</b><small>Atas: lembar pelanggan · bawah: arsip bengkel</small></label>
    </div>
    <p class="muted small">Atur printer: kertas <b>A4</b>, orientasi <b>Portrait / Tegak</b>, skala <b>100% / Actual size</b>, margin <b>None</b>. Gunting di garis putus-putus.</p>`,
    onOpen(form) { form.addEventListener('change', () => $$('.print-pick label', form).forEach((l) => l.classList.toggle('on', l.querySelector('input').checked))); },
    onSubmit: (_, form) => {
      const v = form.querySelector('[name=rangkap]:checked')?.value || '2';
      try { localStorage.setItem('as_print', v); } catch {}
      setTimeout(() => printSheets(v === '2' ? [build('Lembar Pelanggan'), build('Arsip Bengkel')] : [build('')]), 60);
    },
  });
}
const halfHead = (st, title, no, tgl, label) => `
  <div class="nh-top"><img src="logo-doc.png" alt="">
    <div class="nh-shop"><b>${esc(st.nama)}</b><br>${esc(st.alamat || '')}${st.hp ? '<br>Telp/WA ' + esc(st.hp) : ''}</div></div>
  <div class="nh-title"><b>${title}</b><span>No. ${esc(no)} · ${esc(tgl)}</span>${label ? `<em>${label}</em>` : ''}</div>`;

function printNota(o) {
  const st = S.settings, items = o.items || [], jual = isJual(o);
  const sub = sum(items, (i) => i.qty * i.harga), dItem = sum(items, (i) => itemDisc(o, i)), total = calcTotal(o);
  const jenis = jual ? 'PENJUALAN' : 'SERVIS';
  const judul = o.status === 'lunas' ? `NOTA ${jenis}` : o.status === 'selesai' ? `TAGIHAN ${jenis}` : `ESTIMASI BIAYA ${jenis}`;
  const meta = jual
    ? [['Pembeli', esc(o.customerNama || 'Umum')], ['Jenis', 'Penjualan sparepart']]
    : [['Pelanggan', esc(o.customerNama)], ['No. Polisi', `<b>${esc(o.nopol)}</b>`], ['Kendaraan', esc(o.kendaraan || '-')], ['No. Mesin', esc(o.noMesin || '-')],
       ['Kilometer', o.km ? num(o.km) + ' km' : '-'], ['Mekanik', esc(o.mechanicNama || '-')], ['Keluhan', esc(o.keluhan || '-'), 3]];
  const build = (label) => `<div class="nota nota-h">
    ${halfHead(st, judul, o.no, fmtDT(o.paidAt || o.createdAt), label)}
    <div class="nh-body">
      <div class="nh-left">
        <table class="nh-meta"><tr>${meta.map(([k, v, span], i) => `<td>${k}</td><td ${span ? `colspan="${span}"` : ''}>${v}</td>${(i % 2 || span) && i < meta.length - 1 ? '</tr><tr>' : ''}`).join('')}</tr></table>
        <table class="nota-items"><thead><tr><th>Uraian</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead>
          <tbody>${items.map((i) => { const d = itemDisc(o, i); return `<tr><td>${esc(i.nama)}${d ? ` <small>(diskon − ${rp(d)})</small>` : ''}</td><td>${num(i.qty)}</td><td>${rp(i.harga)}</td><td>${rp(lineNet(o, i))}</td></tr>`; }).join('') || '<tr><td colspan="4">-</td></tr>'}</tbody></table>
        ${o.catatan ? `<p class="nota-note"><b>Catatan:</b> ${esc(o.catatan)}</p>` : ''}
      </div>
      <div class="nh-right">
        <table class="nota-tot"><tr><td>Subtotal</td><td>${rp(sub)}</td></tr>
          ${dItem ? `<tr><td>Diskon item</td><td>− ${rp(dItem)}</td></tr>` : ''}
          ${o.diskon ? `<tr><td>Diskon nota</td><td>− ${rp(o.diskon)}</td></tr>` : ''}
          <tr class="grand"><td>TOTAL</td><td>${rp(total)}</td></tr>
          ${o.status === 'lunas' ? `<tr><td>Dibayar (${esc(o.metodeBayar)})</td><td>${rp(o.dibayar)}</td></tr><tr><td>Kembali</td><td>${rp(o.kembali)}</td></tr>` : ''}</table>
        ${st.catatanNota ? `<p class="nota-note">${esc(st.catatanNota)}</p>` : ''}
        <div class="nota-sign"><div>${jual ? 'Pembeli' : 'Pelanggan'}<br><br><br>( ${esc(o.customerNama || '')} )</div><div>Hormat kami<br><br><br>( ${esc(showName(o.kasir || S.staff?.nama || ''))} )</div></div>
      </div>
    </div>
    <div class="nota-foot">Copyright © SRISP 2026 · ${esc(st.nama)}</div>
  </div>`;
  choosePrint(o.status === 'lunas' ? 'Cetak Nota (½ A4)' : 'Cetak Estimasi (½ A4)', build, items.length);
}

async function printKuitansi(r, url) {
  await loadLibs();
  const st = S.settings, jual = r.jenis === 'jual';
  const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
  const bar = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  window.JsBarcode(bar, r.receiptNo, { format: 'CODE128', displayValue: false, margin: 0, height: 34, width: 1.4 });
  const meta = jual ? [['Jenis', 'Penjualan sparepart'], ['Metode', esc(r.metodeBayar || '-')]]
    : [['No. Polisi', `<b>${esc(r.nopol)}</b>`], ['Kendaraan', esc(r.kendaraan || '-')], ['No. Mesin', esc(r.noMesin || '-')], ['Kilometer', r.km ? num(r.km) + ' km' : '-'], ['Mekanik', esc(r.mechanicNama || '-')], ['Kasir', esc(showName(r.kasir) || '-')]];
  const build = (label) => `<div class="nota nota-h kw-h">
    ${halfHead(st, 'KUITANSI PEMBAYARAN', r.receiptNo, fmtDT(r.tanggal), label)}
    <div class="nh-body">
      <div class="nh-left">
        <table class="nh-kw"><tr><td>Telah terima dari</td><td><b>${esc(r.customerNama)}</b></td></tr>
          <tr><td>Uang sejumlah</td><td><b><i>${esc(terbilang(r.total))}</i></b></td></tr>
          <tr><td>Untuk pembayaran</td><td>${jual ? `Pembelian sparepart, No. ${esc(r.orderNo)}` : `Servis ${esc(r.nopol)} (${esc(r.kendaraan || '-')}), No. ${esc(r.orderNo)}`}</td></tr></table>
        <table class="nh-meta"><tr>${meta.map(([k, v], i) => `<td>${k}</td><td>${v}</td>${i % 2 && i < meta.length - 1 ? '</tr><tr>' : ''}`).join('')}</tr></table>
        <table class="nota-items"><thead><tr><th>Uraian</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead>
          <tbody>${(r.items || []).map((i) => `<tr><td>${esc(i.nama)}${i.diskon ? ` <small>(diskon − ${rp(i.diskon)})</small>` : ''}</td><td>${num(i.qty)}</td><td>${rp(i.harga)}</td><td>${rp(i.qty * i.harga - (i.diskon || 0))}</td></tr>`).join('') || '<tr><td colspan="4">-</td></tr>'}</tbody></table>
      </div>
      <div class="nh-right">
        <table class="nota-tot"><tr><td>Subtotal</td><td>${rp(r.subtotal)}</td></tr>
          ${r.diskonItem ? `<tr><td>Diskon item</td><td>− ${rp(r.diskonItem)}</td></tr>` : ''}
          ${r.diskon ? `<tr><td>Diskon nota</td><td>− ${rp(r.diskon)}</td></tr>` : ''}
          <tr class="grand"><td>TOTAL</td><td>${rp(r.total)}</td></tr>
          <tr><td>Dibayar (${esc(r.metodeBayar || '-')})</td><td>${rp(r.dibayar)}</td></tr><tr><td>Kembali</td><td>${rp(r.kembali)}</td></tr></table>
        <div class="kw-stamp">LUNAS</div>
        ${r.catatan || st.catatanNota ? `<div class="kw-notes">${r.catatan ? `<p><b>Catatan:</b> ${esc(r.catatan)}</p>` : ''}${st.catatanNota ? `<p>${esc(st.catatanNota)}</p>` : ''}</div>` : ''}
        <div class="kw-bottom"><div class="kw-qr">${qr.createSvgTag(2, 0)}</div>
          <div class="kw-sig"><span>Hormat kami,</span><b>${esc(showName(r.kasir) || st.nama)}</b><div class="kw-bar">${bar.outerHTML}</div><code>${esc(r.receiptNo)}</code></div></div>
      </div>
    </div>
    <div class="nota-foot">Kuitansi sah · pindai QR untuk verifikasi · Copyright © SRISP 2026</div>
  </div>`;
  choosePrint('Cetak Kuitansi (½ A4)', build, (r.items || []).length);
}

/* =========================================================
   BOOKING ONLINE
   ========================================================= */
async function pageBookings() {
  const url = new URL('booking.html', location.href).href;
  setTitle('Booking', `<button class="btn" id="cpLink">${icon('chat')}<span>Salin link booking</span></button>`);
  $('#cpLink').onclick = () => { navigator.clipboard?.writeText(url); toast('Link booking disalin: ' + url); };
  // "Perlu tindakan" dibaca berdasarkan status (selalu sedikit); riwayat dibaca per periode tanggal booking
  let tab = 'aktif', list = [], hist = null, histKey = '';
  const act = await db.find('bookings', [['status', 'in', ['baru', 'dikonfirmasi']]]);
  list = act.sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam));
  view.innerHTML = `<div class="tabs" id="tabs"></div><div id="per" hidden>${periodPicker('today')}</div><div id="list" class="book-grid"></div>`;

  const card = (b) => `
      <article class="card book ${b.tanggal === today() ? 'is-today' : ''}">
        <div class="book-top"><div class="book-date"><b>${new Date(b.tanggal + 'T00:00:00').getDate() || '-'}</b><span>${b.tanggal ? new Date(b.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }) : ''}</span><small>${esc(b.jam || '')}</small></div>
          <div class="book-who"><b>${esc(b.nama)}</b><small>${esc(b.hp)}</small>${plate(b.nopol)} <small>${esc(b.kendaraan || '')}</small></div>${chip(b.status, BOOK_STATUS)}</div>
        <p class="book-kel">${esc(b.keluhan || '-')}</p>
        <div class="muted small">Masuk ${timeAgo(b.createdAt)}${b.tanggal === today() ? ' · <b class="low">Jadwal hari ini</b>' : ''}</div>
        <div class="btn-row wrap">
          ${['baru', 'dikonfirmasi'].includes(b.status) ? `<button class="btn sm primary" data-a="wo" data-id="${b.id}">${icon('wrench')}Buat Work Order</button>` : ''}
          ${b.status === 'baru' ? `<button class="btn sm" data-a="ok" data-id="${b.id}">${icon('check')}Konfirmasi</button>` : ''}
          <a class="btn sm wa" href="${waLink(b.hp, `Halo ${b.nama}, booking servis Anda di ${S.settings.nama} untuk ${b.nopol} pada ${fmtDate(b.tanggal)} pukul ${b.jam} sudah kami terima dan DIKONFIRMASI. Sampai jumpa!`)}" target="_blank" rel="noopener">${icon('chat')}WA</a>
          ${b.status === 'baru' ? `<button class="btn sm ghost danger" data-a="no" data-id="${b.id}">Tolak</button>` : ''}
          ${b.orderId ? `<a class="btn sm ghost" href="#order/${b.orderId}">Lihat WO</a>` : ''}
          ${isAdmin() ? `<button class="icon-btn" data-a="del" data-id="${b.id}" title="Hapus">${icon('trash')}</button>` : ''}
        </div>
      </article>`;
  const draw = async () => {
    $('#tabs').innerHTML = `<button data-tab="aktif" class="${tab === 'aktif' ? 'on' : ''}">Perlu tindakan<span>${list.length}</span></button><button data-tab="riwayat" class="${tab === 'riwayat' ? 'on' : ''}">Riwayat</button>`;
    $('#per').hidden = tab !== 'riwayat';
    let rows = list;
    if (tab === 'riwayat') {
      const from = $('#dFrom').value, to = $('#dTo').value, key = from + to;
      if (key !== histKey) {
        $('#list').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
        try { hist = await db.find('bookings', [['tanggal', '>=', from], ['tanggal', '<=', to]]); histKey = key; }
        catch (e) { $('#list').innerHTML = errHTML(e); return; }
      }
      rows = [...hist].sort((a, b) => (b.tanggal + b.jam).localeCompare(a.tanggal + a.jam));
    }
    $('#list').innerHTML = rows.length ? rows.map(card).join('') : empty(tab === 'aktif' ? 'Tidak ada booking yang perlu ditindaklanjuti.' : 'Tidak ada booking pada periode ini.');
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; draw(); } };
  $('#list').onclick = async (e) => {
    const btn = e.target.closest('button[data-a]');
    if (!btn) return;
    const b = list.find((x) => x.id === btn.dataset.id) || hist?.find((x) => x.id === btn.dataset.id);
    try {
      if (btn.dataset.a === 'wo') { S.prefill = { ...b, bookingId: b.id }; location.hash = '#servis-baru'; return; }
      if (btn.dataset.a === 'ok') { await db.update('bookings', b.id, { status: 'dikonfirmasi' }); b.status = 'dikonfirmasi'; audit('Konfirmasi booking', `${b.nama} · ${b.nopol}`, `${b.tanggal} ${b.jam}`); toast('Booking dikonfirmasi'); }
      if (btn.dataset.a === 'no') {
        if (!(await confirmBox('Tolak booking ini?', 'Tolak', true))) return;
        await db.update('bookings', b.id, { status: 'ditolak' }); b.status = 'ditolak'; list = list.filter((x) => x !== b);
        audit('Tolak booking', `${b.nama} · ${b.nopol}`, `${b.tanggal} ${b.jam}`);
      }
      if (btn.dataset.a === 'del') {
        if (!(await confirmDelete('Hapus booking ini?'))) return;
        await db.remove('bookings', b.id); list = list.filter((x) => x !== b); if (hist) hist = hist.filter((x) => x !== b);
        audit('Hapus booking', `${b.nama} · ${b.nopol}`, `${b.tanggal} ${b.jam}`);
      }
      setBadge('booking', list.filter((x) => x.status === 'baru').length);
      draw();
    } catch (err) { toast(err.message, 'err'); }
  };
  bindPeriod(() => { histKey = ''; draw(); });
  draw();
}

/* =========================================================
   PELANGGAN & KENDARAAN
   ========================================================= */
const CUSTOMER_FIELDS = [
  { name: 'nama', label: 'Nama', required: true, full: true },
  { name: 'hp', label: 'No. HP / WhatsApp', type: 'tel', full: true, placeholder: '08xxxxxxxxxx' },
  { name: 'alamat', label: 'Alamat', type: 'textarea', rows: 2, full: true },
];
const VEHICLE_FIELDS = [
  { name: 'nopol', label: 'No. Polisi', required: true, attrs: 'class="upper"' },
  { name: 'merk', label: 'Merk', placeholder: 'Honda' },
  { name: 'tipe', label: 'Tipe / Model', placeholder: 'Vario 125' },
  { name: 'tahun', label: 'Tahun', type: 'number', min: 1970 },
  { name: 'warna', label: 'Warna' },
  { name: 'noMesin', label: 'No. Mesin', required: true, attrs: 'class="upper" minlength="5"', placeholder: 'JM31E-1234567' },
  { name: 'noRangka', label: 'No. Rangka (opsional)', attrs: 'class="upper"' },
];

// Pencarian pelanggan tanpa membaca seluruh data: no. polisi, no. HP, atau awalan nama
async function searchCustomers(q) {
  q = q.trim();
  const found = new Map();
  const add = (arr) => arr.forEach((c) => found.set(c.id, c));
  const jobs = [];
  if (normPlate(q).length >= 4) jobs.push(findVehicle(q).then(async (v) => { if (v?.customerId) { const c = await db.get('customers', v.customerId); if (c) add([c]); } }));
  if (normHp(q).length >= 9) jobs.push(findCustomerByHp(q).then((c) => c && add([c])));
  if (/[a-z]/i.test(q)) {
    const lo = q.toLowerCase(), title = lo.replace(/\b\w/g, (x) => x.toUpperCase());
    jobs.push(db.find('customers', [['namaKey', '>=', lo], ['namaKey', '<=', lo + '']], { limit: 30 }).then(add));
    jobs.push(db.find('customers', [['nama', '>=', title], ['nama', '<=', title + '']], { limit: 30 }).then(add));
  }
  await Promise.all(jobs);
  return [...found.values()];
}
async function vehiclesOf(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 30) { const ch = ids.slice(i, i + 30); if (ch.length) out.push(...(await db.find('vehicles', [['customerId', 'in', ch]]))); }
  return out;
}

async function pageCustomers(id) {
  if (id) return pageCustomer(id);
  setTitle('Pelanggan', `<button class="btn primary" id="btnAdd">${icon('plus')}<span>Pelanggan</span></button>`);
  view.innerHTML = `<form class="toolbar" id="fq"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari nama, no. HP, atau no. polisi…" enterkeyhint="search"></div>
    <button class="btn" type="submit">Cari</button><span class="muted small" id="info"></span></form><div class="card flush" id="list"><div class="loading"><div class="spinner"></div></div></div>`;
  const render = async (rows, info) => {
    const vs = await vehiclesOf(rows.map((c) => c.id));
    $('#info').textContent = info;
    $('#list').innerHTML = rows.length ? table([
      { label: 'Nama', render: (c) => `<b>${esc(c.nama)}</b><div class="muted small">${esc(c.hp || '-')}</div>` },
      { label: 'Kendaraan', render: (c) => vs.filter((v) => v.customerId === c.id).map((v) => plate(v.nopol)).join(' ') || '<span class="muted">-</span>' },
      { label: 'Terdaftar', render: (c) => fmtDate(c.createdAt) },
    ], rows, { rowHref: (c) => `#pelanggan/${c.id}` }) : empty('Pelanggan tidak ditemukan. Coba no. polisi lengkap atau no. HP.');
  };
  const recent = async () => render(await db.find('customers', [], { orderBy: 'createdAt', desc: true, limit: 50 }), '50 pelanggan terbaru');
  $('#fq').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#q').value.trim();
    $('#list').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    try { if (!q) return await recent(); const r = await searchCustomers(q); await render(r, `${r.length} hasil untuk "${q}"`); }
    catch (err) { $('#list').innerHTML = errHTML(err); }
  };
  $('#q').addEventListener('search', () => { if (!$('#q').value) recent(); });
  $('#btnAdd').onclick = () => modal({
    title: 'Tambah Pelanggan', body: fieldsHTML(CUSTOMER_FIELDS),
    onSubmit: async (d) => { const nid = await db.add('customers', { ...d, ...custKeys(d) }); audit('Tambah pelanggan', d.nama, d.hp); toast('Pelanggan ditambahkan'); location.hash = '#pelanggan/' + nid; },
  });
  try { await recent(); } catch (e) { $('#list').innerHTML = errHTML(e); }
}

async function pageCustomer(id) {
  const [c, vv, oRaw] = await Promise.all([db.get('customers', id), db.find('vehicles', [['customerId', '==', id]]), db.find('orders', [['customerId', '==', id]])]);
  if (!c) { setTitle('Pelanggan'); view.innerHTML = empty('Pelanggan tidak ditemukan.'); return; }
  setTitle(c.nama, `<a class="btn ghost" href="#pelanggan">${icon('back')}<span>Kembali</span></a>`);
  const oo = oRaw.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  view.innerHTML = `
  <div class="cols">
    <div class="stack">
      <section class="card">
        <div class="card-head"><h2>Data Pelanggan</h2><div class="btn-row">
          <button class="btn sm" id="edC">${icon('edit')}Ubah</button>
          ${c.hp ? `<a class="btn sm wa" href="${waLink(c.hp)}" target="_blank" rel="noopener">${icon('chat')}WA</a>` : ''}
          ${isAdmin() ? `<button class="icon-btn" id="delC" title="Hapus">${icon('trash')}</button>` : ''}</div></div>
        <dl class="info-list"><dt>Nama</dt><dd>${esc(c.nama)}</dd><dt>No. HP</dt><dd>${esc(c.hp || '-')}</dd><dt>Alamat</dt><dd>${esc(c.alamat || '-')}</dd>
          <dt>Total servis</dt><dd>${oo.filter((o) => o.status !== 'batal').length} kali · ${rp(sum(oo.filter((o) => o.status === 'lunas'), (o) => o.total))}</dd></dl>
      </section>
      <section class="card flush"><div class="card-head pad"><h2>Riwayat Servis</h2></div>
        ${oo.length ? table([
          { label: 'Tanggal', render: (o) => `${fmtDate(o.createdAt)}<div class="muted small">${esc(o.no)}</div>` },
          { label: 'Kendaraan', render: (o) => plate(o.nopol) },
          { label: 'Pekerjaan', render: (o) => `<span class="small">${esc((o.items || []).map((i) => i.nama).join(', ') || o.keluhan || '-')}</span>` },
          { label: 'Status', render: (o) => chip(o.status) },
          { label: 'Total', cls: 'r', render: (o) => rp(o.total) },
        ], oo, { rowHref: (o) => `#order/${o.id}` }) : empty('Belum ada riwayat servis.')}
      </section>
    </div>
    <section class="card">
      <div class="card-head"><h2>Kendaraan</h2><button class="btn sm" id="addV">${icon('plus')}Kendaraan</button></div>
      ${vv.length ? `<div class="veh-list">${vv.map((v) => `<div class="veh">${plate(v.nopol)}<div><b>${esc(`${v.merk || ''} ${v.tipe || ''}`.trim() || '-')}</b><small>${[v.tahun, v.warna, v.kmTerakhir ? num(v.kmTerakhir) + ' km' : ''].filter(Boolean).map(esc).join(' · ')}</small>
        <small>${v.noMesin ? 'No. mesin ' + esc(v.noMesin) : '<b class="neg">No. mesin belum diisi</b>'}${v.nopolLama?.length ? ' · pelat lama ' + v.nopolLama.map(esc).join(', ') : ''}</small></div>
        <div class="btn-row"><button class="icon-btn" data-ev="${v.id}" title="Ubah">${icon('edit')}</button>${isAdmin() ? `<button class="icon-btn" data-dv="${v.id}" title="Hapus">${icon('trash')}</button>` : ''}</div></div>`).join('')}</div>` : '<p class="muted small">Belum ada kendaraan.</p>'}
    </section>
  </div>`;

  $('#edC').onclick = () => modal({
    title: 'Ubah Pelanggan', body: fieldsHTML(CUSTOMER_FIELDS, c),
    onSubmit: async (d) => {
      await db.update('customers', id, { ...d, ...custKeys(d) });
      audit('Ubah pelanggan', c.nama, diffText(c, d, ['nama', 'hp', 'alamat'], { nama: 'Nama', hp: 'HP', alamat: 'Alamat' }));
      toast('Tersimpan'); pageCustomer(id);
    },
  });
  $('#delC') && ($('#delC').onclick = async () => {
    if (oo.length && !isSuper()) return toast('Pelanggan memiliki riwayat servis. Hanya Management yang dapat menghapusnya.', 'err');
    if (!(await confirmDelete(`Hapus pelanggan ${c.nama} beserta kendaraannya?${oo.length ? ' Riwayat servis tetap tersimpan.' : ''}`))) return;
    for (const v of vv) await db.remove('vehicles', v.id);
    await db.remove('customers', id);
    audit('Hapus pelanggan', c.nama, `${c.hp || ''} · ${vv.map((v) => v.nopol).join(', ')} · ${oo.length} riwayat servis`);
    toast('Pelanggan dihapus'); location.hash = '#pelanggan';
  });
  const vForm = (v) => modal({
    title: v ? 'Ubah Kendaraan' : 'Tambah Kendaraan', body: fieldsHTML(VEHICLE_FIELDS, v || {}),
    onSubmit: async (d) => {
      d.nopol = plateCanon(d.nopol); d.nopolKey = normPlate(d.nopol);
      d.noMesin = d.noMesin.toUpperCase(); d.noMesinKey = normMesin(d.noMesin); d.noRangka = (d.noRangka || '').toUpperCase();
      if (d.noMesinKey.length < 5) { toast('No. mesin wajib diisi dengan benar (min. 5 karakter)', 'err'); return false; }
      const dup = await findVehicle(d.nopol);
      if (dup && dup.id !== v?.id) { toast('No. polisi sudah terdaftar', 'err'); return false; }
      const dupM = await findByMesin(d.noMesinKey);
      if (dupM && dupM.id !== v?.id) { toast(`No. mesin sudah terdaftar untuk ${dupM.nopol}`, 'err'); return false; }
      if (v) { await db.update('vehicles', v.id, d); audit('Ubah kendaraan', d.nopol, diffText(v, d, ['nopol', 'merk', 'tipe', 'tahun', 'warna', 'noMesin', 'noRangka'])); }
      else { await db.add('vehicles', { ...d, customerId: id }); audit('Tambah kendaraan', d.nopol, c.nama); }
      toast('Tersimpan'); pageCustomer(id);
    },
  });
  $('#addV').onclick = () => vForm();
  $$('[data-ev]').forEach((b) => (b.onclick = () => vForm(vv.find((v) => v.id === b.dataset.ev))));
  $$('[data-dv]').forEach((b) => (b.onclick = async () => {
    const v = vv.find((x) => x.id === b.dataset.dv);
    if (!(await confirmDelete(`Hapus kendaraan ${v.nopol}?`))) return;
    await db.remove('vehicles', v.id); audit('Hapus kendaraan', v.nopol, c.nama); pageCustomer(id);
  }));
}

/* =========================================================
   CRUD GENERIK (Sparepart, Jasa, Mekanik)
   ========================================================= */
async function crudPage(cfg) {
  const { col, title, newLabel, fields, searchKeys, sortKey = 'nama', tools = '', filter } = cfg;
  const canEdit = cfg.canEdit ?? isAdmin();
  const actions = canEdit ? (cfg.actions || []) : [];
  const columns = cfg.columns.filter((c) => !c.adminOnly || isAdmin());
  setTitle(title, canEdit ? `<button class="btn primary" id="btnAdd">${icon('plus')}<span>${newLabel}</span></button>` : '<span class="ro-badge">Hanya lihat</span>');
  const rows = cfg.load ? await cfg.load() : await db.list(col);
  view.innerHTML = `${cfg.header || ''}<div class="toolbar"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari…"></div>${tools}</div><div class="card flush" id="list"></div><div class="pager" id="pager"></div>`;

  const per = cfg.pageSize || 0;
  let page = 1;
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase();
    const all = rows.filter((r) => !q || searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)))
      .filter(filter || (() => true))
      .sort((a, b) => String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')));
    const pages = per ? Math.max(1, Math.ceil(all.length / per)) : 1;
    page = Math.min(Math.max(1, page), pages);
    const start = per ? (page - 1) * per : 0;
    const f = per ? all.slice(start, start + per) : all;
    const numCol = cfg.numbered ? [{ label: 'No.', cls: 'r num-col', render: (r) => `<span class="muted">${start + f.indexOf(r) + 1}</span>` }] : [];
    const cols = !canEdit ? [...numCol, ...columns] : [...numCol, ...columns, {
      label: '', cls: 'r nowrap', render: (r) => actions.map((a) => `<button class="btn sm" data-act="${a.key}" data-id="${r.id}">${icon(a.icon)}${a.label}</button>`).join(' ')
        + ` <button class="icon-btn" data-edit="${r.id}" title="Ubah">${icon('edit')}</button><button class="icon-btn" data-del="${r.id}" title="Hapus">${icon('trash')}</button>`,
    }];
    $('#list').innerHTML = f.length ? table(cols, f) : empty(q ? 'Tidak ditemukan.' : 'Belum ada data.');
    const pg = $('#pager');
    if (pg) {
      if (!per || pages <= 1) { pg.innerHTML = all.length ? `<span class="muted small">${num(all.length)} data</span>` : ''; return; }
      const nums = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
      pg.innerHTML = `<span class="muted small">No. ${start + 1}–${start + f.length} dari ${num(all.length)}</span>
        <div class="pager-btns"><button class="btn sm" data-pg="${page - 1}" ${page === 1 ? 'disabled' : ''}>‹ Sebelumnya</button>
        ${nums.map((n) => (n === '…' ? '<span class="pg-gap">…</span>' : `<button class="btn sm ${n === page ? 'primary' : 'ghost'}" data-pg="${n}">${n}</button>`)).join('')}
        <button class="btn sm" data-pg="${page + 1}" ${page === pages ? 'disabled' : ''}>Berikutnya ›</button></div>`;
    }
  };
  const openForm = (row) => modal({
    title: (row ? 'Ubah ' : 'Tambah ') + newLabel, body: fieldsHTML(fields, row || {}),
    onSubmit: async (d) => {
      const before = row ? { ...row } : null;
      if (cfg.beforeSave) d = cfg.beforeSave(d, row);
      if (cfg.save) { const id = await cfg.save(d, row); if (row) Object.assign(row, d); else rows.push({ id, ...d }); }
      else if (row) { await db.update(col, row.id, d); Object.assign(row, d); }
      else { const id = await db.add(col, d); rows.push({ id, ...d }); }
      audit((row ? 'Ubah ' : 'Tambah ') + newLabel.toLowerCase(), d.nama || d.kode || '', row ? diffText(before, d, fields.map((f) => f.name), Object.fromEntries(fields.map((f) => [f.name, f.label]))) : '');
      draw(); toast('Tersimpan');
    },
  });
  $('#btnAdd') && ($('#btnAdd').onclick = () => openForm());
  $('#q').oninput = () => { page = 1; draw(); };
  $$('.toolbar [data-redraw]').forEach((el) => (el.onchange = () => { page = 1; draw(); }));
  $('#pager').onclick = (e) => { const b = e.target.closest('[data-pg]'); if (!b || b.disabled) return; page = +b.dataset.pg; draw(); $('#list').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  $('#list').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const row = rows.find((r) => r.id === (b.dataset.edit || b.dataset.del || b.dataset.id));
    if (!row) return;
    if (b.dataset.edit) openForm(row);
    else if (b.dataset.del) {
      if (!(await confirmDelete(`Hapus "${row.nama}"?`))) return;
      await db.remove(col, row.id); if (cfg.afterRemove) await cfg.afterRemove(row); rows.splice(rows.indexOf(row), 1); audit('Hapus ' + newLabel.toLowerCase(), row.nama || ''); draw(); toast('Dihapus');
    } else actions.find((a) => a.key === b.dataset.act)?.run(row, draw);
  };
  draw();
}

const isLow = (p) => (Number(p.stok) || 0) <= (Number(p.stokMin) || 0);

// Harga modal disimpan di koleksi partCosts (hanya Admin/Management yang bisa membaca)
async function loadCosts() {
  if (!isAdmin()) return {};
  const list = await db.list('partCosts').catch(() => []);
  return Object.fromEntries(list.map((c) => [c.id, Number(c.hargaBeli) || 0]));
}
function pageParts() {
  return crudPage({
    col: 'parts', title: 'Sparepart', newLabel: 'Sparepart', numbered: true, pageSize: 30,
    load: async () => {
      const [rows, costs] = await Promise.all([db.list('parts'), loadCosts()]);
      if (isAdmin()) {
        // migrasi data lama: pindahkan hargaBeli dari dokumen parts ke partCosts
        for (const p of rows.filter((x) => x.hargaBeli !== undefined)) {
          if (costs[p.id] === undefined) { await db.set('partCosts', p.id, { hargaBeli: Number(p.hargaBeli) || 0 }); costs[p.id] = Number(p.hargaBeli) || 0; }
          await db.unset('parts', p.id, ['hargaBeli']).catch(() => {});
        }
        rows.forEach((p) => (p.hargaBeli = costs[p.id] ?? 0));
      } else rows.forEach((p) => delete p.hargaBeli);
      return rows;
    },
    save: async (d, row) => {
      const { hargaBeli, ...rest } = d;
      let id = row?.id;
      if (row) await db.update('parts', id, rest); else id = await db.add('parts', rest);
      await db.set('partCosts', id, { hargaBeli: Number(hargaBeli) || 0 });
      return id;
    },
    afterRemove: (row) => db.remove('partCosts', row.id).catch(() => {}),
    searchKeys: ['nama', 'kode', 'kategori'],
    tools: `<label class="check"><input type="checkbox" id="lowOnly" data-redraw> Stok menipis saja</label>`,
    filter: (p) => !$('#lowOnly')?.checked || isLow(p),
    fields: [
      { name: 'kode', label: 'Kode / SKU', placeholder: 'OLI-MPX2' },
      { name: 'kategori', label: 'Kategori', type: 'select', options: ['Oli', 'Busi', 'Rem', 'CVT', 'Ban', 'Filter', 'Kelistrikan', 'Mesin', 'Body', 'Aksesoris', 'Lainnya'] },
      { name: 'nama', label: 'Nama sparepart', required: true, full: true },
      { name: 'hargaBeli', label: 'Harga beli / modal (Rp)', type: 'number', step: 500 },
      { name: 'hargaJual', label: 'Harga jual (Rp)', type: 'number', step: 500, required: true },
      { name: 'stok', label: 'Stok saat ini', type: 'number', min: -9999 },
      { name: 'stokMin', label: 'Stok minimum (peringatan)', type: 'number', default: 2 },
      { name: 'satuan', label: 'Satuan', default: 'pcs', placeholder: 'pcs / btl / set' },
      { name: 'lokasi', label: 'Lokasi rak', placeholder: 'Rak A-2' },
    ],
    columns: [
      { label: 'Sparepart', render: (p) => `<b>${esc(p.nama)}</b><div class="muted small">${esc(p.kode || '')}${p.lokasi ? ' · ' + esc(p.lokasi) : ''}</div>` },
      { label: 'Kategori', render: (p) => `<span class="tag">${esc(p.kategori || '-')}</span>` },
      { label: 'Stok', cls: 'r', render: (p) => `<span class="${isLow(p) ? 'low' : ''}">${num(p.stok)} ${esc(p.satuan || '')}</span>${isLow(p) ? `<div class="small low">min ${num(p.stokMin)}</div>` : ''}` },
      { label: 'Modal', cls: 'r', adminOnly: true, render: (p) => rp(p.hargaBeli) },
      { label: 'Harga jual', cls: 'r', render: (p) => `<b>${rp(p.hargaJual)}</b>` },
    ],
    actions: [{
      key: 'restock', label: 'Stok', icon: 'plus',
      run: (p, draw) => modal({
        title: 'Tambah Stok — ' + p.nama, submit: 'Tambah stok',
        body: `<p class="muted small">Stok saat ini: <b>${num(p.stok)} ${esc(p.satuan || '')}</b> · modal sekarang ${rp(p.hargaBeli)}</p>${fieldsHTML([
          { name: 'qty', label: 'Jumlah masuk', type: 'number', min: 1, required: true },
          { name: 'hargaBeli', label: 'Harga beli baru (opsional)', type: 'number', step: 500, help: 'Kosongkan / 0 jika tidak berubah' },
          { name: 'supplier', label: 'Supplier / keterangan', full: true },
          { name: 'catat', label: 'Catat sebagai pengeluaran (Pembelian Sparepart)', type: 'checkbox', default: true, full: true },
          ...(S.kas ? [{ name: 'sumber', label: 'Uang belanja diambil dari', type: 'select', full: true, options: [['mgmt', 'Dana Management / rekening'], ['laci', 'Laci kas kasir']] }] : []),
        ])}`,
        onSubmit: async (d) => {
          await db.adjustStock(p.id, d.qty);
          if (d.hargaBeli > 0) { await db.set('partCosts', p.id, { hargaBeli: d.hargaBeli }); p.hargaBeli = d.hargaBeli; }
          await db.add('stockLogs', { partId: p.id, nama: p.nama, qty: d.qty, hargaBeli: d.hargaBeli || p.hargaBeli || 0, supplier: d.supplier, oleh: S.staff?.nama || '' });
          const biaya = d.qty * (d.hargaBeli || Number(p.hargaBeli) || 0);
          if (d.catat && biaya > 0) await db.add('expenses', { olehUid: S.user.uid, tanggal: today(), kategori: 'Pembelian Sparepart', jumlah: biaya, metode: 'Tunai', keterangan: `Stok ${p.nama} +${d.qty}${d.supplier ? ' — ' + d.supplier : ''}`, partId: p.id, oleh: S.staff?.nama || '', ...(d.sumber === 'laci' && S.kas ? { dariKas: true, kasId: S.kas.id } : {}) });
          audit('Tambah stok', p.nama, `${num(p.stok)} → ${num((Number(p.stok) || 0) + d.qty)} (+${d.qty})${d.supplier ? ' · ' + d.supplier : ''}`);
          p.stok = (Number(p.stok) || 0) + d.qty; draw(); toast(`Stok ${p.nama} +${d.qty}${d.catat && biaya > 0 ? ' · pengeluaran ' + rp(biaya) + ' dicatat' : ''}`);
        },
      }),
    }],
  });
}

function pageJasa() {
  return crudPage({
    col: 'services', title: 'Daftar Jasa', newLabel: 'Jasa',
    searchKeys: ['nama', 'kategori'],
    fields: [
      { name: 'nama', label: 'Nama jasa', required: true, full: true },
      { name: 'kategori', label: 'Kategori', type: 'select', options: ['Servis Berkala', 'Mesin', 'CVT', 'Rem', 'Kelistrikan', 'Ban', 'Body', 'Lainnya'] },
      { name: 'harga', label: 'Harga (Rp)', type: 'number', step: 500, required: true },
      { name: 'estimasiMenit', label: 'Estimasi waktu (menit)', type: 'number', step: 5 },
    ],
    columns: [
      { label: 'Jasa', render: (j) => `<b>${esc(j.nama)}</b>` },
      { label: 'Kategori', render: (j) => `<span class="tag">${esc(j.kategori || '-')}</span>` },
      { label: 'Estimasi', render: (j) => (j.estimasiMenit ? `${j.estimasiMenit} menit` : '-') },
      { label: 'Harga', cls: 'r', render: (j) => `<b>${rp(j.harga)}</b>` },
    ],
  });
}

function pageMechanics() {
  return crudPage({
    col: 'mechanics', title: 'Mekanik', newLabel: 'Mekanik',
    load: async () => {
      const [rows, pay] = await Promise.all([db.list('mechanics'), loadPayroll()]);
      rows.forEach((m) => { if (isAdmin()) m.gajiPokok = pay[payKeyMek(m.id)] ?? Number(m.gajiPokok) ?? 0; else delete m.gajiPokok; });
      return rows;
    },
    save: async (d, row) => {
      const { gajiPokok, ...rest } = d;
      let id = row?.id;
      if (row) await db.update('mechanics', id, rest); else id = await db.add('mechanics', rest);
      await db.set('payroll', payKeyMek(id), { gajiPokok: Number(gajiPokok) || 0, nama: d.nama, peran: 'Mekanik' });
      return id;
    },
    searchKeys: ['nama', 'spesialis', 'hp'],
    fields: [
      { name: 'nama', label: 'Nama', required: true, full: true },
      { name: 'hp', label: 'No. HP', type: 'tel' },
      { name: 'spesialis', label: 'Keahlian', placeholder: 'Mesin, CVT, kelistrikan…' },
      { name: 'komisiJasa', label: 'Komisi dari jasa (%)', type: 'number', step: 0.5, default: 30, attrs: 'max="100"', help: 'Persentase dari nilai jasa yang dikerjakan' },
      { name: 'komisiPart', label: 'Komisi dari sparepart (%)', type: 'number', step: 0.5, default: 0, attrs: 'max="100"', help: 'Isi 0 jika tidak ada' },
      { name: 'gajiPokok', label: 'Gaji pokok per bulan (Rp)', type: 'number', step: 50000, default: 0 },
      { name: 'aktif', label: 'Aktif (bisa dipilih di work order)', type: 'checkbox', default: true, full: true },
    ],
    actions: [{
      key: 'login', label: 'Login', icon: 'shield',
      run: (m, draw) => {
        if (m.loginUid) {
          return modal({
            title: 'Login Mekanik — ' + m.nama, submit: 'Cabut akses login', danger: true,
            body: `<p>Akun <b>${esc(m.loginEmail || '')}</b> aktif. Mekanik dapat melihat pekerjaan, performa, gaji & komisinya sendiri.</p><p class="muted small">Mencabut akses langsung memblokir akun ini membaca data. Untuk mengganti kata sandi, minta mekanik memakai "Lupa kata sandi" di halaman login.</p>`,
            onSubmit: async () => {
              await db.remove('staff', m.loginUid).catch(() => {});
              await db.update('mechanics', m.id, { loginUid: '', loginEmail: '' });
              audit('Cabut login mekanik', m.nama, m.loginEmail || '');
              m.loginUid = ''; m.loginEmail = ''; draw(); toast('Akses login dicabut');
            },
          });
        }
        modal({
          title: 'Buat Login Mekanik — ' + m.nama, submit: 'Buat login',
          body: `<p class="muted small">Mekanik masuk lewat halaman depan memakai email & kata sandi ini, lalu hanya melihat data miliknya sendiri.</p>` + fieldsHTML([
            { name: 'email', label: 'Email login', type: 'email', required: true, full: true },
            { name: 'password', label: 'Kata sandi awal (min. 6 karakter)', required: true, full: true, attrs: 'minlength="6" autocomplete="new-password"' },
          ]),
          onSubmit: async (d) => {
            try {
              const uid = await db.createUser(d.email, d.password);
              await db.set('staff', uid, { nama: m.nama, email: d.email, role: 'mekanik', mechanicId: m.id });
              await db.update('mechanics', m.id, { loginUid: uid, loginEmail: d.email });
              m.loginUid = uid; m.loginEmail = d.email; draw();
              audit('Buat login mekanik', m.nama, d.email);
              toast('Login mekanik dibuat: ' + d.email);
            } catch (err) {
              if (/email-already-in-use/.test(err.code || err.message)) { toast('Email sudah dipakai akun lain.', 'err'); return false; }
              throw err;
            }
          },
        });
      },
    }],
    columns: [
      { label: 'Nama', render: (m) => `<b>${esc(m.nama)}</b>` },
      { label: 'Keahlian', render: (m) => esc(m.spesialis || '-') },
      { label: 'No. HP', render: (m) => esc(m.hp || '-') },
      { label: 'Komisi', adminOnly: true, render: (m) => `<b>${num(m.komisiJasa)}%</b> jasa${Number(m.komisiPart) ? ` · <b>${num(m.komisiPart)}%</b> part` : ''}` },
      { label: 'Gaji pokok', adminOnly: true, cls: 'r', render: (m) => rp(m.gajiPokok) },
      { label: 'Login', adminOnly: true, render: (m) => (m.loginUid ? `<span class="chip s-selesai">Aktif</span><div class="muted small">${esc(m.loginEmail || '')}</div>` : '<span class="muted small">Belum ada</span>') },
      { label: 'Status', render: (m) => (m.aktif !== false ? '<span class="chip s-selesai">Aktif</span>' : '<span class="chip s-lunas">Nonaktif</span>') },
    ],
  });
}


/* =========================================================
   KOMISI — helper
   ========================================================= */
function komisiSnapshot(o, m) {
  const it = o.items || [];
  // dasar komisi = nilai setelah diskon per item
  const jasa = sum(it.filter((i) => i.type === 'jasa'), (i) => lineNet(o, i));
  const part = sum(it.filter((i) => i.type === 'part'), (i) => lineNet(o, i));
  const jasaPct = Number(m?.komisiJasa) || 0, partPct = Number(m?.komisiPart) || 0;
  return { mechanicId: m?.id || o.mechanicId || '', jasa, part, jasaPct, partPct, nilai: Math.round((jasa * jasaPct + part * partPct) / 100) };
}
// Pakai snapshot saat pembayaran (agar riwayat tidak berubah jika persentase diganti); jika belum ada, hitung dari persentase sekarang
const komisiOf = (o, mechMap) => (o.komisi && o.komisi.mechanicId === o.mechanicId ? o.komisi : komisiSnapshot(o, mechMap[o.mechanicId]));

// Pemilih periode. Data hanya dibaca dari server untuk periode yang dipilih (hemat kuota).
function periodPicker(def = 'today') {
  const t = today();
  const d = new Date();
  const ranges = {
    today: [t, t], '7': [addDays(t, -6), t], month: [t.slice(0, 8) + '01', t],
    last: [dayKey(new Date(d.getFullYear(), d.getMonth() - 1, 1).toISOString()), dayKey(new Date(d.getFullYear(), d.getMonth(), 0).toISOString())],
  };
  const [f0, t0] = ranges[def] || ranges.today;
  const btn = (k, l) => `<button type="button" data-q="${k}" class="${k === def ? 'on' : ''}">${l}</button>`;
  return `<div class="toolbar wrap period">
      <div class="seg" id="quick">${btn('today', 'Hari ini')}${btn('7', '7 hari')}${btn('month', 'Bulan ini')}${btn('last', 'Bulan lalu')}</div>
      <label class="field inline"><span>Dari</span><input type="date" id="dFrom" value="${f0}" max="${t}"></label>
      <label class="field inline"><span>Sampai</span><input type="date" id="dTo" value="${t0}"></label>
    </div>`;
}
function bindPeriod(draw) {
  const t = today();
  $('#quick').onclick = (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    $$('#quick button').forEach((x) => x.classList.toggle('on', x === b));
    const d = new Date();
    if (b.dataset.q === 'today') { $('#dFrom').value = t; $('#dTo').value = t; }
    if (b.dataset.q === '7') { $('#dFrom').value = addDays(t, -6); $('#dTo').value = t; }
    if (b.dataset.q === 'month') { $('#dFrom').value = t.slice(0, 8) + '01'; $('#dTo').value = t; }
    if (b.dataset.q === 'last') {
      $('#dFrom').value = dayKey(new Date(d.getFullYear(), d.getMonth() - 1, 1).toISOString());
      $('#dTo').value = dayKey(new Date(d.getFullYear(), d.getMonth(), 0).toISOString());
    }
    draw();
  };
  $('#dFrom').onchange = $('#dTo').onchange = () => {
    if ($('#dTo').value < $('#dFrom').value) $('#dTo').value = $('#dFrom').value;
    $$('#quick button').forEach((x) => x.classList.remove('on')); draw();
  };
}

/* =========================================================
   PENGELUARAN
   ========================================================= */
const EXP_CATS = ['Gaji Karyawan', 'Komisi Mekanik', 'Pembelian Sparepart', 'Listrik & Air', 'Sewa Tempat', 'Internet & Pulsa', 'Peralatan & Perawatan', 'Konsumsi', 'Transportasi', 'Pajak & Retribusi', 'Lain-lain'];
// Tidak mengurangi laba bersih secara langsung: belanja stok sudah dihitung lewat modal sparepart terjual,
// komisi sudah dihitung otomatis dari transaksi.
const NON_OPS = ['Pembelian Sparepart', 'Komisi Mekanik'];
// Kategori yang dicatat OTOMATIS oleh aplikasi — tidak bisa dipilih saat input manual (cegah dobel catat)
const AUTO_CATS = [...NON_OPS, 'Gaji Karyawan'];
const EXP_FIELDS = [
  { name: 'tanggal', label: 'Tanggal', type: 'date', required: true },
  { name: 'kategori', label: 'Kategori', type: 'select', options: EXP_CATS },
  { name: 'jumlah', label: 'Jumlah (Rp)', type: 'number', step: 500, required: true, attrs: 'min="1"' },
  { name: 'metode', label: 'Dibayar dengan', type: 'select', options: ['Tunai', 'Transfer', 'QRIS', 'Debit'] },
  { name: 'keterangan', label: 'Keterangan', type: 'textarea', rows: 2, full: true, placeholder: 'Contoh: token listrik Desember, gaji admin, beli kunci momen' },
];

async function pageExpenses() {
  setTitle('Pengeluaran', `<button class="btn primary" id="btnAdd">${icon('plus')}<span>Pengeluaran</span></button>`);
  // Kasir hanya melihat pengeluaran yang ia catat sendiri
  const mechanics = await db.list('mechanics');
  let rows = [], loadedKey = '';
  const own = isAdmin() ? null : await db.query('expenses', 'olehUid', S.user.uid);
  let pendIds = new Set();
  const loadPend = async () => { if (!isAdmin()) pendIds = new Set((await db.find('corrections', [['byUid', '==', S.user.uid], ['target', '==', 'expense'], ['status', '==', 'menunggu']]).catch(() => [])).map((c) => c.targetId)); };
  await loadPend();
  const load = async () => {
    const from = $('#dFrom').value, to = $('#dTo').value;
    if (loadedKey === from + to) return;
    rows = own || await db.find('expenses', [['tanggal', '>=', from], ['tanggal', '<=', to]]);
    loadedKey = from + to;
  };
  const fieldsFor = (row) => {
    const cats = row && AUTO_CATS.includes(row.kategori) ? EXP_CATS : EXP_CATS.filter((c) => !AUTO_CATS.includes(c));
    return EXP_FIELDS.map((f) => (f.name === 'kategori' ? { ...f, options: cats } : f))
      .concat(!row && isAdmin() ? [{ name: 'sumber', label: 'Sumber uang (jika tunai)', type: 'select', full: true, options: [['mgmt', 'Dana Management / rekening'], ['laci', 'Diambil dari laci kas kasir']] }] : []);
  };
  const autoNote = `<div class="hint auto-note">${icon('alert')}<div><b>Tidak perlu diinput di sini:</b><br>
    • <b>Belanja sparepart</b> → otomatis tercatat saat ${isAdmin() ? '<a href="#sparepart">Sparepart › +Stok</a>' : 'Admin menambah stok (serahkan nota toko ke Admin)'}.<br>
    • <b>Komisi mekanik</b> → otomatis tercatat saat ${isAdmin() ? '<a href="#komisi">Komisi Mekanik › Bayar</a>' : 'Admin membayar komisi'}.<br>
    • <b>Gaji karyawan</b> → otomatis tercatat saat ${isAdmin() ? '<a href="#penggajian">Penggajian › Bayar gaji</a>' : 'Management membayar gaji'}.<br>
    ${isKasir() ? '• Pengeluaran <b>tunai</b> otomatis dihitung keluar dari laci kas (kas harus dibuka).' : '• Pilih <b>Sumber uang</b> "laci kas kasir" bila uangnya diambil dari laci, agar perhitungan tutup kas tepat.'}</div></div>`;
  view.innerHTML = periodPicker('today') + `
    <div class="toolbar"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari keterangan…"></div>
      <select id="fCat" class="inline-select"><option value="">Semua kategori</option>${EXP_CATS.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
    <div id="sum"></div><div class="card flush" id="list"></div>`;

  const draw = async () => {
    try { await load(); } catch (e) { $('#list').innerHTML = errHTML(e); return; }
    const from = $('#dFrom').value, to = $('#dTo').value, q = $('#q').value.trim().toLowerCase(), cat = $('#fCat').value;
    const inRange = rows.filter((e) => e.tanggal >= from && e.tanggal <= to);
    const f = inRange.filter((e) => (!cat || e.kategori === cat) && (!q || `${e.keterangan} ${e.kategori}`.toLowerCase().includes(q)))
      .sort((a, b) => (b.tanggal + (b.createdAt || '')).localeCompare(a.tanggal + (a.createdAt || '')));
    const tot = sum(inRange, (e) => e.jumlah);
    const ops = sum(inRange.filter((e) => !NON_OPS.includes(e.kategori)), (e) => e.jumlah);
    const byCat = [...inRange.reduce((m, e) => m.set(e.kategori, (m.get(e.kategori) || 0) + (Number(e.jumlah) || 0)), new Map())].sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...byCat.map((x) => x[1]));
    $('#sum').innerHTML = `<div class="kpis">
        ${kpi(isAdmin() ? 'Total pengeluaran' : 'Pengeluaran yang saya catat', rp(tot), 'wallet', `${inRange.length} catatan`, true)}
        ${kpi('Biaya operasional', rp(ops), 'sliders', 'mengurangi laba bersih')}
        ${kpi('Belanja sparepart', rp(sum(inRange.filter((e) => e.kategori === 'Pembelian Sparepart'), (e) => e.jumlah)), 'box', 'masuk stok')}
        ${kpi('Komisi dibayar', rp(sum(inRange.filter((e) => e.kategori === 'Komisi Mekanik'), (e) => e.jumlah)), 'percent')}
      </div>
      ${byCat.length ? `<section class="card mb"><div class="card-head"><h2>Per Kategori</h2></div><div class="bars">${byCat.map(([k, v]) => `<div class="bar-row cat"><span>${esc(k)}</span><div class="bar"><i style="width:${(v / max) * 100}%"></i></div><b>${rp(v)}</b></div>`).join('')}</div></section>` : ''}`;
    $('#list').innerHTML = f.length ? table([
      { label: 'Tanggal', render: (e) => `<b>${fmtDate(e.tanggal)}</b>` },
      { label: 'Kategori', render: (e) => `<span class="tag ${NON_OPS.includes(e.kategori) ? '' : 'part'}">${esc(e.kategori)}</span>` },
      { label: 'Keterangan', render: (e) => `${esc(e.keterangan || '-')}<div class="muted small">${esc(e.metode || '')}${e.mechanicNama ? ' · untuk ' + esc(e.mechanicNama) : ''}${e.oleh ? ' · ' + esc(showName(e.oleh)) : ''}</div>` },
      { label: 'Jumlah', cls: 'r', render: (e) => `<b>${rp(e.jumlah)}</b>` },
      ...(isAdmin() ? [{ label: '', cls: 'r nowrap', render: (e) => `<button class="icon-btn" data-edit="${e.id}" title="Ubah">${icon('edit')}</button><button class="icon-btn" data-del="${e.id}" title="Hapus">${icon('trash')}</button>` }]
        : [{ label: '', cls: 'r nowrap', render: (e) => (AUTO_CATS.includes(e.kategori) ? '' : pendIds.has(e.id) ? '<span class="chip s-antri">Koreksi menunggu</span>' : `<button class="btn sm ghost" data-kor="${e.id}">${icon('edit')}Koreksi</button>`) }]),
    ], f) : empty('Belum ada pengeluaran pada periode ini.');
  };
  const openForm = (row) => modal({
    title: row ? 'Ubah Pengeluaran' : 'Catat Pengeluaran', body: (row ? '' : autoNote) + fieldsHTML(fieldsFor(row), row || { tanggal: today() }),
    onSubmit: async (d) => {
      if (d.mechanicId !== undefined) d.mechanicNama = mechanics.find((m) => m.id === d.mechanicId)?.nama || '';
      const sumber = d.sumber; delete d.sumber;
      const fromLaci = !row && d.metode === 'Tunai' && (isKasir() || sumber === 'laci');
      if (fromLaci && isKasir() && !kasReady()) return false;
      if (fromLaci && !S.kas) { toast('Kas sedang tutup — pilih sumber "Dana Management" atau buka kas dulu', 'err'); return false; }
      if (fromLaci) { d.dariKas = true; d.kasId = S.kas.id; }
      if (row) { await db.update('expenses', row.id, d); Object.assign(row, d); }
      else { const rec = { ...d, oleh: S.staff?.nama || '', olehUid: S.user.uid }; const id = await db.add('expenses', rec); rows.push({ id, ...rec, createdAt: nowISO() }); }
      audit(row ? 'Ubah pengeluaran' : 'Catat pengeluaran', `${d.kategori} · ${rp(d.jumlah)}`, row ? diffText(row, d, ['tanggal', 'kategori', 'jumlah', 'keterangan']) : d.keterangan || '');
      draw(); toast('Pengeluaran tersimpan');
    },
  });
  $('#btnAdd').onclick = () => openForm();
  $('#q').oninput = draw; $('#fCat').onchange = draw;
  $('#list').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const row = rows.find((r) => r.id === (b.dataset.edit || b.dataset.del || b.dataset.kor)); if (!row) return;
    if (b.dataset.kor) return expenseCorrection(row, async () => { await loadPend(); draw(); });
    if (b.dataset.edit) openForm(row);
    else if (await confirmDelete(`Hapus pengeluaran ${rp(row.jumlah)} (${row.kategori})?`)) {
      await db.remove('expenses', row.id); rows.splice(rows.indexOf(row), 1); audit('Hapus pengeluaran', `${row.kategori} · ${rp(row.jumlah)}`, `${row.tanggal} · ${row.keterangan || ''}`); draw(); toast('Dihapus');
    }
  };
  bindPeriod(draw);
  draw();
}

/* =========================================================
   KOMISI MEKANIK
   ========================================================= */
async function pageKomisi() {
  if (!isAdmin()) { setTitle('Komisi Mekanik'); view.innerHTML = empty('Halaman ini khusus admin.'); return; }
  setTitle('Komisi Mekanik', `<a class="btn" href="#mekanik">${icon('user')}<span>Atur persentase</span></a>`);
  const [mechanics, expenses, pay] = await Promise.all([db.list('mechanics'), db.find('expenses', [['kategori', 'in', ['Komisi Mekanik', 'Gaji Karyawan']]]), loadPayroll()]);
  mechanics.forEach((m) => { if (pay[payKeyMek(m.id)] !== undefined) m.gajiPokok = pay[payKeyMek(m.id)]; });
  const mechMap = Object.fromEntries(mechanics.map((m) => [m.id, m]));
  view.innerHTML = periodPicker('month') + '<div id="kom"></div>';
  let data = [], orders = [], loadedKey = '';

  const draw = async () => {
    const f0 = $('#dFrom').value, t0 = $('#dTo').value;
    if (loadedKey !== f0 + t0) {
      $('#kom').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
      try { const [a0, a1] = rangeISO(f0, t0); orders = await db.find('orders', [['paidAt', '>=', a0], ['paidAt', '<=', a1]]); loadedKey = f0 + t0; }
      catch (e) { $('#kom').innerHTML = errHTML(e); return; }
    }
    const from = $('#dFrom').value, to = $('#dTo').value;
    const paid = orders.filter((o) => o.status === 'lunas' && o.mechanicId && dayKey(o.paidAt) >= from && dayKey(o.paidAt) <= to);
    data = mechanics.map((m) => {
      const os = paid.filter((o) => o.mechanicId === m.id).map((o) => ({ o, k: komisiOf(o, mechMap) }));
      const dibayar = sum(expenses.filter((e) => e.kategori === 'Komisi Mekanik' && e.mechanicId === m.id && e.periodeFrom >= from && e.periodeTo <= to), (e) => e.jumlah);
      const total = sum(os, (x) => x.k.nilai);
      return { m, os, n: os.length, jasa: sum(os, (x) => x.k.jasa), part: sum(os, (x) => x.k.part), total, dibayar, sisa: Math.max(0, total - dibayar) };
    }).filter((r) => r.n || r.dibayar || r.m.aktif !== false).sort((a, b) => b.total - a.total);
    const T = sum(data, (r) => r.total), P = sum(data, (r) => r.dibayar);
    $('#kom').innerHTML = `
      <div class="kpis">
        ${kpi('Total komisi', rp(T), 'percent', `${fmtDate(from)} – ${fmtDate(to)}`, true)}
        ${kpi('Sudah dibayar', rp(P), 'check')}
        ${kpi('Belum dibayar', rp(Math.max(0, T - P)), 'clock')}
        ${kpi('Unit dikerjakan', num(sum(data, (r) => r.n)), 'wrench')}
      </div>
      <div class="kom-grid">${data.map((r, i) => `
        <article class="card kom">
          <div class="kom-head"><div class="avatar">${esc(r.m.nama.charAt(0))}</div><div><b>${esc(r.m.nama)}</b><small>${num(r.m.komisiJasa)}% jasa${Number(r.m.komisiPart) ? ' · ' + num(r.m.komisiPart) + '% part' : ''}</small></div>
            ${r.sisa > 0 ? '<span class="chip s-kerja">Belum lunas</span>' : r.total > 0 ? '<span class="chip s-selesai">Lunas</span>' : ''}</div>
          <div class="kom-big">${rp(r.total)}</div>
          <div class="pl">
            <div class="pl-row"><span>${r.n} unit · jasa ${rp(r.jasa)}</span><span></span></div>
            ${r.part ? `<div class="pl-row"><span>Sparepart ${rp(r.part)}</span><span></span></div>` : ''}
            <div class="pl-row"><span>Sudah dibayar</span><span>${rp(r.dibayar)}</span></div>
            <div class="pl-row sub"><span>Sisa</span><span>${rp(r.sisa)}</span></div>
          </div>
          <div class="btn-row wrap">
            <button class="btn sm primary" data-k="pay" data-i="${i}" ${r.sisa > 0 ? '' : 'disabled'}>${icon('cash')}Bayar</button>
            <button class="btn sm" data-k="det" data-i="${i}">${icon('receipt')}Rincian</button>
            <button class="btn sm" data-k="pdf" data-i="${i}">${icon('download')}PDF</button>
            ${r.m.hp ? `<button class="btn sm wa" data-k="wa" data-i="${i}">${icon('chat')}Slip WA</button>` : ''}
          </div>
        </article>`).join('') || empty('Belum ada mekanik.')}</div>
      <p class="muted small">Komisi dihitung dari transaksi <b>lunas</b> pada periode ini, memakai persentase yang berlaku saat pembayaran. Pembayaran komisi otomatis tercatat di Pengeluaran (kategori Komisi Mekanik).<br>Pada hari gajian, komisi dibayar bersama gaji di <a href="#penggajian">Penggajian</a>. Menu ini untuk melihat rincian, atau membayar komisi di luar jadwal gajian (otomatis dikurangkan saat gajian).</p>`;
  };

  const slipText = (r) => {
    const from = $('#dFrom').value, to = $('#dTo').value;
    return `*SLIP KOMISI MEKANIK*\n${S.settings.nama}\n\nNama: ${r.m.nama}\nPeriode: ${fmtDate(from)} – ${fmtDate(to)}\n\n`
      + r.os.map((x) => `• ${fmtDate(x.o.paidAt)} ${x.o.nopol} — ${rp(x.k.nilai)}`).join('\n')
      + `\n\nUnit: ${r.n}\nJasa: ${rp(r.jasa)} × ${num(r.m.komisiJasa)}%${r.part ? `\nSparepart: ${rp(r.part)} × ${num(r.m.komisiPart)}%` : ''}\n*Total komisi: ${rp(r.total)}*\nSudah dibayar: ${rp(r.dibayar)}\nSisa: ${rp(r.sisa)}\n\nTerima kasih atas kerja kerasnya! 💪`;
  };

  $('#kom').onclick = (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const r = data[+b.dataset.i];
    if (b.dataset.k === 'wa') window.open(waLink(r.m.hp, slipText(r)), '_blank', 'noopener');
    if (b.dataset.k === 'pdf') downloadMechPDF(r.m, $('#dFrom').value, $('#dTo').value, orders, expenses, b);
    if (b.dataset.k === 'det') modal({
      title: 'Rincian Komisi — ' + r.m.nama, hideSubmit: true, wide: true,
      body: r.os.length ? table([
        { label: 'Tanggal', render: (x) => `${fmtDate(x.o.paidAt)}<div class="muted small">${esc(x.o.no)}</div>` },
        { label: 'Kendaraan', render: (x) => plate(x.o.nopol) },
        { label: 'Jasa', cls: 'r', render: (x) => `${rp(x.k.jasa)}<div class="muted small">${num(x.k.jasaPct)}%</div>` },
        { label: 'Part', cls: 'r', render: (x) => `${rp(x.k.part)}<div class="muted small">${num(x.k.partPct)}%</div>` },
        { label: 'Komisi', cls: 'r', render: (x) => `<b>${rp(x.k.nilai)}</b>` },
      ], r.os) : '<p class="muted">Tidak ada transaksi pada periode ini.</p>',
    });
    if (b.dataset.k === 'pay') {
      const from = $('#dFrom').value, to = $('#dTo').value;
      modal({
        title: 'Bayar Komisi — ' + r.m.nama, submit: 'Simpan pembayaran',
        body: `<div class="pay-total"><span>Sisa komisi ${fmtDate(from)} – ${fmtDate(to)}</span><strong>${rp(r.sisa)}</strong></div>` + fieldsHTML([
          { name: 'jumlah', label: 'Jumlah dibayar (Rp)', type: 'number', step: 500, required: true, attrs: 'min="1"' },
          { name: 'tanggal', label: 'Tanggal bayar', type: 'date', required: true },
          { name: 'metode', label: 'Metode', type: 'select', options: ['Tunai', 'Transfer', 'QRIS'] },
          { name: 'keterangan', label: 'Catatan', full: true },
        ], { jumlah: r.sisa, tanggal: today(), keterangan: `Komisi ${r.m.nama} ${fmtDate(from)} – ${fmtDate(to)}` }),
        onSubmit: async (d) => {
          const exp = { ...d, olehUid: S.user.uid, kategori: 'Komisi Mekanik', mechanicId: r.m.id, mechanicNama: r.m.nama, periodeFrom: from, periodeTo: to, oleh: S.staff?.nama || '' };
          const id = await db.add('expenses', exp);
          expenses.push({ id, ...exp });
          audit('Bayar komisi mekanik', r.m.nama, `${rp(d.jumlah)} · periode ${from} s/d ${to}`);
          draw(); toast(`Komisi ${r.m.nama} ${rp(d.jumlah)} dibayar & dicatat`);
        },
      });
    }
  };
  bindPeriod(draw);
  draw();
}


/* =========================================================
   PORTAL MEKANIK (hanya data milik mekanik yang login)
   ========================================================= */
function mechData(mech, from, to, orders, expenses) {
  const mm = { [mech.id]: mech };
  const inRange = (iso) => { const k = dayKey(iso); return k >= from && k <= to; };
  const lunas = orders.filter((o) => o.status === 'lunas' && inRange(o.paidAt));
  const shown = orders.filter((o) => o.status !== 'batal' && (inRange(o.createdAt) || inRange(o.paidAt)))
    .sort((a, b) => (a.paidAt || a.createdAt || '').localeCompare(b.paidAt || b.createdAt || ''));
  const rows = shown.map((o) => {
    const k = komisiOf(o, mm);
    return {
      o, tanggal: o.paidAt || o.selesaiAt || o.createdAt, no: o.no, nopol: o.nopol, kendaraan: o.kendaraan, konsumen: o.customerNama,
      pekerjaan: (o.items || []).filter((i) => i.type === 'jasa').map((i) => i.nama).join(', ') || o.keluhan || '-',
      status: STATUS[o.status]?.label || o.status, jasa: k.jasa, komisi: o.status === 'lunas' ? k.nilai : 0, estKomisi: k.nilai,
    };
  });
  const payments = expenses.filter((e) => e.tanggal >= from && e.tanggal <= to).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const ks = lunas.map((o) => komisiOf(o, mm));
  // gaji pokok dihitung proporsional jumlah bulan dalam periode (minimal 1 bulan)
  const months = Math.max(1, (new Date(to).getFullYear() - new Date(from).getFullYear()) * 12 + new Date(to).getMonth() - new Date(from).getMonth() + 1);
  const summary = {
    unit: lunas.length, jasa: sum(ks, (k) => k.jasa), part: sum(ks, (k) => k.part), komisi: sum(ks, (k) => k.nilai),
    gajiPokok: (Number(mech.gajiPokok) || 0) * months, dibayar: sum(payments, (p) => p.jumlah),
  };
  return { rows, payments, summary };
}

async function downloadMechPDF(mech, from, to, orders, expenses, btn) {
  if (btn) btn.disabled = true;
  try {
    const mine = orders.filter((o) => o.mechanicId === mech.id);
    const pays = expenses.filter((e) => e.mechanicId === mech.id);
    const d = mechData(mech, from, to, mine, pays);
    const blob = await mechanicReportPDF({ bengkel: S.settings, mech, from, to, ...d });
    download(`Laporan-Mekanik-${mech.nama.replace(/\s+/g, '-')}-${from}_${to}.pdf`, blob, 'application/pdf', false);
    toast('PDF diunduh');
  } catch (e) { toast(e.message, 'err'); } finally { if (btn) btn.disabled = false; }
}

async function myMechanic() {
  const mid = S.staff?.mechanicId;
  if (!mid) throw new Error('Akun mekanik belum terhubung ke data mekanik. Hubungi management.');
  const [mech, pay] = await Promise.all([db.get('mechanics', mid), db.get('payroll', payKeyMek(mid)).catch(() => null)]);
  const m = mech || { id: mid, nama: S.staff.nama };
  if (pay) m.gajiPokok = Number(pay.gajiPokok) || 0;
  return m;
}

function mekOrderModal(o, mech) {
  const k = komisiOf(o, { [mech.id]: mech });
  modal({
    title: o.no, hideSubmit: true,
    body: `<div class="wo-head"><div class="wo-id">${plate(o.nopol)}<div><div class="big">${esc(o.kendaraan || '-')}</div><div class="muted small">Masuk ${fmtDT(o.createdAt)}</div></div></div>${chip(o.status)}</div>
      <dl class="info-list"><dt>Konsumen</dt><dd>${esc(o.customerNama || '-')}</dd><dt>Kilometer</dt><dd>${o.km ? num(o.km) + ' km' : '-'}</dd>
        <dt>Keluhan</dt><dd class="pre">${esc(o.keluhan || '-')}</dd><dt>Estimasi selesai</dt><dd>${o.estimasi ? fmtDT(o.estimasi) : '-'}</dd>
        ${o.catatan ? `<dt>Catatan</dt><dd class="pre">${esc(o.catatan)}</dd>` : ''}</dl>
      <div class="mek-items">${(o.items || []).map((i) => `<div><span class="tag ${i.type}">${i.type === 'jasa' ? 'Jasa' : 'Part'}</span> ${esc(i.nama)} <b>×${num(i.qty)}</b>${i.type === 'jasa' ? `<span class="r">${rp(i.qty * i.harga)}</span>` : ''}</div>`).join('') || '<p class="muted small">Belum ada item pekerjaan.</p>'}</div>
      <div class="pay-change"><span>${o.status === 'lunas' ? 'Komisi Anda' : 'Estimasi komisi (setelah lunas)'}</span><strong>${rp(k.nilai)}</strong></div>`,
  });
}

async function pageMekHome() {
  const mech = await myMechanic();
  setTitle('Beranda', '<span class="live"><i></i>Live</span>');
  const t = today(), first = t.slice(0, 8) + '01';
  const jam = new Date().getHours();
  view.innerHTML = `<div class="greet"><h2>${jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam'}, ${esc(mech.nama.split(' ')[0])}</h2>
    <p class="muted">${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div><div id="mh"><div class="loading"><div class="spinner"></div></div></div>`;
  const thisMonth = t.slice(0, 7);
  // Realtime hanya untuk pekerjaan aktif; transaksi lunas bulan ini dibaca per pembaruan
  S.unsub = db.watchQ('orders', [['mechanicId', '==', mech.id], ['aktif', '==', true]], async (activeRows) => {
    const box = $('#mh'); if (!box) return;
    let monthRows = [], idxErr = null;
    try { monthRows = await db.find('orders', [['mechanicId', '==', mech.id], ['bulanBayar', '==', thisMonth]]); }
    catch (e) { idxErr = e; }
    const orders = [...activeRows, ...monthRows.filter((o) => !activeRows.some((x) => x.id === o.id))];
    const d = mechData(mech, first, t, orders, []);
    const aktif = orders.filter((o) => ['antri', 'dikerjakan'].includes(o.status)).sort((a, b) => (a.status === 'dikerjakan' ? -1 : 1) - (b.status === 'dikerjakan' ? -1 : 1) || (a.createdAt || '').localeCompare(b.createdAt || ''));
    const siap = orders.filter((o) => o.status === 'selesai');
    const hariIni = orders.filter((o) => ['selesai', 'lunas'].includes(o.status) && dayKey(o.selesaiAt || o.paidAt) === t);
    const recent = orders.filter((o) => o.status === 'lunas').sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || '')).slice(0, 6);
    box.innerHTML = (idxErr ? errHTML(idxErr) : '') + `
      <div class="kpis">
        ${kpi('Komisi bulan ini', idxErr ? '–' : rp(d.summary.komisi), 'percent', idxErr ? 'gagal memuat, coba muat ulang' : `${d.summary.unit} unit lunas`, true)}
        ${kpi('Sedang dikerjakan', aktif.filter((o) => o.status === 'dikerjakan').length, 'wrench', `${aktif.filter((o) => o.status === 'antri').length} antre untuk Anda`)}
        ${kpi('Selesai hari ini', hariIni.length, 'check', `${siap.length} menunggu diambil`)}
        ${kpi('Perkiraan penghasilan', rp(d.summary.gajiPokok + d.summary.komisi), 'wallet', 'gaji pokok + komisi bulan ini')}
      </div>
      <div class="cols">
        <section class="card"><div class="card-head"><h2>Pekerjaan Aktif</h2><a href="#pekerjaan">Semua →</a></div>
          ${aktif.length ? `<div class="queue">${aktif.map((o) => `<button type="button" class="q-item as-btn" data-o="${o.id}" style="--c:${STATUS[o.status].color}">${plate(o.nopol)}<div class="q-main"><b>${esc(o.kendaraan || '-')}</b><small>${esc(o.customerNama || '')}</small><small class="q-kel">${esc(o.keluhan || '')}</small></div><div class="q-side">${chip(o.status)}<small>${timeAgo(o.createdAt)}</small></div></button>`).join('')}</div>` : empty('Tidak ada pekerjaan aktif. Mantap!')}
        </section>
        <section class="card"><div class="card-head"><h2>Selesai Terakhir</h2><a href="#penghasilan">Komisi →</a></div>
          ${recent.length ? `<ul class="mini-list">${recent.map((o) => `<li><span>${esc(o.nopol)} · ${esc(o.kendaraan || '')}<small>${esc(o.customerNama || '')} · ${fmtDate(o.paidAt)}</small></span><b>${rp(komisiOf(o, { [mech.id]: mech }).nilai)}</b></li>`).join('')}</ul>` : '<p class="muted small">Belum ada servis lunas.</p>'}
        </section>
      </div>`;
    $$('[data-o]', box).forEach((b) => (b.onclick = () => mekOrderModal(orders.find((o) => o.id === b.dataset.o), mech)));
  }, (e) => { const box = $('#mh'); if (box) box.innerHTML = errHTML(e); });
}

async function pageMekJobs() {
  const mech = await myMechanic();
  setTitle('Pekerjaan Saya', `<span class="live"><i></i>Live</span><button class="btn" id="pdfBtn">${icon('download')}<span>PDF</span></button>`);
  view.innerHTML = periodPicker('today') + `<div class="tabs" id="tabs"></div><div class="card flush" id="list"><div class="loading"><div class="spinner"></div></div></div>`;
  let orders = [], tab = 'semua';
  const TABS = [['semua', 'Semua'], ['aktif', 'Aktif'], ['selesai', 'Selesai'], ['lunas', 'Lunas']];
  const draw = () => {
    if (!$('#list')) return;
    const from = $('#dFrom').value, to = $('#dTo').value;
    const d = mechData(mech, from, to, orders, []);
    const match = (r) => tab === 'semua' || (tab === 'aktif' ? ['antri', 'dikerjakan'].includes(r.o.status) : r.o.status === tab);
    const rows = d.rows.filter(match).reverse();
    $('#tabs').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}<span>${d.rows.filter((r) => k === 'semua' || (k === 'aktif' ? ['antri', 'dikerjakan'].includes(r.o.status) : r.o.status === k)).length}</span></button>`).join('');
    $('#list').innerHTML = rows.length ? table([
      { label: 'Tanggal', render: (r) => `${fmtDate(r.tanggal)}<div class="muted small">${esc(r.no)}</div>` },
      { label: 'Kendaraan', render: (r) => `${plate(r.nopol)}<div class="small">${esc(r.kendaraan || '')}</div>` },
      { label: 'Konsumen', render: (r) => esc(r.konsumen || '-') },
      { label: 'Pekerjaan', render: (r) => `<span class="small">${esc(r.pekerjaan)}</span>` },
      { label: 'Status', render: (r) => chip(r.o.status) },
      { label: 'Komisi', cls: 'r', render: (r) => (r.o.status === 'lunas' ? `<b>${rp(r.komisi)}</b>` : `<span class="muted">${rp(r.estKomisi)}*</span>`) },
    ], rows, { rowHref: (r) => '#pekerjaan/' + r.o.id }) + '<p class="muted small pad">* estimasi, komisi dihitung setelah servis lunas.</p>' : empty('Tidak ada pekerjaan pada periode ini.');
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; draw(); } };
  const sub = () => {
    S.unsub?.();
    const ms = monthsBetween($('#dFrom').value, $('#dTo').value);
    S.unsub = watchMechMonths(mech.id, 'bulanMasuk', ms, (list) => { orders = list; draw(); }, (e) => { if ($('#list')) $('#list').innerHTML = errHTML(e); });
  };
  bindPeriod(sub);
  // buka detail tanpa pindah halaman
  $('#list').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-href]'); if (!tr) return;
    e.stopPropagation();
    const o = orders.find((x) => x.id === tr.dataset.href.split('/')[1]); if (o) mekOrderModal(o, mech);
  });
  $('#pdfBtn').onclick = async (e) => {
    const exps = await db.query('expenses', 'mechanicId', mech.id).catch(() => []);
    downloadMechPDF(mech, $('#dFrom').value, $('#dTo').value, orders, exps, e.currentTarget);
  };
  sub();
}

async function pageMekPay() {
  const mech = await myMechanic();
  setTitle('Gaji & Komisi', `<button class="btn primary" id="pdfBtn">${icon('download')}<span>Unduh PDF</span></button>`);
  const exps = await db.query('expenses', 'mechanicId', mech.id).catch(() => []);
  view.innerHTML = periodPicker('month') + '<div id="mp"><div class="loading"><div class="spinner"></div></div></div>';
  let orders = [];
  const draw = () => {
    const box = $('#mp'); if (!box) return;
    const from = $('#dFrom').value, to = $('#dTo').value;
    const d = mechData(mech, from, to, orders, exps), s = d.summary;
    const lunasRows = d.rows.filter((r) => r.o.status === 'lunas').reverse();
    const sisa = Math.max(0, s.gajiPokok + s.komisi - s.dibayar);
    box.innerHTML = `
      <div class="kpis">
        ${kpi('Total penghasilan', rp(s.gajiPokok + s.komisi), 'wallet', `${fmtDate(from)} – ${fmtDate(to)}`, true)}
        ${kpi('Gaji pokok', rp(s.gajiPokok), 'user', `${rp(mech.gajiPokok)} / bulan`)}
        ${kpi('Komisi', rp(s.komisi), 'percent', `${num(mech.komisiJasa)}% jasa${Number(mech.komisiPart) ? ' · ' + num(mech.komisiPart) + '% part' : ''} · ${s.unit} unit`)}
        ${kpi('Sudah diterima', rp(s.dibayar), 'check', `sisa ${rp(sisa)}`)}
      </div>
      <div class="grid-2 top0">
        <section class="card"><div class="card-head"><h2>Rincian Penghasilan</h2></div>
          <div class="pl">
            <div class="pl-row"><span>Gaji pokok</span><span>${rp(s.gajiPokok)}</span></div>
            <div class="pl-row"><span>Komisi jasa (${rp(s.jasa)} × ${num(mech.komisiJasa)}%)</span><span>${rp(Math.round(s.jasa * (Number(mech.komisiJasa) || 0) / 100))}</span></div>
            ${Number(mech.komisiPart) ? `<div class="pl-row"><span>Komisi sparepart (${rp(s.part)} × ${num(mech.komisiPart)}%)</span><span>${rp(Math.round(s.part * Number(mech.komisiPart) / 100))}</span></div>` : ''}
            <div class="pl-row sub"><span>Total penghasilan</span><span>${rp(s.gajiPokok + s.komisi)}</span></div>
            <div class="pl-row minus"><span>Sudah diterima</span><span>− ${rp(s.dibayar)}</span></div>
            <div class="pl-row grand pos"><span>Sisa</span><span>${rp(sisa)}</span></div>
          </div>
          <p class="muted small">Komisi dihitung dari persentase yang berlaku saat servis dibayar.</p>
        </section>
        <section class="card flush"><div class="card-head pad"><h2>Pembayaran Diterima</h2></div>
          ${d.payments.length ? table([
            { label: 'Tanggal', render: (p) => fmtDate(p.tanggal) },
            { label: 'Jenis', render: (p) => `<span class="tag">${esc(p.kategori)}</span>` },
            { label: 'Keterangan', render: (p) => `<span class="small">${esc(p.keterangan || '-')}</span>` },
            { label: 'Jumlah', cls: 'r', render: (p) => `<b>${rp(p.jumlah)}</b>` },
          ], d.payments) : '<p class="muted small pad">Belum ada pembayaran pada periode ini.</p>'}
        </section>
      </div>
      <section class="card flush"><div class="card-head pad"><h2>Komisi per Motor</h2></div>
        ${lunasRows.length ? table([
          { label: 'Tanggal', render: (r) => `${fmtDate(r.tanggal)}<div class="muted small">${esc(r.no)}</div>` },
          { label: 'Kendaraan', render: (r) => `${plate(r.nopol)}<div class="small">${esc(r.kendaraan || '')}</div>` },
          { label: 'Konsumen', render: (r) => esc(r.konsumen || '-') },
          { label: 'Jasa', cls: 'r', render: (r) => rp(r.jasa) },
          { label: 'Komisi', cls: 'r', render: (r) => `<b>${rp(r.komisi)}</b>` },
        ], lunasRows) : empty('Belum ada servis lunas pada periode ini.')}
      </section>`;
  };
  const sub = () => {
    S.unsub?.();
    const ms = monthsBetween($('#dFrom').value, $('#dTo').value);
    S.unsub = watchMechMonths(mech.id, 'bulanBayar', ms, (list) => { orders = list; draw(); }, (e) => { if ($('#mp')) $('#mp').innerHTML = errHTML(e); });
  };
  bindPeriod(sub);
  $('#pdfBtn').onclick = (e) => downloadMechPDF(mech, $('#dFrom').value, $('#dTo').value, orders, exps, e.currentTarget);
  sub();
}

async function pageMekAccount() {
  const mech = await myMechanic().catch(() => ({ nama: S.staff?.nama }));
  setTitle('Akun Saya');
  view.innerHTML = `<div class="cols"><section class="card"><h2>Akun Saya</h2>
    <dl class="info-list"><dt>Nama</dt><dd>${esc(mech.nama || '-')}</dd><dt>Email</dt><dd>${esc(S.user.email || '-')}</dd><dt>Peran</dt><dd>Mekanik</dd>
    ${mech.spesialis ? `<dt>Keahlian</dt><dd>${esc(mech.spesialis)}</dd>` : ''}</dl>
    <div class="btn-row wrap"><button class="btn sm" id="resetPw">${icon('edit')}Ganti kata sandi (via email)</button>
    <button class="btn sm" data-theme-toggle>Mode terang / gelap</button>
    <button class="btn sm" data-install ${canInstall() ? '' : 'hidden'}>${icon('download')}Install aplikasi</button></div></section>
    <section class="card about"><img src="logo-dark.png" data-logo alt=""><p class="muted small">AutoSepakat Workshop v${VERSION}<br>Copyright © SRISP 2026</p></section></div>`;
  $$('img[data-logo]', view).forEach((i) => (i.src = document.documentElement.dataset.theme === 'light' ? 'logo-light.png' : 'logo-dark.png'));
  $('#resetPw').onclick = async () => { try { await db.resetPassword(S.user.email); toast('Tautan ganti kata sandi dikirim ke ' + S.user.email); } catch (e) { toast(e.message, 'err'); } };
}

/* =========================================================
   JEJAK AKTIVITAS (audit log) — khusus Admin & Management
   ========================================================= */
const RISKY = /hapus|batalkan|harga|diskon|cabut|stok|profil|login|akun|staf|cadangan/i;
async function pageAudit() {
  if (!isAdmin()) { setTitle('Aktivitas'); view.innerHTML = empty('Halaman ini khusus admin.'); return; }
  setTitle('Jejak Aktivitas', '<span class="ro-badge">Tidak bisa diubah / dihapus</span>');
  view.innerHTML = periodPicker('today') + `<div class="toolbar">
      <div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari aksi, nama, no. WO, no. polisi…"></div>
      <select id="fUser" class="inline-select"><option value="">Semua pengguna</option></select>
      <label class="check"><input type="checkbox" id="fRisk"> Hanya aksi sensitif</label></div>
    <div class="card flush" id="list"></div>`;
  let rows = [], key = '';
  const draw = async () => {
    const from = $('#dFrom').value, to = $('#dTo').value;
    if (key !== from + to) {
      $('#list').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
      try { const [a0, a1] = rangeISO(from, to); rows = await db.find('auditLogs', [['at', '>=', a0], ['at', '<=', a1]]); key = from + to; }
      catch (e) { $('#list').innerHTML = errHTML(e); return; }
      rows.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
      const sel = $('#fUser').value;
      const users = [...new Map(rows.map((r) => [r.uid, `${showName(r.nama)} (${roleLabel(r.role)})`])).entries()];
      $('#fUser').innerHTML = '<option value="">Semua pengguna</option>' + users.map(([u, n]) => `<option value="${esc(u)}" ${u === sel ? 'selected' : ''}>${esc(n)}</option>`).join('');
    }
    const q = $('#q').value.trim().toLowerCase(), u = $('#fUser').value, risk = $('#fRisk').checked;
    const f = rows.filter((r) => (!u || r.uid === u) && (!risk || RISKY.test(r.aksi)) && (!q || `${r.aksi} ${r.target} ${r.detail} ${r.nama}`.toLowerCase().includes(q)));
    $('#list').innerHTML = f.length ? table([
      { label: 'Waktu', render: (r) => `<b>${fmtDT(r.at)}</b><div class="muted small">${timeAgo(r.at)}</div>` },
      { label: 'Pengguna', render: (r) => `${esc(showName(r.nama))}<div class="muted small">${roleLabel(r.role)}</div>` },
      { label: 'Aksi', render: (r) => `<b class="${RISKY.test(r.aksi) ? 'low' : ''}">${esc(r.aksi)}</b><div class="small">${esc(r.target || '')}</div>` },
      { label: 'Detail', render: (r) => `<span class="small muted">${esc(r.detail || '')}</span>` },
    ], f) + `<p class="muted small pad">${f.length} aktivitas. Catatan ini otomatis dibuat aplikasi dan tidak dapat diubah atau dihapus oleh siapa pun.</p>` : empty('Tidak ada aktivitas pada periode ini.');
  };
  $('#q').oninput = draw; $('#fUser').onchange = draw; $('#fRisk').onchange = draw;
  bindPeriod(draw);
  draw();
}

/* =========================================================
   PANDUAN PENGGUNAAN (sesuai peran yang login)
   ========================================================= */
function guideFor() {
  const ok = (roles) => roles.includes('all') || (isMekanik() ? roles.includes('mekanik') : roles.includes('office') || (isAdmin() && roles.includes('admin')) || (isKasir() && roles.includes('kasir')));
  return GUIDE.filter((g) => ok(g.roles));
}
function guideHTML(g, open = false) {
  const tmp = document.createElement('div');
  tmp.innerHTML = g.html;
  if (!isAdmin()) tmp.querySelectorAll('[data-role="admin"]').forEach((el) => el.remove());
  return `<details class="g-sec" id="g-${g.id}" ${open ? 'open' : ''}><summary>${icon(g.icon)}<span>${esc(g.title)}</span>${icon('back')}</summary><div class="g-body">${tmp.innerHTML}</div></details>`;
}
async function pageGuide(sec) {
  setTitle('Panduan', `<button class="btn" id="gPrint">${icon('printer')}<span>Cetak / PDF</span></button>`);
  const list = guideFor();
  view.innerHTML = `
    <div class="g-intro card">
      <div>${icon('help')}</div>
      <div><h2>Panduan ${isMekanik() ? 'Mekanik' : roleLabel(S.staff?.role)}</h2>
      <p class="muted small">Ketuk judul untuk membuka. Tombol <b>?</b> di pojok kanan atas setiap halaman langsung membuka panduan halaman tersebut.</p></div>
    </div>
    <div class="toolbar"><div class="search">${icon('search')}<input id="gq" type="search" placeholder="Cari di panduan, mis. stok, kuitansi, komisi…"></div>
      <button class="btn sm" id="gAll">Buka semua</button></div>
    <div id="gList" class="g-list">${list.map((g, i) => guideHTML(g, g.id === sec || (!sec && i === 0))).join('')}</div>
    <p class="muted small center">AutoSepakat Workshop v${VERSION} · Copyright © SRISP 2026</p>`;
  if (sec) setTimeout(() => $('#g-' + sec)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  $('#gq').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    $$('.g-sec').forEach((d) => { const hit = !q || d.textContent.toLowerCase().includes(q); d.hidden = !hit; if (q && hit) d.open = true; });
  };
  $('#gAll').onclick = (e) => { const open = e.target.textContent === 'Buka semua'; $$('.g-sec').forEach((d) => (d.open = open)); e.target.textContent = open ? 'Tutup semua' : 'Buka semua'; };
  $('#gPrint').onclick = () => {
    $('#print-area').innerHTML = `<div class="guide-print"><div class="gp-head"><img src="logo.png" alt=""><div><b>PANDUAN PENGGUNAAN</b><br>${esc(S.settings.nama || 'AutoSepakat Workshop')} · Peran: ${isMekanik() ? 'Mekanik' : roleLabel(S.staff?.role)} · v${VERSION}</div></div>
      ${list.map((g) => { const t = document.createElement('div'); t.innerHTML = g.html; if (!isAdmin()) t.querySelectorAll('[data-role="admin"]').forEach((el) => el.remove()); return `<section><h3>${esc(g.title)}</h3>${t.innerHTML}</section>`; }).join('')}
      <p class="gp-foot">Copyright © SRISP 2026</p></div>`;
    const img = $('#print-area img');
    const go = () => setTimeout(() => window.print(), 80);
    img.complete ? go() : (img.onload = img.onerror = go);
  };
}

/* =========================================================
   PENGGAJIAN (gaji pokok semua karyawan)
   Pola: gaji pokok bulanan (semua karyawan) + komisi (khusus mekanik, menu Komisi)
         + bonus/tunjangan − potongan/kasbon saat membayar.
   Data gaji pokok disimpan di koleksi payroll (rahasia):
     payroll/{uid}           → kasir/admin
     payroll/mek_{mechanicId} → mekanik
   ========================================================= */
const payKeyMek = (mid) => 'mek_' + mid;
const monthName = (m) => (m ? new Date(m + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : '-');
const isSalary = (e) => e.kategori === 'Gaji Karyawan';
const salaryMonth = (e) => e.periodeBulan || String(e.tanggal || '').slice(0, 7);

async function loadPayroll() {
  if (!isAdmin()) return {};
  const list = await db.list('payroll').catch(() => []);
  return Object.fromEntries(list.map((p) => [p.id, Number(p.gajiPokok) || 0]));
}

// Daftar karyawan yang digaji: kasir & admin (bukan Management) + mekanik
async function employees() {
  const [staff, mechanics, pay] = await Promise.all([db.list('staff'), db.list('mechanics'), loadPayroll()]);
  const people = [
    ...staff.filter((s) => ['staf', 'admin'].includes(s.role)).map((s) => ({ key: s.id, nama: showName(s.nama), peran: roleLabel(s.role), staffUid: s.id, hp: s.hp || '', email: s.email || '' })),
    ...mechanics.map((m) => ({ key: payKeyMek(m.id), nama: m.nama, peran: 'Mekanik', mechanicId: m.id, hp: m.hp || '', aktif: m.aktif !== false, fallback: Number(m.gajiPokok) || 0 })),
  ];
  people.forEach((p) => { p.gajiPokok = pay[p.key] ?? p.fallback ?? 0; });
  return people;
}

async function downloadSlip(person, month, payments, btn) {
  if (btn) btn.disabled = true;
  try {
    const blob = await salarySlipPDF({ bengkel: S.settings, nama: person.nama, peran: person.peran, bulan: month, bulanLabel: monthName(month), gajiPokok: person.gajiPokok, komisiInfo: person.komisiInfo || null, payments });
    download(`Slip-Gaji-${person.nama.replace(/\s+/g, '-')}-${month}.pdf`, blob, 'application/pdf', false);
  } catch (e) { toast(e.message, 'err'); } finally { if (btn) btn.disabled = false; }
}

// Hari gajian: tanggal di Pengaturan (default 30); bulan pendek → hari terakhir bulan itu
const lastDayOf = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const paydayOf = (m) => Math.min(Number(S.settings.tanggalGajian) || 30, lastDayOf(m));
const monthRange = (m) => [m + '-01', m + '-' + String(lastDayOf(m)).padStart(2, '0')];
const isKomisi = (e) => e.kategori === 'Komisi Mekanik';
const komisiMonth = (e) => e.periodeBulan || String(e.periodeFrom || e.tanggal || '').slice(0, 7);

async function pagePayroll() {
  if (!isAdmin()) { setTitle('Penggajian'); view.innerHTML = empty('Halaman ini khusus Management/Admin.'); return; }
  setTitle('Penggajian');
  const nowM = today().slice(0, 7);
  view.innerHTML = `<div class="toolbar wrap"><label class="field inline"><span>Bulan</span><input type="month" id="mon" value="${nowM}" max="${nowM}"></label>
    <span class="muted small">Hari gajian: tanggal <b id="pday"></b> · ubah di <a href="#pengaturan">Pengaturan</a>. Mekanik: gaji pokok + komisi dibayar sekaligus.</span></div><div id="pr"><div class="loading"><div class="spinner"></div></div></div>`;
  let people = [], pays = [], mechMap = {}, orders = [], loadedM = '';
  const load = async () => {
    const [ppl, ex, mechs] = await Promise.all([employees(), db.find('expenses', [['kategori', 'in', ['Gaji Karyawan', 'Komisi Mekanik']]]), db.list('mechanics')]);
    people = ppl; pays = ex; mechMap = Object.fromEntries(mechs.map((x) => [x.id, x]));
  };
  const loadOrders = async (m) => {
    if (loadedM === m) return;
    const [f, t] = monthRange(m); const [a0, a1] = rangeISO(f, t);
    orders = await db.find('orders', [['paidAt', '>=', a0], ['paidAt', '<=', a1]]); loadedM = m;
  };
  const mine = (p, e) => e.penerima === p.key || (p.staffUid && e.staffUid === p.staffUid) || (p.mechanicId && e.mechanicId === p.mechanicId);
  const gajiOf = (p, m) => pays.filter((e) => isSalary(e) && salaryMonth(e) === m && mine(p, e));
  const komOf = (p, m) => (p.mechanicId ? pays.filter((e) => isKomisi(e) && komisiMonth(e) === m && mine(p, e)) : []);
  const earned = (p) => {
    if (!p.mechanicId) return { total: 0, n: 0 };
    const os = orders.filter((o) => o.status === 'lunas' && o.mechanicId === p.mechanicId);
    return { total: sum(os, (o) => komisiOf(o, mechMap).nilai), n: os.length };
  };
  const draw = async () => {
    const m = $('#mon').value || nowM;
    $('#pday').textContent = paydayOf(m);
    try { await loadOrders(m); } catch (e) { $('#pr').innerHTML = errHTML(e); return; }
    const rows = people.map((p) => {
      const gs = gajiOf(p, m), ks = komOf(p, m), ek = earned(p);
      const pokokDibayar = sum(gs, (e) => e.rincian?.pokok ?? e.jumlah);
      const komDibayar = sum(ks, (e) => e.jumlah);
      const sisaPokok = Math.max(0, p.gajiPokok - pokokDibayar), sisaKom = Math.max(0, ek.total - komDibayar);
      return { p, ps: [...gs, ...ks].sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || '')), ek, komDibayar, dibayar: sum(gs, (e) => e.jumlah) + komDibayar, sisaPokok, sisaKom, sisa: sisaPokok + sisaKom };
    }).filter((r) => r.p.aktif !== false || r.ps.length);
    const T = sum(rows, (r) => r.p.gajiPokok + r.ek.total), P = sum(rows, (r) => r.dibayar), Sisa = sum(rows, (r) => r.sisa);
    $('#pr').innerHTML = `
      <div class="kpis">
        ${kpi('Total gaji + komisi', rp(T), 'wallet', monthName(m), true)}
        ${kpi('Sudah dibayar', rp(P), 'check', 'termasuk bonus − potongan')}
        ${kpi('Belum dibayar', rp(Sisa), 'clock', `gajian tgl ${paydayOf(m)}`)}
        ${kpi('Karyawan', num(rows.length), 'users')}
      </div>
      <div class="kom-grid">${rows.map((r, i) => `
        <article class="card kom">
          <div class="kom-head"><div class="avatar">${esc(r.p.nama.charAt(0))}</div><div><b>${esc(r.p.nama)}</b><small>${esc(r.p.peran)}</small></div>
            ${!r.p.gajiPokok && !r.ek.total ? '<span class="chip s-lunas">Belum diatur</span>' : r.sisa > 0 ? '<span class="chip s-kerja">Belum lunas</span>' : '<span class="chip s-selesai">Lunas</span>'}</div>
          <div class="kom-big">${rp(r.p.gajiPokok + r.ek.total)}<small class="muted"> bulan ini</small></div>
          <div class="pl">
            <div class="pl-row"><span>Gaji pokok</span><span>${rp(r.p.gajiPokok)}</span></div>
            ${r.p.mechanicId ? `<div class="pl-row"><span>Komisi (${r.ek.n} unit)</span><span>${rp(r.ek.total)}</span></div>` : ''}
            <div class="pl-row"><span>Sudah dibayar</span><span>${rp(r.dibayar)}</span></div>
            <div class="pl-row sub"><span>Sisa</span><span>${rp(r.sisa)}</span></div>
          </div>
          <div class="btn-row wrap">
            <button class="btn sm primary" data-k="pay" data-i="${i}" ${r.p.gajiPokok || r.ek.total ? '' : 'disabled'}>${icon('cash')}Bayar${r.p.mechanicId ? ' gaji + komisi' : ' gaji'}</button>
            <button class="btn sm" data-k="set" data-i="${i}">${icon('edit')}Atur gaji</button>
            <button class="btn sm" data-k="pdf" data-i="${i}" ${r.ps.length ? '' : 'disabled'}>${icon('download')}Slip</button>
            ${r.p.hp && r.ps.length ? `<button class="btn sm wa" data-k="wa" data-i="${i}">${icon('chat')}WA</button>` : ''}
          </div>
        </article>`).join('') || empty('Belum ada karyawan. Tambahkan kasir di Pengaturan › Staf, mekanik di menu Mekanik.')}</div>
      <p class="muted small">Pembayaran otomatis tercatat di Pengeluaran — gaji sebagai <i>Gaji Karyawan</i>, komisi sebagai <i>Komisi Mekanik</i> — dan langsung terlihat di <b>Gaji Saya</b> / portal mekanik. Komisi yang sudah dibayar lebih awal di menu Komisi Mekanik otomatis dikurangkan.</p>`;
    $('#pr').onclick = (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const r = rows[+b.dataset.i];
      if (b.dataset.k === 'set') return modal({
        title: 'Atur Gaji Pokok — ' + r.p.nama, submit: 'Simpan',
        body: fieldsHTML([{ name: 'gajiPokok', label: 'Gaji pokok per bulan (Rp)', type: 'number', step: 50000, required: true, full: true }], { gajiPokok: r.p.gajiPokok })
          + `<p class="muted small">Hanya Management/Admin dan karyawan yang bersangkutan yang bisa melihat angka ini.${r.p.mechanicId ? ' Persentase komisi diatur di menu Mekanik.' : ''}</p>`,
        onSubmit: async (d) => {
          await db.set('payroll', r.p.key, { gajiPokok: d.gajiPokok, nama: r.p.nama, peran: r.p.peran });
          audit('Atur gaji pokok', r.p.nama, `${rp(r.p.gajiPokok)} → ${rp(d.gajiPokok)}`);
          r.p.gajiPokok = d.gajiPokok; draw(); toast('Gaji pokok disimpan');
        },
      });
      if (b.dataset.k === 'pay') {
        const isMek = !!r.p.mechanicId;
        const pd = m + '-' + String(paydayOf(m)).padStart(2, '0');
        return modal({
          title: (isMek ? 'Bayar Gaji + Komisi — ' : 'Bayar Gaji — ') + r.p.nama, submit: 'Simpan pembayaran',
          body: `<div class="pay-total"><span>Sisa ${esc(monthName(m))}</span><strong>${rp(r.sisa)}</strong></div>` + fieldsHTML([
            { name: 'pokok', label: 'Gaji pokok dibayar (Rp)', type: 'number', step: 1000 },
            ...(isMek ? [{ name: 'komisi', label: `Komisi dibayar (Rp) — ${r.ek.n} unit`, type: 'number', step: 1000 }] : []),
            { name: 'bonus', label: 'Bonus / tunjangan / lembur (Rp)', type: 'number', step: 1000 },
            { name: 'potongan', label: 'Potongan / kasbon (Rp)', type: 'number', step: 1000 },
            { name: 'tanggal', label: 'Tanggal bayar', type: 'date', required: true },
            { name: 'metode', label: 'Metode', type: 'select', options: ['Tunai', 'Transfer'] },
            { name: 'keterangan', label: 'Catatan', full: true, placeholder: 'mis. bonus target, potong kasbon' },
          ], { pokok: r.sisaPokok, komisi: r.sisaKom, bonus: 0, potongan: 0, tanggal: today() < pd ? today() : pd })
            + (isMek && r.komDibayar ? `<p class="muted small">Komisi ${rp(r.komDibayar)} sudah dibayar lebih awal bulan ini — sudah dikurangkan.</p>` : '')
            + '<div class="pay-change"><span>Total diterima</span><strong id="tPay">Rp 0</strong></div>',
          onOpen(form) {
            const v = (k) => Number(form[k]?.value) || 0;
            const upd = () => ($('#tPay', form).textContent = rp(Math.max(0, v('pokok') + v('komisi') + v('bonus') - v('potongan'))));
            ['pokok', 'komisi', 'bonus', 'potongan'].forEach((k) => form[k] && (form[k].oninput = upd)); upd();
          },
          onSubmit: async (d) => {
            const kom = isMek ? d.komisi || 0 : 0;
            let gaji = (d.pokok || 0) + (d.bonus || 0) - (d.potongan || 0);
            let komNet = kom;
            if (gaji < 0) { komNet = Math.max(0, kom + gaji); gaji = 0; } // potongan melebihi gaji → dipotong dari komisi
            if (!gaji && !komNet) { toast('Jumlah dibayar masih 0', 'err'); return false; }
            const grp = newUid();
            const base = { tanggal: d.tanggal, metode: d.metode, periodeBulan: m, slipId: grp, penerima: r.p.key, penerimaNama: r.p.nama, oleh: S.staff?.nama || '', olehUid: S.user.uid,
              ...(isMek ? { mechanicId: r.p.mechanicId, mechanicNama: r.p.nama } : { staffUid: r.p.staffUid }) };
            const rincian = { pokok: d.pokok || 0, bonus: d.bonus || 0, potongan: d.potongan || 0, komisi: kom };
            const added = [];
            if (gaji > 0 || !komNet) {
              const exp = { ...base, kategori: 'Gaji Karyawan', jumlah: gaji, rincian, keterangan: `Gaji ${r.p.nama} ${monthName(m)}${d.keterangan ? ' — ' + d.keterangan : ''}` };
              added.push({ id: await db.add('expenses', exp), ...exp });
            }
            if (komNet > 0) {
              const [f, t] = monthRange(m);
              const exp = { ...base, kategori: 'Komisi Mekanik', jumlah: komNet, periodeFrom: f, periodeTo: t < today() ? t : today(), keterangan: `Komisi ${r.p.nama} ${monthName(m)} (${r.ek.n} unit)` + (komNet < kom ? ` — dipotong ${rp(kom - komNet)}` : '') };
              if (!gaji) exp.rincian = rincian;
              added.push({ id: await db.add('expenses', exp), ...exp });
            }
            pays.push(...added);
            const total = gaji + komNet;
            audit(isMek ? 'Bayar gaji + komisi' : 'Bayar gaji', r.p.nama, `${rp(total)} · ${monthName(m)} (pokok ${rp(d.pokok)}${isMek ? `, komisi ${rp(kom)}` : ''}, bonus ${rp(d.bonus)}, potongan ${rp(d.potongan)})`);
            draw(); toast(`${r.p.nama}: ${rp(total)} tercatat`);
          },
        });
      }
      if (b.dataset.k === 'pdf') return downloadSlip({ ...r.p, komisiInfo: r.p.mechanicId ? { n: r.ek.n, total: r.ek.total } : null }, m, r.ps, b);
      if (b.dataset.k === 'wa') {
        const lines = r.ps.map((e) => `• ${fmtDate(e.tanggal)} ${isKomisi(e) ? 'Komisi' : 'Gaji'} (${e.metode || '-'}): ${rp(e.jumlah)}`).join('\n');
        const gs = r.ps.filter(isSalary);
        const bonus = sum(gs, (e) => e.rincian?.bonus || 0), pot = sum(gs, (e) => e.rincian?.potongan || 0);
        window.open(waLink(r.p.hp, `*SLIP GAJI ${monthName(m).toUpperCase()}*\n${S.settings.nama}\n\nNama: ${r.p.nama}\nJabatan: ${r.p.peran}\n\nGaji pokok: ${rp(r.p.gajiPokok)}${r.p.mechanicId ? `\nKomisi (${r.ek.n} unit): ${rp(r.ek.total)}` : ''}${bonus ? `\nBonus: ${rp(bonus)}` : ''}${pot ? `\nPotongan: -${rp(pot)}` : ''}\n\nPembayaran:\n${lines}\n\n*Total diterima: ${rp(r.dibayar)}*${r.sisa ? `\nSisa: ${rp(r.sisa)}` : ''}\n\nTerima kasih atas kerja kerasnya!`), '_blank', 'noopener');
      }
    };
  };
  $('#mon').onchange = draw;
  try { await load(); await draw(); } catch (e) { $('#pr').innerHTML = errHTML(e); }
}

/* ---------- Gaji Saya (kasir & admin) ---------- */
async function pageMyPay() {
  setTitle('Gaji Saya');
  const [payDoc, paysRaw] = await Promise.all([db.get('payroll', S.user.uid).catch(() => null), db.find('expenses', [['staffUid', '==', S.user.uid]])]);
  const gp = Number(payDoc?.gajiPokok) || 0;
  const pays = paysRaw.filter(isSalary).sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  const nowM = today().slice(0, 7);
  const thisM = pays.filter((e) => salaryMonth(e) === nowM);
  const pokokM = sum(thisM, (e) => e.rincian?.pokok ?? e.jumlah);
  const months = [...new Set(pays.map(salaryMonth))].sort().reverse();
  const me = { nama: S.staff?.nama || '', peran: roleLabel(S.staff?.role), gajiPokok: gp };
  view.innerHTML = `
    <div class="kpis">
      ${kpi('Gaji pokok', rp(gp), 'wallet', 'per bulan', true)}
      ${kpi('Diterima bulan ini', rp(sum(thisM, (e) => e.jumlah)), 'check', monthName(nowM))}
      ${kpi('Sisa bulan ini', rp(Math.max(0, gp - pokokM)), 'clock')}
      ${kpi('Total diterima', rp(sum(pays, (e) => e.jumlah)), 'cash', `${pays.length} pembayaran`)}
    </div>
    ${!gp ? '<div class="hint">Gaji pokok Anda belum diatur. Hubungi Management.</div>' : ''}
    <section class="card flush"><div class="card-head pad"><h2>Riwayat Gaji</h2></div>
      ${months.length ? months.map((m) => {
        const ps = pays.filter((e) => salaryMonth(e) === m);
        return `<div class="pay-month"><div class="pm-head"><b>${esc(monthName(m))}</b><span>${rp(sum(ps, (e) => e.jumlah))}</span><button class="btn sm" data-slip="${m}">${icon('download')}Slip PDF</button></div>
          ${table([
            { label: 'Tanggal', render: (e) => fmtDate(e.tanggal) },
            { label: 'Rincian', render: (e) => `<span class="small">${e.rincian ? `Pokok ${rp(e.rincian.pokok)}${e.rincian.bonus ? ` · Bonus ${rp(e.rincian.bonus)}` : ''}${e.rincian.potongan ? ` · Potongan ${rp(e.rincian.potongan)}` : ''}` : esc(e.keterangan || '-')}</span>` },
            { label: 'Metode', render: (e) => esc(e.metode || '-') },
            { label: 'Diterima', cls: 'r', render: (e) => `<b>${rp(e.jumlah)}</b>` },
          ], ps)}</div>`;
      }).join('') : empty('Belum ada pembayaran gaji.')}
    </section>
    <p class="muted small">Data ini hanya bisa dilihat oleh Anda dan Management.</p>`;
  $$('[data-slip]').forEach((b) => (b.onclick = () => downloadSlip(me, b.dataset.slip, pays.filter((e) => salaryMonth(e) === b.dataset.slip), b)));
}

/* =========================================================
   PENGINGAT SERVIS (WhatsApp, kirim satu per satu — aman dari blokir)
   Data di kendaraan: servisTerakhir (ISO), servisKm, servisKet, pemilikNama, pemilikHp,
   diingatkanUntuk (= servisTerakhir saat diingatkan), ingatOff (jangan ingatkan).
   Query hanya satu kolom (servisTerakhir) → tanpa index tambahan.
   ========================================================= */
const INGAT_TPL = 'Halo {nama}, salam dari {bengkel}.\n\nMotor {nopol} ({motor}) terakhir servis pada {tanggal}{servis}. Sudah waktunya servis berkala agar motor tetap prima dan aman dipakai.\n\nBooking jadwal servis di sini:\n{link}\n\nTerima kasih.\n(Balas STOP jika tidak ingin menerima pengingat)';
const ingatHari = () => Math.max(7, Number(S.settings.ingatHari) || 60);
const vehServisPatch = (o) => ({
  servisTerakhir: o.paidAt || nowISO(), servisKm: Number(o.km) || 0,
  servisKet: (o.items || []).filter((i) => i.type === 'jasa').map((i) => i.nama).slice(0, 3).join(', ') || o.keluhan || '',
  pemilikNama: o.customerNama || '', pemilikHp: o.hp || '',
});
function ingatText(v) {
  const motor = v.motor || `${v.merk || ''} ${v.tipe || ''}`.trim() || 'Anda';
  const map = {
    nama: v.pemilikNama || 'Bapak/Ibu', bengkel: S.settings.nama, nopol: v.nopol, motor,
    tanggal: new Date(v.servisTerakhir).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }), servis: v.servisKet ? ` (${v.servisKet})` : '', km: v.servisKm ? num(v.servisKm) + ' km' : '-',
    link: new URL('booking.html', location.href).href,
  };
  return String(S.settings.ingatTemplate || INGAT_TPL).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
}
// Kendaraan jatuh tempo: servis terakhir antara (hari ini − interval − 180 hari) s/d (hari ini − interval)
async function dueVehicles(extraDays = 180) {
  const cut = addDays(today(), -ingatHari());
  const [a0] = rangeISO(addDays(cut, -extraDays), cut), [, a1] = rangeISO(cut, cut);
  return db.find('vehicles', [['servisTerakhir', '>=', a0], ['servisTerakhir', '<=', a1]]);
}
const isReminded = (v) => v.diingatkanUntuk && v.diingatkanUntuk === v.servisTerakhir;
async function countDue() {
  const key = 'as_due_' + today();
  try { const c = sessionStorage.getItem(key); if (c !== null) return +c; } catch {}
  const n = (await dueVehicles()).filter((v) => !v.ingatOff && !isReminded(v)).length;
  try { sessionStorage.setItem(key, String(n)); } catch {}
  return n;
}

async function pageReminder() {
  setTitle('Pengingat Servis', isAdmin() ? `<button class="btn" id="ingSet">${icon('sliders')}<span>Atur pesan</span></button>` : '');
  let tab = 'perlu', rows = [], extra = 180;
  view.innerHTML = `<div class="hint">${icon('bell')}<div>Konsumen yang servis terakhirnya sudah lewat <b>${ingatHari()} hari</b>. Tekan <b>Kirim WA</b> — pesan sudah terisi, tinggal tekan kirim di WhatsApp. Kirim satu per satu agar nomor bengkel aman.</div></div>
    <div class="tabs" id="tabs"></div>
    <div class="toolbar"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari nama, no. polisi, motor…"></div>
      <select id="rng" class="inline-select"><option value="180">Jatuh tempo ≤ 6 bulan</option><option value="365">≤ 1 tahun</option><option value="730">≤ 2 tahun</option></select></div>
    <div id="list"><div class="loading"><div class="spinner"></div></div></div>`;
  const load = async () => {
    $('#list').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    try { rows = await dueVehicles(extra); } catch (e) { $('#list').innerHTML = errHTML(e); return false; }
    try { sessionStorage.removeItem('as_due_' + today()); } catch {}
  };
  const late = (v) => Math.max(0, Math.round((Date.now() - new Date(v.servisTerakhir)) / 864e5) - ingatHari());
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase(), qp = normPlate(q);
    const groups = { perlu: rows.filter((v) => !v.ingatOff && !isReminded(v)), sudah: rows.filter((v) => !v.ingatOff && isReminded(v)), off: rows.filter((v) => v.ingatOff) };
    $('#tabs').innerHTML = [['perlu', 'Perlu diingatkan'], ['sudah', 'Sudah diingatkan'], ['off', 'Tidak diingatkan']]
      .map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}<span>${groups[k].length}</span></button>`).join('');
    setBadge('pengingat', groups.perlu.length);
    const list = groups[tab].filter((v) => !q || (qp && normPlate(v.nopol).includes(qp)) || [v.pemilikNama, v.merk, v.tipe, v.servisKet].some((x) => String(x || '').toLowerCase().includes(q)))
      .sort((a, b) => (a.servisTerakhir || '').localeCompare(b.servisTerakhir || ''));
    $('#list').innerHTML = list.length ? `<div class="card flush">${table([
      { label: 'Konsumen', render: (v) => `<b>${esc(v.pemilikNama || '-')}</b><div class="muted small">${v.pemilikHp ? esc(v.pemilikHp) : '<span class="neg">No. HP kosong</span>'}</div>` },
      { label: 'Kendaraan', render: (v) => `${plate(v.nopol)}<div class="small">${esc(`${v.merk || ''} ${v.tipe || ''}`.trim())}</div>` },
      { label: 'Servis terakhir', render: (v) => `${fmtDate(v.servisTerakhir)}<div class="muted small">${esc(v.servisKet || '-')}${v.servisKm ? ' · ' + num(v.servisKm) + ' km' : ''}</div>` },
      { label: 'Lewat', cls: 'r', render: (v) => `<b class="${late(v) > 30 ? 'neg' : ''}">${late(v)} hari</b>${isReminded(v) && v.diingatkanAt ? `<div class="muted small">diingatkan ${fmtDate(v.diingatkanAt)}${v.diingatkanOleh ? ' · ' + esc(showName(v.diingatkanOleh)) : ''}</div>` : ''}` },
      { label: '', cls: 'r nowrap', render: (v) => tab === 'off'
          ? `<button class="btn sm" data-on="${v.id}">${icon('undo')}Aktifkan lagi</button>`
          : `${v.pemilikHp ? `<button class="btn sm wa" data-wa="${v.id}">${icon('chat')}${tab === 'sudah' ? 'Kirim lagi' : 'Kirim WA'}</button>` : `<a class="btn sm ghost" href="#pelanggan/${v.customerId}">${icon('edit')}Isi No. HP</a>`}
             ${tab === 'perlu' ? `<button class="icon-btn" data-done="${v.id}" title="Tandai sudah diingatkan">${icon('check')}</button>` : ''}
             <button class="icon-btn" data-off="${v.id}" title="Jangan ingatkan lagi">${icon('x')}</button>` },
    ], list)}</div>` : empty(tab === 'perlu' ? 'Tidak ada konsumen yang perlu diingatkan. 👍' : 'Tidak ada data.');
  };
  const mark = async (v, patch, msg) => { await db.update('vehicles', v.id, patch); Object.assign(v, patch); draw(); if (msg) toast(msg); };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; draw(); } };
  $('#q').oninput = draw;
  $('#rng').onchange = async () => { extra = +$('#rng').value; if ((await load()) !== false) draw(); };
  $('#list').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const v = rows.find((x) => x.id === (b.dataset.wa || b.dataset.done || b.dataset.off || b.dataset.on)); if (!v) return;
    if (b.dataset.wa) {
      window.open(waLink(v.pemilikHp, ingatText(v)), '_blank', 'noopener');
      await mark(v, { diingatkanUntuk: v.servisTerakhir, diingatkanAt: nowISO(), diingatkanOleh: S.staff?.nama || '' });
      audit('Kirim pengingat servis', `${v.nopol} · ${v.pemilikNama || ''}`);
    }
    if (b.dataset.done) await mark(v, { diingatkanUntuk: v.servisTerakhir, diingatkanAt: nowISO(), diingatkanOleh: S.staff?.nama || '' }, 'Ditandai sudah diingatkan');
    if (b.dataset.off && (await confirmBox(`Jangan kirim pengingat lagi untuk ${v.nopol} (${v.pemilikNama || '-'})?`, 'Ya'))) {
      await mark(v, { ingatOff: true }, 'Tidak akan diingatkan lagi'); audit('Matikan pengingat servis', v.nopol);
    }
    if (b.dataset.on) { await mark(v, { ingatOff: false }, 'Pengingat aktif lagi'); }
  };
  $('#ingSet') && ($('#ingSet').onclick = () => modal({
    title: 'Pengaturan Pengingat Servis', submit: 'Simpan', wide: true,
    body: fieldsHTML([
      { name: 'ingatHari', label: 'Ingatkan setelah (hari sejak servis terakhir)', type: 'number', min: 7, required: true },
      { name: 'ingatTemplate', label: 'Isi pesan WhatsApp', type: 'textarea', rows: 9, full: true },
    ], { ingatHari: ingatHari(), ingatTemplate: S.settings.ingatTemplate || INGAT_TPL })
      + `<p class="muted small">Kode otomatis: <code>{nama}</code> <code>{nopol}</code> <code>{motor}</code> <code>{tanggal}</code> <code>{servis}</code> <code>{km}</code> <code>{bengkel}</code> <code>{link}</code> (link booking online).</p>
      <div class="btn-row"><button type="button" class="btn sm ghost" id="tplReset">Kembalikan pesan bawaan</button></div>`,
    onOpen(form) { $('#tplReset', form).onclick = () => (form.ingatTemplate.value = INGAT_TPL); },
    onSubmit: async (d) => {
      await db.set('settings', 'bengkel', { ...S.settings, ...d });
      audit('Ubah pengaturan pengingat servis', `${d.ingatHari} hari`);
      S.settings = { ...S.settings, ...d }; toast('Pengaturan disimpan'); router();
    },
  }));
  if ((await load()) !== false) draw();
}

/* =========================================================
   LAPORAN
   ========================================================= */
async function pageReport() {
  const adm = isAdmin();
  setTitle('Laporan', adm ? `<button class="btn" id="btnCsv">${icon('download')}<span>Unduh Excel</span></button>` : '');
  const [mechanics, costs] = await Promise.all([db.list('mechanics'), loadCosts()]);
  let orders = [], expenses = [], loadedKey = '';
  const modalOf = (i) => (i.modal !== undefined ? Number(i.modal) || 0 : costs[i.refId] || 0);
  const mechMap = Object.fromEntries(mechanics.map((m) => [m.id, m]));
  const t = today();
  const first = t.slice(0, 8) + '01';
  view.innerHTML = `
    <div class="toolbar wrap">
      <div class="seg" id="quick"><button data-q="today" class="on">Hari ini</button><button data-q="7">7 hari</button><button data-q="month">Bulan ini</button><button data-q="last">Bulan lalu</button></div>
      <label class="field inline"><span>Dari</span><input type="date" id="dFrom" value="${t}" max="${t}"></label>
      <label class="field inline"><span>Sampai</span><input type="date" id="dTo" value="${t}"></label>
    </div>
    <div id="rep"></div>`;

  let paid = [];
  const draw = async () => {
    const from = $('#dFrom').value, to = $('#dTo').value;
    if (loadedKey !== from + to) {
      $('#rep').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
      try {
        const [a0, a1] = rangeISO(from, to);
        [orders, expenses] = await Promise.all([db.find('orders', [['paidAt', '>=', a0], ['paidAt', '<=', a1]]), adm ? db.find('expenses', [['tanggal', '>=', from], ['tanggal', '<=', to]]) : []]);
        loadedKey = from + to;
      } catch (e) { $('#rep').innerHTML = errHTML(e); return; }
    }
    paid = orders.filter((o) => o.status === 'lunas' && dayKey(o.paidAt) >= from && dayKey(o.paidAt) <= to)
      .sort((a, b) => (a.paidAt || '').localeCompare(b.paidAt || ''));
    const items = paid.flatMap((o) => (o.items || []).map((i) => ({ ...i, o })));
    const jasaT = sum(items.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
    const partT = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
    const hpp = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * modalOf(i));
    const dJasa = sum(items.filter((i) => i.type === 'jasa'), (i) => itemDisc(i.o, i));
    const dPart = sum(items.filter((i) => i.type === 'part'), (i) => itemDisc(i.o, i));
    const dNota = sum(paid, (o) => o.diskon);
    const disk = dJasa + dPart + dNota;
    const nJual = paid.filter(isJual).length;
    const total = sum(paid, (o) => o.total);
    const komisiT = sum(paid, (o) => komisiOf(o, mechMap).nilai);
    const exps = expenses.filter((e) => e.tanggal >= from && e.tanggal <= to);
    const opex = exps.filter((e) => !NON_OPS.includes(e.kategori));
    const opexT = sum(opex, (e) => e.jumlah);
    const labaKotor = total - hpp;
    const labaBersih = labaKotor - komisiT - opexT;
    const keluarT = sum(exps, (e) => e.jumlah);
    const opexCat = [...opex.reduce((m, e) => m.set(e.kategori, (m.get(e.kategori) || 0) + (Number(e.jumlah) || 0)), new Map())].sort((a, b) => b[1] - a[1]);

    const group = (arr, keyFn, init) => { const m = new Map(); arr.forEach((x) => { const k = keyFn(x); if (!m.has(k)) m.set(k, init(k)); m.get(k).add(x); }); return [...m.values()]; };
    const perDay = group(paid, (o) => dayKey(o.paidAt), (k) => ({ k, n: 0, t: 0, add(o) { this.n++; this.t += o.total; } }));
    const perMech = group(paid.filter((o) => o.mechanicId), (o) => o.mechanicNama || '-', (k) => ({ k, n: 0, jasa: 0, t: 0, add(o) { this.n++; this.t += o.total; this.jasa += sum((o.items || []).filter((i) => i.type === 'jasa'), (i) => lineNet(o, i)); } })).sort((a, b) => b.jasa - a.jasa);
    const perPay = group(paid, (o) => o.metodeBayar || '-', (k) => ({ k, n: 0, t: 0, add(o) { this.n++; this.t += o.total; } })).sort((a, b) => b.t - a.t);
    const top = (type) => group(items.filter((i) => i.type === type), (i) => i.nama, (k) => ({ k, q: 0, t: 0, add(i) { this.q += i.qty; this.t += lineNet(i.o, i); } })).sort((a, b) => b.q - a.q).slice(0, 10);
    const maxDay = Math.max(1, ...perDay.map((d) => d.t));

    const mini = (title, cols, rows) => `<section class="card flush"><div class="card-head pad"><h2>${title}</h2></div>${rows.length ? table(cols, rows) : '<p class="muted small pad">Tidak ada data.</p>'}</section>`;
    $('#rep').innerHTML = `
      ${!adm ? `<div class="kpis">
        ${kpi('Total pendapatan', rp(total), 'cash', `${fmtDate(from)} – ${fmtDate(to)}`, true)}
        ${kpi('Transaksi lunas', num(paid.length), 'wrench')}
        ${kpi('Rata-rata / transaksi', rp(paid.length ? total / paid.length : 0), 'chart')}
        ${kpi('Diskon', rp(disk), 'tag', nJual ? `${nJual} penjualan langsung` : '')}
      </div>` : `<div class="kpis six">
        ${kpi('Total pendapatan', rp(total), 'cash', `${fmtDate(from)} – ${fmtDate(to)}`, true)}
        ${kpi('Transaksi lunas', num(paid.length), 'wrench', `rata-rata ${rp(paid.length ? total / paid.length : 0)}`)}
        ${kpi('Laba kotor', rp(labaKotor), 'chart', 'pendapatan − modal sparepart')}
        ${kpi('Komisi mekanik', rp(komisiT), 'percent')}
        ${kpi('Biaya operasional', rp(opexT), 'wallet', `${opex.length} catatan pengeluaran`)}
        ${kpi('Laba bersih', `<span class="${labaBersih < 0 ? 'neg' : 'pos'}">${rp(labaBersih)}</span>`, 'cash', labaBersih < 0 ? 'rugi pada periode ini' : 'setelah komisi & biaya')}
      </div>
      <div class="grid-2 top0">
        <section class="card"><div class="card-head"><h2>Laba Rugi</h2>${isAdmin() ? '<a href="#pengeluaran">Pengeluaran →</a>' : ''}</div>
          <div class="pl">
            <div class="pl-row"><span>Pendapatan jasa</span><span>${rp(jasaT)}</span></div>
            <div class="pl-row"><span>Penjualan sparepart</span><span>${rp(partT)}</span></div>
            <div class="pl-row minus"><span>Diskon jasa</span><span>− ${rp(dJasa)}</span></div>
            <div class="pl-row minus"><span>Diskon sparepart</span><span>− ${rp(dPart)}</span></div>
            <div class="pl-row minus"><span>Diskon nota</span><span>− ${rp(dNota)}</span></div>
            <div class="pl-row sub"><span>Total pendapatan</span><span>${rp(total)}</span></div>
            <div class="pl-row minus"><span>Modal sparepart terjual (HPP)</span><span>− ${rp(hpp)}</span></div>
            <div class="pl-row sub"><span>Laba kotor</span><span>${rp(labaKotor)}</span></div>
            <div class="pl-row minus"><span>Komisi mekanik</span><span>− ${rp(komisiT)}</span></div>
            ${opexCat.map(([k, v]) => `<div class="pl-row minus"><span>${esc(k)}</span><span>− ${rp(v)}</span></div>`).join('') || '<div class="pl-row minus"><span>Biaya operasional</span><span>− Rp 0</span></div>'}
            <div class="pl-row grand ${labaBersih < 0 ? 'neg' : 'pos'}"><span>Laba bersih</span><span>${rp(labaBersih)}</span></div>
          </div>
        </section>
        <section class="card"><div class="card-head"><h2>Arus Kas</h2></div>
          <div class="pl">
            <div class="pl-row"><span>Uang masuk (transaksi lunas)</span><span>${rp(total)}</span></div>
            ${[...exps.reduce((m, e) => m.set(e.kategori, (m.get(e.kategori) || 0) + (Number(e.jumlah) || 0)), new Map())].sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="pl-row minus"><span>${esc(k)}</span><span>− ${rp(v)}</span></div>`).join('')}
            <div class="pl-row sub"><span>Total uang keluar</span><span>− ${rp(keluarT)}</span></div>
            <div class="pl-row grand ${total - keluarT < 0 ? 'neg' : 'pos'}"><span>Arus kas bersih</span><span>${rp(total - keluarT)}</span></div>
          </div>
          <p class="muted small">Laba bersih memakai modal sparepart yang <i>terjual</i> dan komisi yang <i>terhitung</i>. Arus kas memakai uang yang benar-benar keluar (termasuk belanja stok & komisi yang sudah dibayar).</p>
        </section>
      </div>`}
      <section class="card"><div class="card-head"><h2>Pendapatan Harian</h2></div>
        ${perDay.length ? `<div class="bars">${perDay.map((d) => `<div class="bar-row"><span>${fmtDate(d.k)}</span><div class="bar"><i style="width:${(d.t / maxDay) * 100}%"></i></div><b>${rp(d.t)}</b><small>${d.n} trx</small></div>`).join('')}</div>` : '<p class="muted small">Tidak ada transaksi pada periode ini.</p>'}
      </section>
      <div class="grid-2">
        ${mini('Kinerja Mekanik', [{ label: 'Mekanik', render: (r) => esc(r.k) }, { label: 'Unit', cls: 'r', render: (r) => r.n }, { label: 'Jasa', cls: 'r', render: (r) => rp(r.jasa) }, { label: 'Total', cls: 'r', render: (r) => rp(r.t) }], perMech)}
        ${mini('Metode Pembayaran', [{ label: 'Metode', render: (r) => esc(r.k) }, { label: 'Transaksi', cls: 'r', render: (r) => r.n }, { label: 'Total', cls: 'r', render: (r) => rp(r.t) }], perPay)}
        ${mini('Sparepart Terlaris', [{ label: 'Sparepart', render: (r) => esc(r.k) }, { label: 'Qty', cls: 'r', render: (r) => num(r.q) }, { label: 'Omzet', cls: 'r', render: (r) => rp(r.t) }], top('part'))}
        ${mini('Jasa Terbanyak', [{ label: 'Jasa', render: (r) => esc(r.k) }, { label: 'Qty', cls: 'r', render: (r) => num(r.q) }, { label: 'Omzet', cls: 'r', render: (r) => rp(r.t) }], top('jasa'))}
      </div>
      ${mini('Daftar Transaksi', [
        { label: 'Waktu', render: (o) => `${fmtDT(o.paidAt)}<div class="muted small">${esc(o.no)}</div>` },
        { label: 'Kendaraan', render: (o) => plate(o.nopol) },
        { label: 'Pelanggan', render: (o) => esc(o.customerNama) },
        { label: 'Metode', render: (o) => esc(o.metodeBayar || '-') },
        { label: 'Total', cls: 'r', render: (o) => `<b>${rp(o.total)}</b>` },
      ], [...paid].reverse())}`;
  };

  $('#quick').onclick = (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    $$('#quick button').forEach((x) => x.classList.toggle('on', x === b));
    const d = new Date();
    if (b.dataset.q === 'today') { $('#dFrom').value = t; $('#dTo').value = t; }
    if (b.dataset.q === '7') { $('#dFrom').value = addDays(t, -6); $('#dTo').value = t; }
    if (b.dataset.q === 'month') { $('#dFrom').value = first; $('#dTo').value = t; }
    if (b.dataset.q === 'last') {
      const s = new Date(d.getFullYear(), d.getMonth() - 1, 1), e2 = new Date(d.getFullYear(), d.getMonth(), 0);
      $('#dFrom').value = dayKey(s.toISOString()); $('#dTo').value = dayKey(e2.toISOString());
    }
    draw();
  };
  $('#dFrom').onchange = $('#dTo').onchange = () => { $$('#quick button').forEach((x) => x.classList.remove('on')); draw(); };
  $('#btnCsv') && ($('#btnCsv').onclick = async () => {
    const btn = $('#btnCsv'); btn.disabled = true;
    try {
      const from = $('#dFrom').value, to = $('#dTo').value;
      const per = `Periode ${fmtDate(from)} – ${fmtDate(to)} · ${S.settings.nama} · diunduh ${fmtDT(nowISO())}`;
      const its = (o, ty) => sum((o.items || []).filter((i) => i.type === ty), (i) => i.qty * i.harga);
      const dIt = (ty) => sum(items.filter((i) => i.type === ty), (i) => itemDisc(i.o, i));
      const items = paid.flatMap((o) => (o.items || []).map((i) => ({ ...i, o })));
      const jasaT = sum(items.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
      const partT = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
      const hpp = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * modalOf(i));
      const total = sum(paid, (o) => o.total), dNota = sum(paid, (o) => o.diskon);
      const komisiT = sum(paid, (o) => komisiOf(o, mechMap).nilai);
      const exps = expenses.filter((e) => e.tanggal >= from && e.tanggal <= to).sort((x, y) => x.tanggal.localeCompare(y.tanggal));
      const opex = exps.filter((e) => !NON_OPS.includes(e.kategori));
      const opexCat = [...opex.reduce((m, e) => m.set(e.kategori, (m.get(e.kategori) || 0) + (Number(e.jumlah) || 0)), new Map())];
      const labaBersih = total - hpp - komisiT - sum(opex, (e) => e.jumlah);
      const byDay = [...paid.reduce((m, o) => { const k = dayKey(o.paidAt); const v = m.get(k) || { n: 0, j: 0, p: 0, d: 0, t: 0 }; v.n++; v.j += its(o, 'jasa'); v.p += its(o, 'part'); v.d += discTotal(o); v.t += o.total; return m.set(k, v); }, new Map())];
      const byMech = mechanics.map((m) => { const os = paid.filter((o) => o.mechanicId === m.id); return [m.nama, os.length, sum(os, (o) => sum((o.items || []).filter((i) => i.type === 'jasa'), (i) => lineNet(o, i))), sum(os, (o) => sum((o.items || []).filter((i) => i.type === 'part'), (i) => lineNet(o, i))), sum(os, (o) => komisiOf(o, mechMap).nilai)]; }).filter((r) => r[1]);
      const byPart = [...items.filter((i) => i.type === 'part').reduce((m, i) => { const v = m.get(i.nama) || { q: 0, t: 0, h: 0 }; v.q += i.qty; v.t += lineNet(i.o, i); v.h += i.qty * modalOf(i); return m.set(i.nama, v); }, new Map())].sort((x, y) => y[1].q - x[1].q);
      const sheets = [
        { name: 'Ringkasan', title: 'LAPORAN LABA RUGI', subtitle: per, columns: [{ label: 'Keterangan', width: 42 }, { label: 'Jumlah', width: 22, type: 'money' }],
          rows: [['Pendapatan jasa', jasaT], ['Penjualan sparepart', partT], ['Diskon jasa', -dIt('jasa')], ['Diskon sparepart', -dIt('part')], ['Diskon nota', -dNota], ['TOTAL PENDAPATAN', total], ['Modal sparepart terjual (HPP)', -hpp], ['LABA KOTOR', total - hpp], ['Komisi mekanik', -komisiT],
            ...opexCat.map(([k, v]) => [k, -v])],
          totals: ['LABA BERSIH', labaBersih] },
        { name: 'Transaksi', title: 'DAFTAR TRANSAKSI LUNAS', subtitle: per,
          columns: [{ label: 'No. WO', width: 18 }, { label: 'Tanggal Bayar', width: 18 }, { label: 'No. Polisi', width: 13 }, { label: 'Kendaraan', width: 20 }, { label: 'Pelanggan', width: 22 }, { label: 'Mekanik', width: 18 },
            { label: 'Jasa', width: 14, type: 'money' }, { label: 'Sparepart', width: 14, type: 'money' }, { label: 'Diskon', width: 12, type: 'money' }, { label: 'Total', width: 15, type: 'money' }, { label: 'Metode', width: 11 }, { label: 'Kasir', width: 16 }],
          rows: paid.map((o) => [o.no, fmtDT(o.paidAt), isJual(o) ? '-' : o.nopol, isJual(o) ? 'Penjualan langsung' : o.kendaraan, o.customerNama, o.mechanicNama || '-', its(o, 'jasa'), its(o, 'part'), discTotal(o), o.total, o.metodeBayar, showName(o.kasir)]),
          totals: ['TOTAL', '', '', '', '', '', 'SUM', 'SUM', 'SUM', 'SUM', '', ''] },
        { name: 'Harian', title: 'PENDAPATAN HARIAN', subtitle: per,
          columns: [{ label: 'Tanggal', width: 18 }, { label: 'Transaksi', width: 11, type: 'int' }, { label: 'Jasa', width: 15, type: 'money' }, { label: 'Sparepart', width: 15, type: 'money' }, { label: 'Diskon', width: 13, type: 'money' }, { label: 'Total', width: 16, type: 'money' }],
          rows: byDay.map(([k, v]) => [fmtDate(k), v.n, v.j, v.p, v.d, v.t]), totals: ['TOTAL', 'SUM', 'SUM', 'SUM', 'SUM', 'SUM'] },
        { name: 'Mekanik', title: 'KINERJA & KOMISI MEKANIK', subtitle: per,
          columns: [{ label: 'Mekanik', width: 22 }, { label: 'Unit', width: 9, type: 'int' }, { label: 'Nilai Jasa', width: 15, type: 'money' }, { label: 'Nilai Sparepart', width: 16, type: 'money' }, { label: 'Komisi', width: 15, type: 'money' }],
          rows: byMech, totals: ['TOTAL', 'SUM', 'SUM', 'SUM', 'SUM'] },
        { name: 'Sparepart', title: 'PENJUALAN SPAREPART', subtitle: per,
          columns: [{ label: 'Sparepart', width: 34 }, { label: 'Qty', width: 8, type: 'int' }, { label: 'Omzet', width: 15, type: 'money' }, { label: 'Modal (HPP)', width: 15, type: 'money' }, { label: 'Laba', width: 15, type: 'money' }],
          rows: byPart.map(([k, v]) => [k, v.q, v.t, v.h, v.t - v.h]), totals: ['TOTAL', 'SUM', 'SUM', 'SUM', 'SUM'] },
        { name: 'Pengeluaran', title: 'PENGELUARAN', subtitle: per,
          columns: [{ label: 'Tanggal', width: 14 }, { label: 'Kategori', width: 22 }, { label: 'Keterangan', width: 40 }, { label: 'Metode', width: 11 }, { label: 'Dicatat oleh', width: 16 }, { label: 'Jumlah', width: 16, type: 'money' }],
          rows: exps.map((e) => [fmtDate(e.tanggal), e.kategori, e.keterangan || '', e.metode || '', showName(e.oleh) || '', Number(e.jumlah) || 0]), totals: ['TOTAL', '', '', '', '', 'SUM'] },
      ];
      download(`Laporan-AutoSepakat-${from}_${to}.xlsx`, await buildXlsx(sheets));
      audit('Unduh laporan Excel', `${from} s/d ${to}`);
      toast('Laporan Excel diunduh');
    } catch (e) { toast(e.message, 'err'); } finally { btn.disabled = false; }
  });
  draw();
}

/* =========================================================
   PENGATURAN
   ========================================================= */
async function pageSettings() {
  setTitle(isAdmin() ? 'Pengaturan' : 'Akun Saya');
  const staff = isAdmin() ? await db.list('staff') : [];
  const url = new URL('booking.html', location.href).href;
  view.innerHTML = `
  <div class="cols">
    <div class="stack">
      ${!isAdmin() ? '' : `<section class="card"><h2>Profil Bengkel</h2>
        <form id="fSet">${fieldsHTML([
          { name: 'nama', label: 'Nama bengkel', required: true, full: true },
          { name: 'alamat', label: 'Alamat', type: 'textarea', rows: 2, full: true },
          { name: 'hp', label: 'No. Telp / WhatsApp bengkel', type: 'tel' },
          { name: 'jamBuka', label: 'Jam buka', placeholder: 'Senin–Sabtu, 08.00–17.00' },
          { name: 'jamTutupKas', label: 'Jam pengingat tutup kas', type: 'time', placeholder: '17:00' },
          { name: 'tanggalGajian', label: 'Tanggal gajian (gaji + komisi)', type: 'number', min: 1, attrs: 'max="31"', placeholder: '30' },
          { name: 'catatanNota', label: 'Catatan di nota', type: 'textarea', rows: 2, full: true, placeholder: 'Garansi servis 7 hari…' },
        ], S.settings)}
        <div class="form-actions"><button class="btn primary" type="submit">Simpan</button></div></form>
      </section>`}
      ${isAdmin() ? `<section class="card flush"><div class="card-head pad"><h2>Staf & Hak Akses</h2><div class="btn-row">
          <button class="btn sm primary" id="addStaff">${icon('plus')}Buat akun staf</button>
          <button class="btn sm ghost" id="addStaffUid">Tambah via UID</button></div></div>
        ${table([
          { label: 'Nama', render: (s) => `<b>${esc(showName(s.nama))}</b><div class="muted small">${esc(s.email || '')}</div>` },
          { label: 'Peran', render: (s) => `<span class="chip ${{ staf: 's-antri', mekanik: 's-kerja', admin: 's-selesai' }[s.role] || 's-lunas'}">${roleLabel(s.role)}</span>` },
          { label: '', cls: 'r', render: (s) => (s.id === S.user.uid ? '<span class="muted small">Anda</span>'
              : s.role === 'superadmin' || (s.email || '').toLowerCase() === SUPER ? '<span class="muted small">Management</span>'
              : s.role === 'admin' && !isSuper() ? '<span class="muted small">—</span>'
              : `<button class="icon-btn" data-rmstaff="${s.id}" title="Cabut akses">${icon('trash')}</button>`) },
        ], staff.sort((a, b) => (a.role === 'superadmin' ? -1 : b.role === 'superadmin' ? 1 : String(a.nama).localeCompare(String(b.nama)))))}
        <p class="muted small pad"><b>Kasir</b>: servis, pembayaran, booking, pelanggan (tanpa hapus), catat pengeluaran — tanpa akses modal, laba, harga & data master.
        <b>Admin</b>: akses penuh kecuali mengelola Management. <b>Mekanik</b>: dibuat dari menu Mekanik › Login, hanya melihat datanya sendiri.</p></section>` : ''}
    </div>
    <div class="stack">
      <section class="card"><h2>Notifikasi Booking</h2>
        <p class="small">Perangkat ini: <b id="nStat"></b></p>
        <div class="btn-row wrap"><button class="btn sm primary" id="nOn">${icon('bell')}Aktifkan di perangkat ini</button><button class="btn sm" id="nTest">Tes bunyi & notifikasi</button></div>
        <ul class="notif-list">
          <li>Aplikasi terbuka / di latar belakang: <b>bunyi + notifikasi langsung</b> saat booking masuk.</li>
          <li>Aplikasi ditutup: ${VAPID_KEY ? '<b>aktif</b> lewat notifikasi push.' : '<b>belum aktif</b> — perlu pengaturan tambahan oleh pengelola sistem.'}</li>
          <li>iPhone/iPad: install aplikasi ke Layar Utama dulu (iOS 16.4+), lalu aktifkan dari aplikasi yang terpasang.</li>
        </ul></section>
      <section class="card"><h2>Booking Online</h2>
        <p class="muted small">Bagikan link ini ke pelanggan (bio Instagram, status WhatsApp, Google Maps).</p>
        <div class="copy-row"><input readonly value="${esc(url)}"><button class="btn" id="cpUrl">Salin</button></div>
        <a class="btn ghost sm" href="booking.html" target="_blank" rel="noopener">Buka halaman booking ↗</a></section>
      <section class="card"><h2>Akun Saya</h2>
        <dl class="info-list"><dt>Nama</dt><dd>${esc(S.staff?.nama || '-')}</dd><dt>Email</dt><dd>${esc(S.user.email || '-')}</dd>
        <dt>Peran</dt><dd>${roleLabel(S.staff?.role)}</dd><dt>UID</dt><dd><code class="small">${esc(S.user.uid)}</code></dd></dl>
        <button class="btn sm" id="resetPw">${icon('edit')}Ganti kata sandi (via email)</button></section>
      ${isAdmin() ? `<section class="card"><h2>Data & Cadangan</h2>
        <p class="muted small">Unduh seluruh data bengkel dalam format JSON sebagai cadangan. (Membaca semua data — cukup seminggu sekali.)</p>
        <div class="btn-row wrap"><button class="btn" id="backup">${icon('download')}Unduh cadangan (JSON)</button>
        ${db.demo ? `<button class="btn ghost danger" id="resetDemo">${icon('undo')}Reset data demo</button>` : ''}</div></section>` : ''}
      <section class="card about"><img src="logo-dark.png" alt=""><p class="muted small">AutoSepakat Workshop v${VERSION}<br>${db.demo ? 'Mode demo' : 'Data tersinkron online'}<br>Copyright © SRISP 2026</p></section>
    </div>
  </div>`;

  $('#resetPw').onclick = async () => {
    try { await db.resetPassword(S.user.email); toast('Tautan ganti kata sandi dikirim ke ' + S.user.email); } catch (e) { toast(e.message, 'err'); }
  };
  const nUpd = () => {
    const st = notifState();
    $('#nStat').textContent = st === 'granted' ? (localStorage.getItem('as_push') ? 'Aktif (termasuk saat aplikasi ditutup)' : 'Aktif saat aplikasi terbuka') : st === 'denied' ? 'Diblokir — izinkan dari pengaturan situs di browser' : st === 'unsupported' ? 'Browser tidak mendukung' : 'Belum diaktifkan';
  };
  nUpd();
  $('#nOn').onclick = async () => { try { const push = await enableNotifications(); toast(push ? 'Notifikasi push aktif' : 'Notifikasi aktif saat aplikasi terbuka'); } catch (e) { toast(e.message, 'err'); } nUpd(); };
  $('#nTest').onclick = async () => { beep(); const ok = await showSysNotif('Tes notifikasi AutoSepakat', 'Notifikasi booking berfungsi di perangkat ini.', 'tes'); if (!ok) toast('Bunyi berfungsi. Notifikasi sistem belum diizinkan.', 'err'); };
  $('#cpUrl').onclick = () => { navigator.clipboard?.writeText(url); toast('Link disalin'); };
  $('#fSet') && ($('#fSet').onsubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    const d = formData(e.target);
    await db.set('settings', 'bengkel', d);
    audit('Ubah profil bengkel', d.nama, diffText(S.settings, d, ['nama', 'alamat', 'hp', 'jamBuka', 'jamTutupKas', 'tanggalGajian', 'catatanNota']));
    S.settings = { ...S.settings, ...d };
    toast('Profil bengkel disimpan');
  });
  const roleOpts = isSuper() ? [['staf', 'Kasir'], ['admin', 'Admin (akses penuh)']] : [['staf', 'Kasir']];
  $('#addStaff')?.addEventListener('click', () => modal({
    title: 'Buat Akun Staf', submit: 'Buat akun',
    body: fieldsHTML([
      { name: 'nama', label: 'Nama', required: true, full: true },
      { name: 'email', label: 'Email login', type: 'email', required: true, full: true },
      { name: 'password', label: 'Kata sandi awal (min. 6 karakter)', type: 'text', required: true, attrs: 'minlength="6" autocomplete="new-password"' },
      { name: 'role', label: 'Peran', type: 'select', options: roleOpts },
      { name: 'gajiPokok', label: 'Gaji pokok per bulan (Rp, opsional)', type: 'number', step: 50000, full: true },
    ]),
    onSubmit: async (d) => {
      try {
        const uid = await db.createUser(d.email, d.password);
        await db.set('staff', uid, { nama: d.nama, email: d.email, role: d.role });
        if (d.gajiPokok) await db.set('payroll', uid, { gajiPokok: d.gajiPokok, nama: d.nama, peran: roleLabel(d.role) });
        audit('Buat akun staf', d.nama, `${d.email} · ${roleLabel(d.role)}`);
        toast('Akun staf dibuat: ' + d.email); pageSettings();
      } catch (err) {
        if (/email-already-in-use/.test(err.code || err.message)) { toast('Email sudah terdaftar. Gunakan "Tambah via UID".', 'err'); return false; }
        if (/weak-password/.test(err.code || '')) { toast('Kata sandi terlalu lemah (min. 6 karakter).', 'err'); return false; }
        throw err;
      }
    },
  }));
  $('#addStaffUid')?.addEventListener('click', () => modal({
    title: 'Tambah Staf via UID',
    body: `<p class="muted small">Untuk akun login yang sudah ada. Kode akun (UID) tampil di layar saat orang tersebut mencoba login.</p>` + fieldsHTML([
      { name: 'uid', label: 'UID akun', required: true, full: true },
      { name: 'nama', label: 'Nama', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'role', label: 'Peran', type: 'select', options: roleOpts },
    ]),
    onSubmit: async (d) => { await db.set('staff', d.uid, { nama: d.nama, email: d.email, role: d.role }); audit('Tambah staf via UID', d.nama, roleLabel(d.role)); toast('Staf ditambahkan'); pageSettings(); },
  }));
  $$('[data-rmstaff]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmDelete('Cabut akses staf ini? Akunnya tidak bisa lagi masuk ke aplikasi.', 'Cabut akses'))) return;
    const st = staff.find((x) => x.id === b.dataset.rmstaff);
    await db.remove('staff', b.dataset.rmstaff);
    audit('Cabut akses staf', showName(st?.nama) || b.dataset.rmstaff, `${st?.email || ''} · ${roleLabel(st?.role)}`);
    if (st?.role === 'mekanik' && st.mechanicId) await db.update('mechanics', st.mechanicId, { loginUid: '', loginEmail: '' }).catch(() => {});
    pageSettings();
  }));
  $('#backup')?.addEventListener('click', async () => {
    const cols = ['settings', 'staff', 'customers', 'vehicles', 'mechanics', 'services', 'parts', 'orders', 'bookings', 'stockLogs', 'expenses', 'receipts'];
    const out = { exportedAt: nowISO(), app: 'AutoSepakat Workshop' };
    for (const c of cols) out[c] = await db.list(c).catch(() => []);
    audit('Unduh cadangan data');
    download(`backup-autosepakat-${today()}.json`, JSON.stringify(out, null, 2), 'application/json', false);
  });
  $('#resetDemo')?.addEventListener('click', async () => {
    if (!(await confirmBox('Kembalikan semua data demo ke kondisi awal?', 'Reset', true))) return;
    await db.resetDemo(); location.hash = '#dashboard'; location.reload();
  });
}

setupTheme();
setupPWA();
start();
