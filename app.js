// AutoSepakat Workshop — Aplikasi Manajemen Bengkel Sepeda Motor
// Copyright © SRISP 2026
import { db } from './db.js';
import { SUPERADMIN_EMAIL } from './firebase-config.js';
import { setupPWA, canInstall } from './pwa.js';
import { setupTheme } from './theme.js';
import { loadLibs, buildReceipt, receiptPDF, receiptUrl, receiptFileName, genToken } from './receipt.js';
import { VERSION, CHANGELOG } from './version.js';
import { buildXlsx } from './xlsx.js';
import { mechanicReportPDF } from './pdfreport.js';
import {
  esc, rp, num, sum, pad, dayKey, today, addDays, fmtDate, fmtDT, toLocalInput, timeAgo,
  normPlate, fmtPlate, normHp, waLink, toCSV, download, icon,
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
  ['booking', 'Booking', 'calendar'],
  ['pelanggan', 'Pelanggan', 'users'],
  ['sparepart', 'Sparepart', 'box'],
  ['jasa', 'Daftar Jasa', 'tag'],
  ['mekanik', 'Mekanik', 'user'],
  ['laporan', 'Laporan', 'chart'],
  ['pengeluaran', 'Pengeluaran', 'wallet'],
  ['komisi', 'Komisi Mekanik', 'percent', 'admin'],
  ['pengaturan', 'Pengaturan', 'sliders'],
];
const NAV_MEK = [
  ['saya', 'Beranda', 'dashboard'],
  ['pekerjaan', 'Pekerjaan Saya', 'wrench'],
  ['penghasilan', 'Gaji & Komisi', 'wallet'],
  ['akun', 'Akun Saya', 'user'],
];

/* =========================================================
   UI HELPER
   ========================================================= */
function toast(msg, type = 'ok') {
  const t = $('#toast');
  t.textContent = msg;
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
      Minta admin menambahkan UID berikut di menu Pengaturan › Staf (atau di Firestore koleksi <code>staff</code>):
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
    : /network/.test(code) ? 'Tidak ada koneksi internet.' : (err.message || 'Gagal masuk');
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
  const nav = isMekanik() ? NAV_MEK : NAV.filter((n) => n[3] !== 'admin' || isAdmin()).map((n) => (n[0] === 'pengaturan' && !isAdmin() ? ['pengaturan', 'Akun Saya', 'user'] : n));
  $('#nav').innerHTML = nav.map(([r, l, ic]) => `<a href="#${r}" data-r="${r}">${icon(ic)}<span>${l}</span><b class="badge" hidden></b></a>`).join('');
  const nm = S.staff?.nama || S.user.email;
  $('#userBox').innerHTML = `<div class="avatar">${esc(nm.charAt(0).toUpperCase())}</div>
    <div class="who"><b>${esc(nm)}</b><small>${roleLabel(S.staff?.role)}</small></div>
    <button class="icon-btn light" id="sideInstall" data-install title="Install aplikasi" hidden>${icon('download')}</button>
    <button class="icon-btn light" id="logoutBtn" title="Keluar">${icon('logout')}</button>`;
  const ib = $('#sideInstall'); if (ib) ib.hidden = !canInstall();
  $('#logoutBtn').onclick = async () => { if (await confirmBox('Keluar dari aplikasi?', 'Keluar')) db.logout(); };
  if (!isMekanik()) refreshBadges();
}

async function refreshBadges() {
  try {
    const [orders, bookings] = await Promise.all([db.list('orders'), db.list('bookings')]);
    setBadge('servis', orders.filter((o) => ['antri', 'dikerjakan', 'selesai'].includes(o.status)).length);
    setBadge('booking', bookings.filter((b) => b.status === 'baru').length);
  } catch {}
}

const layout = $('#app');
const closeDrawer = () => layout.classList.remove('drawer');
$('#menuBtn').onclick = () => layout.classList.add('drawer');
$('#scrim').onclick = closeDrawer;

async function start() {
  try { await db.init(); }
  catch (e) {
    $('#boot').innerHTML = `<div class="hint err">Gagal memuat Firebase: ${esc(e.message)}<br>Periksa koneksi internet & isi js/firebase-config.js.</div>`;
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
  pengaturan: pageSettings,
};
const navOf = { order: 'servis', 'servis-baru': 'servis' };

const routesMek = { saya: pageMekHome, pekerjaan: pageMekJobs, penghasilan: pageMekPay, akun: pageMekAccount };
async function router() {
  S.unsub?.(); S.unsub = null;
  const table = isMekanik() ? routesMek : routes;
  const home = isMekanik() ? 'saya' : 'dashboard';
  const [r, param] = (location.hash.slice(1) || home).split('/');
  const fn = table[r] || table[home];
  const active = navOf[r] || (table[r] ? r : home);
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.r === active));
  closeDrawer();
  $('#topActions').innerHTML = '';
  view.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
  try { await fn(param ? decodeURIComponent(param) : undefined); }
  catch (e) {
    console.error(e);
    view.innerHTML = `<div class="hint err">Gagal memuat data: ${esc(e.message)}${/permission/i.test(e.message) ? '<br>Periksa Firestore Rules dan pastikan akun Anda terdaftar di koleksi staff.' : ''}</div>`;
  }
  window.scrollTo(0, 0);
}

/* =========================================================
   DASHBOARD
   ========================================================= */
async function pageDashboard() {
  setTitle('Dashboard', `<a class="btn primary" href="#servis-baru">${icon('plus')}<span>Servis Baru</span></a>`);
  const [orders, parts, bookings] = await Promise.all([db.list('orders'), db.list('parts'), db.list('bookings')]);
  const t = today();
  const masuk = orders.filter((o) => dayKey(o.createdAt) === t);
  const aktif = orders.filter((o) => ['antri', 'dikerjakan', 'selesai'].includes(o.status))
    .sort((a, b) => ({ selesai: 0, dikerjakan: 1, antri: 2 }[a.status] - { selesai: 0, dikerjakan: 1, antri: 2 }[b.status]) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  const lunas = orders.filter((o) => o.status === 'lunas' && dayKey(o.paidAt) === t);
  const low = parts.filter((p) => (Number(p.stok) || 0) <= (Number(p.stokMin) || 0)).sort((a, b) => a.stok - b.stok);
  const bookBaru = bookings.filter((b) => b.status === 'baru');
  const bookToday = bookings.filter((b) => b.tanggal === t && ['baru', 'dikonfirmasi'].includes(b.status));
  setBadge('servis', aktif.length);
  setBadge('booking', bookBaru.length);

  const jam = new Date().getHours();
  const salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
  view.innerHTML = `
  <div class="greet"><div><h2>${salam}, ${esc(isSuper() ? 'Bos' : (S.staff?.nama || '').split(' ')[0])}</h2>
    <p class="muted">${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div></div>
  <div class="kpis">
    ${kpi('Pendapatan hari ini', rp(sum(lunas, (o) => o.total)), 'cash', `${lunas.length} transaksi lunas`, true)}
    ${kpi('Motor masuk hari ini', masuk.length, 'wrench', 'work order dibuat')}
    ${kpi('Di bengkel sekarang', aktif.length, 'clock', `${aktif.filter((o) => o.status === 'selesai').length} siap diambil`)}
    ${kpi('Booking baru', bookBaru.length, 'calendar', `${bookToday.length} jadwal hari ini`)}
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
        ${bookBaru.length ? `<ul class="mini-list">${bookBaru.slice(0, 6).map((b) => `<li><span>${esc(b.nama)}<small>${esc(b.nopol)} · ${esc(b.kendaraan || '')}</small></span><b>${fmtDate(b.tanggal)}<small>${esc(b.jam || '')}</small></b></li>`).join('')}</ul>` : '<p class="muted small">Belum ada booking baru.</p>'}
      </section>
    </div>
  </div>`;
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
async function pageOrders() {
  setTitle('Servis', `<a class="btn primary" href="#servis-baru">${icon('plus')}<span>Servis Baru</span></a>`);
  const orders = (await db.list('orders')).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const TABS = [['aktif', 'Aktif'], ['antri', 'Antri'], ['dikerjakan', 'Dikerjakan'], ['selesai', 'Selesai'], ['lunas', 'Lunas'], ['batal', 'Batal'], ['semua', 'Semua']];
  const match = (o, t) => t === 'semua' ? true : t === 'aktif' ? ['antri', 'dikerjakan', 'selesai'].includes(o.status) : o.status === t;
  setBadge('servis', orders.filter((o) => match(o, 'aktif')).length);

  view.innerHTML = `
    <div class="tabs" id="tabs">${TABS.map(([k, l]) => `<button data-tab="${k}">${l}<span>${orders.filter((o) => match(o, k)).length}</span></button>`).join('')}</div>
    <div class="toolbar">
      <div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari no. polisi, nama, no. WO…"></div>
      <input type="date" id="fDate" title="Filter tanggal masuk">
    </div>
    <div class="card flush" id="list"></div>`;

  const draw = () => {
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.orderTab));
    const q = $('#q').value.trim().toLowerCase();
    const qp = normPlate(q);
    const dt = $('#fDate').value;
    const rows = orders.filter((o) => match(o, S.orderTab))
      .filter((o) => !dt || dayKey(o.createdAt) === dt)
      .filter((o) => !q || (qp && normPlate(o.nopol).includes(qp)) || [o.customerNama, o.no, o.kendaraan, o.mechanicNama].some((x) => String(x || '').toLowerCase().includes(q)))
      .slice(0, 300);
    $('#list').innerHTML = rows.length ? table([
      { label: 'No. WO', render: (o) => `<b>${esc(o.no)}</b><div class="muted small">${fmtDT(o.createdAt)}</div>` },
      { label: 'Kendaraan', render: (o) => `${plate(o.nopol)}<div class="small">${esc(o.kendaraan || '')}</div>` },
      { label: 'Pelanggan', render: (o) => esc(o.customerNama || '-') },
      { label: 'Mekanik', render: (o) => esc(o.mechanicNama || '—') },
      { label: 'Status', render: (o) => chip(o.status) },
      { label: 'Total', cls: 'r', render: (o) => `<b>${rp(o.total)}</b>` },
    ], rows, { rowHref: (o) => `#order/${o.id}` }) : empty('Tidak ada data servis.');
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { S.orderTab = b.dataset.tab; draw(); } };
  $('#q').oninput = draw;
  $('#fDate').onchange = draw;
  draw();
}

/* ---------- Form Servis Baru ---------- */
async function pageOrderNew() {
  setTitle('Servis Baru', `<a class="btn ghost" href="#servis">${icon('back')}<span>Kembali</span></a>`);
  const [customers, vehicles, mechanics, orders] = await Promise.all([db.list('customers'), db.list('vehicles'), db.list('mechanics'), db.list('orders')]);
  const pre = S.prefill || {};
  S.prefill = null;
  const busy = (mid) => orders.filter((o) => o.mechanicId === mid && ['antri', 'dikerjakan'].includes(o.status)).length;

  view.innerHTML = `
  <form class="card form-page" id="fNew" novalidate>
    ${pre.bookingId ? `<div class="hint ok">Dari booking online: <b>${esc(pre.nama)}</b> · ${fmtDate(pre.tanggal)} ${esc(pre.jam || '')}</div>` : ''}
    <h2>Kendaraan</h2>
    <input type="hidden" name="vehicleId"><input type="hidden" name="customerId">
    <div class="grid-form three">
      <label class="field"><span>No. Polisi <b class="req">*</b></span><input name="nopol" required placeholder="B 1234 XYZ" list="dlNopol" autocomplete="off" class="upper" value="${esc(pre.nopol || '')}"></label>
      <label class="field"><span>Merk</span><input name="merk" list="dlMerk" placeholder="Honda"></label>
      <label class="field"><span>Tipe / Model</span><input name="tipe" placeholder="Vario 125" value="${esc(pre.kendaraan || '')}"></label>
      <label class="field"><span>Tahun</span><input name="tahun" type="number" min="1970" max="2100" placeholder="2021"></label>
      <label class="field"><span>Warna</span><input name="warna" placeholder="Hitam"></label>
      <label class="field"><span>Kilometer (odometer)</span><input name="km" type="number" min="0" placeholder="12500"></label>
    </div>
    <div class="hint" id="vehHint"></div>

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
  <datalist id="dlNopol">${vehicles.map((v) => `<option value="${esc(v.nopol)}">${esc(v.merk || '')} ${esc(v.tipe || '')}</option>`).join('')}</datalist>
  <datalist id="dlMerk">${['Honda', 'Yamaha', 'Suzuki', 'Kawasaki', 'TVS', 'Vespa', 'Benelli', 'Royal Enfield', 'KTM', 'Viar'].map((m) => `<option value="${m}">`).join('')}</datalist>`;

  const f = $('#fNew');
  const lookupVehicle = () => {
    const v = vehicles.find((x) => normPlate(x.nopol) === normPlate(f.nopol.value));
    const hint = $('#vehHint');
    if (v) {
      const c = customers.find((x) => x.id === v.customerId);
      f.vehicleId.value = v.id;
      ['merk', 'tipe', 'tahun', 'warna'].forEach((k) => (f[k].value = v[k] || ''));
      if (c) { f.customerId.value = c.id; f.nama.value = c.nama; f.hp.value = c.hp || ''; }
      const last = orders.filter((o) => o.vehicleId === v.id).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
      hint.className = 'hint ok';
      hint.innerHTML = `Kendaraan terdaftar${c ? ` milik <b>${esc(c.nama)}</b>` : ''}.${last ? ` Servis terakhir ${fmtDate(last.createdAt)} (${last.km ? num(last.km) + ' km' : '-'}) — ${esc(last.keluhan || '')}` : ''}`;
    } else {
      f.vehicleId.value = '';
      hint.className = 'hint';
      hint.textContent = f.nopol.value.trim() ? 'Kendaraan baru — akan didaftarkan otomatis.' : '';
    }
  };
  const lookupCustomer = () => {
    const c = f.hp.value && customers.find((x) => normHp(x.hp) === normHp(f.hp.value));
    const h = $('#custHint');
    if (c && !f.vehicleId.value) { f.customerId.value = c.id; f.nama.value = c.nama; h.className = 'hint ok'; h.innerHTML = `Pelanggan terdaftar: <b>${esc(c.nama)}</b>`; }
    else if (!f.vehicleId.value) { f.customerId.value = ''; h.textContent = ''; }
  };
  f.nopol.addEventListener('change', lookupVehicle);
  f.nopol.addEventListener('input', () => { if (vehicles.some((x) => normPlate(x.nopol) === normPlate(f.nopol.value))) lookupVehicle(); });
  f.hp.addEventListener('change', lookupCustomer);
  if (pre.nopol) lookupVehicle();

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.checkValidity()) return f.reportValidity();
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      const d = formData(f);
      const nopol = fmtPlate(d.nopol);
      let veh = vehicles.find((x) => x.id === d.vehicleId);
      // Tentukan pelanggan: cocokkan HP → pemilik kendaraan (nama sama) → buat baru
      const nhp = normHp(d.hp);
      let cust = (nhp && customers.find((c) => normHp(c.hp) === nhp))
        || (veh && customers.find((c) => c.id === veh.customerId && c.nama.toLowerCase() === d.nama.toLowerCase()))
        || (d.customerId && !veh && customers.find((c) => c.id === d.customerId));
      if (!cust) {
        const id = await db.add('customers', { nama: d.nama, hp: d.hp, alamat: '' });
        cust = { id, nama: d.nama, hp: d.hp };
      } else if (!cust.hp && d.hp) await db.update('customers', cust.id, { hp: d.hp });

      const vdata = { nopol, merk: d.merk, tipe: d.tipe, tahun: d.tahun || '', warna: d.warna, customerId: cust.id, kmTerakhir: d.km || 0 };
      let vehicleId = veh?.id;
      if (veh) await db.update('vehicles', veh.id, vdata);
      else vehicleId = await db.add('vehicles', vdata);

      const mech = mechanics.find((m) => m.id === d.mechanicId);
      const order = {
        no: genNo(), status: 'antri', customerId: cust.id, customerNama: cust.nama || d.nama, hp: d.hp || cust.hp || '',
        vehicleId, nopol, kendaraan: `${d.merk} ${d.tipe}`.trim(), km: d.km || 0, keluhan: d.keluhan,
        mechanicId: mech?.id || '', mechanicNama: mech?.nama || '', estimasi: d.estimasi ? new Date(d.estimasi).toISOString() : '',
        items: [], diskon: 0, total: 0, stokDipotong: false, bookingId: pre.bookingId || '', dibuatOleh: S.staff?.nama || S.user.email,
      };
      const id = await db.add('orders', order);
      if (pre.bookingId) await db.update('bookings', pre.bookingId, { status: 'diproses', orderId: id });
      toast('Work order dibuat');
      refreshBadges();
      location.hash = '#order/' + id;
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  });
}

function genNo() {
  const d = new Date();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r = '';
  for (let i = 0; i < 4; i++) r += chars[Math.floor(Math.random() * chars.length)];
  return `WO${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${r}`;
}

/* ---------- Detail Work Order ---------- */
async function pageOrder(id) {
  const [o, parts, jasa, mechanics] = await Promise.all([db.get('orders', id), db.list('parts'), db.list('services'), db.list('mechanics')]);
  if (!o) { setTitle('Servis'); view.innerHTML = empty('Work order tidak ditemukan.'); return; }
  o.items ||= [];
  const partMap = Object.fromEntries(parts.map((p) => [p.id, p]));

  const calc = () => {
    const jasaT = sum(o.items.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
    const partT = sum(o.items.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
    return { jasaT, partT, total: Math.max(0, jasaT + partT - (Number(o.diskon) || 0)) };
  };
  const persistItems = async () => {
    o.total = calc().total;
    await db.update('orders', id, { items: o.items, total: o.total, diskon: Number(o.diskon) || 0 });
  };
  const setStatus = async (status, extra = {}) => {
    const patch = { status, ...extra, total: calc().total };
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

  function itemsTable(editable) {
    return `<div class="table-wrap"><table class="tbl items"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th>${editable ? '<th></th>' : ''}</tr></thead><tbody>
    ${o.items.map((it, i) => `<tr>
      <td data-label="Item"><span class="tag ${it.type}">${it.type === 'jasa' ? 'Jasa' : 'Part'}</span> ${esc(it.nama)}${it.kode ? `<div class="muted small">${esc(it.kode)}</div>` : ''}</td>
      <td class="r" data-label="Qty">${editable ? `<input type="number" min="1" step="1" value="${it.qty}" data-qty="${i}" class="inp-sm r">` : num(it.qty)}</td>
      <td class="r" data-label="Harga">${editable && isAdmin() ? `<input type="number" min="0" step="500" value="${it.harga}" data-price="${i}" class="inp-md r">` : rp(it.harga)}</td>
      <td class="r" data-label="Jumlah"><b>${rp(it.qty * it.harga)}</b></td>
      ${editable ? `<td class="r" data-label=""><button class="icon-btn" data-rm="${i}" title="Hapus">${icon('trash')}</button></td>` : ''}
    </tr>`).join('')}</tbody></table></div>`;
  }

  function actionsHTML() {
    const a = (act, label, ic, cls = '') => `<button class="btn ${cls}" data-act="${act}">${icon(ic)}${label}</button>`;
    switch (o.status) {
      case 'antri': return a('start', 'Mulai Kerjakan', 'play', 'dark') + a('cancel', 'Batalkan WO', 'x', 'ghost danger') + (isAdmin() ? a('delete', 'Hapus WO', 'trash', 'ghost danger') : '');
      case 'dikerjakan': return a('finish', 'Tandai Selesai', 'check', 'ok') + a('print', 'Cetak Estimasi', 'printer') + (isAdmin() ? a('cancel', 'Batalkan WO', 'x', 'ghost danger') : '');
      case 'selesai': return a('pay', 'Terima Pembayaran', 'cash', 'primary') + (o.hp ? a('wa', 'Kabari Pelanggan (WA)', 'chat', 'wa') : '') + a('print', 'Cetak Tagihan', 'printer') + a('reopen', 'Buka Kembali', 'undo', 'ghost');
      case 'lunas': return a('receipt', 'Kwitansi PDF & WhatsApp', 'receipt', 'primary') + a('print', 'Cetak Nota', 'printer') + (isAdmin() ? a('unpay', 'Batalkan Pembayaran', 'undo', 'ghost danger') : '') + (isSuper() ? a('delete', 'Hapus WO (Management)', 'trash', 'ghost danger') : '');
      case 'batal': return a('reactivate', 'Aktifkan Lagi', 'undo', 'dark') + (isAdmin() ? a('delete', 'Hapus WO', 'trash', 'ghost danger') : '');
      default: return '';
    }
  }

  function draw() {
    setTitle(o.no, `<a class="btn ghost" href="#servis">${icon('back')}<span>Kembali</span></a>`);
    const editable = ['antri', 'dikerjakan'].includes(o.status);
    const closed = ['lunas', 'batal'].includes(o.status);
    const { jasaT, partT, total } = calc();
    const step = { antri: 0, dikerjakan: 1, selesai: 2, lunas: 3 }[o.status] ?? -1;
    view.innerHTML = `
    <div class="wo-grid">
      <div class="stack">
        <section class="card">
          <div class="wo-head">
            <div class="wo-id">${plate(o.nopol)}<div><div class="big">${esc(o.kendaraan || '-')}</div><div class="muted small">${esc(o.no)} · masuk ${fmtDT(o.createdAt)}</div></div></div>
            ${chip(o.status)}
          </div>
          ${o.status === 'batal' ? '<div class="hint err">Work order ini dibatalkan.</div>' : `
          <div class="progress">${[0, 1, 2, 3].map((i) => `<div class="${i <= step ? 'on' : ''}"></div>`).join('')}</div>
          <div class="progress-labels"><span>Antri</span><span>Dikerjakan</span><span>Selesai</span><span>Lunas</span></div>`}
          <dl class="info-list">
            <dt>Pelanggan</dt><dd><a href="#pelanggan/${o.customerId}">${esc(o.customerNama)}</a>${o.hp ? ` · <a href="${waLink(o.hp)}" target="_blank" rel="noopener">${esc(o.hp)}</a>` : ''}</dd>
            <dt>Kilometer</dt><dd>${o.km ? num(o.km) + ' km' : '-'}</dd>
            <dt>Keluhan</dt><dd class="pre">${esc(o.keluhan || '-')}</dd>
            <dt>Estimasi selesai</dt><dd>${o.estimasi ? fmtDT(o.estimasi) : '-'}</dd>
            <dt>Mekanik</dt><dd>${closed ? esc(o.mechanicNama || '-') : `<select id="selMech" class="inline-select"><option value="">— Pilih mekanik —</option>${mechanics.filter((m) => m.aktif !== false || m.id === o.mechanicId).map((m) => `<option value="${m.id}" ${m.id === o.mechanicId ? 'selected' : ''}>${esc(m.nama)}</option>`).join('')}</select>`}</dd>
            ${o.catatan ? `<dt>Catatan</dt><dd class="pre">${esc(o.catatan)}</dd>` : ''}
          </dl>
          ${!closed ? `<button class="btn sm" id="btnEditInfo">${icon('edit')}Ubah info</button>` : ''}
        </section>
        <section class="card flush">
          <div class="card-head pad"><h2>Jasa & Sparepart</h2>${editable ? `<div class="btn-row"><button class="btn sm" id="addJasa">${icon('plus')}Jasa</button><button class="btn sm" id="addPart">${icon('plus')}Sparepart</button></div>` : ''}</div>
          ${o.items.length ? itemsTable(editable) : `<div class="empty small-empty"><p>Belum ada item.${editable ? ' Tambahkan jasa atau sparepart yang dikerjakan.' : ''}</p></div>`}
          ${o.status === 'selesai' ? '<div class="hint m">Item terkunci karena servis sudah selesai (stok sudah dipotong). Klik “Buka Kembali” untuk mengubah.</div>' : ''}
        </section>
      </div>
      <aside class="stack sticky">
        <section class="card">
          <h2>Ringkasan Biaya</h2>
          <div class="totals">
            <div class="row"><span>Jasa</span><span>${rp(jasaT)}</span></div>
            <div class="row"><span>Sparepart</span><span>${rp(partT)}</span></div>
            <div class="row"><span>Diskon</span>${closed || !isAdmin() ? `<span>− ${rp(o.diskon)}</span>` : `<input id="diskon" type="number" min="0" step="1000" value="${Number(o.diskon) || 0}" class="inp-md r">`}</div>
            <div class="row grand"><span>Total</span><span>${rp(total)}</span></div>
            ${o.status === 'lunas' ? `<div class="row"><span>Dibayar (${esc(o.metodeBayar)})</span><span>${rp(o.dibayar)}</span></div>
              <div class="row"><span>Kembali</span><span>${rp(o.kembali)}</span></div>
              <div class="muted small">Lunas ${fmtDT(o.paidAt)}${o.kasir ? ' · kasir ' + esc(showName(o.kasir)) : ''}</div>` : ''}
          </div>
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
      toast('Mekanik diperbarui');
    });
    $('#diskon')?.addEventListener('change', async (e) => { o.diskon = Math.max(0, Number(e.target.value) || 0); await persistItems(); draw(); });
    $('#addJasa')?.addEventListener('click', openJasa);
    $('#addPart')?.addEventListener('click', openPart);
    $('#btnEditInfo')?.addEventListener('click', editInfo);
    $$('[data-qty]').forEach((inp) => inp.addEventListener('change', async () => { o.items[+inp.dataset.qty].qty = Math.max(1, Number(inp.value) || 1); await persistItems(); draw(); }));
    $$('[data-price]').forEach((inp) => inp.addEventListener('change', async () => { o.items[+inp.dataset.price].harga = Math.max(0, Number(inp.value) || 0); await persistItems(); draw(); }));
    $$('[data-rm]').forEach((b) => b.addEventListener('click', async () => { o.items.splice(+b.dataset.rm, 1); await persistItems(); draw(); }));
    $$('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act, b)));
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
        if (!(await confirmBox('Batalkan work order ini?', 'Batalkan WO', true))) return draw();
        await restore(); await setStatus('batal', { stokDipotong: false, batalAt: nowISO() }); toast('Work order dibatalkan');
      } else if (a === 'reactivate') { await setStatus('antri'); }
      else if (a === 'pay') { openPay(); }
      else if (a === 'unpay') {
        if (!(await confirmBox('Batalkan pembayaran? Status kembali menjadi Selesai.', 'Batalkan pembayaran', true))) return draw();
        if (o.receiptId) await db.remove('receipts', o.receiptId).catch(() => {});
        await setStatus('selesai', { paidAt: '', dibayar: 0, kembali: 0, metodeBayar: '', kasir: '', receiptId: '' });
      } else if (a === 'print') { printNota(o); }
      else if (a === 'receipt') { receiptModal(o); }
      else if (a === 'wa') { window.open(waLink(o.hp, waMessage(o)), '_blank', 'noopener'); }
      else if (a === 'delete') {
        if (!(await confirmBox(`Hapus permanen ${o.no}? Tindakan ini tidak bisa dibatalkan.`, 'Hapus', true))) return draw();
        await restore(); if (o.receiptId) await db.remove('receipts', o.receiptId).catch(() => {}); await db.remove('orders', id); toast('Work order dihapus'); refreshBadges(); location.hash = '#servis'; return;
      }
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
        o.items.push({ type: 'jasa', refId: d.refId || '', nama: d.nama, qty: Math.max(1, d.qty || 1), harga: d.harga });
        await persistItems(); draw(); toast('Jasa ditambahkan');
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
        const ex = o.items.find((i) => i.type === 'part' && i.refId === p.id && i.harga === d.harga);
        if (ex) ex.qty += Math.max(1, d.qty || 1);
        else o.items.push({ type: 'part', refId: p.id, kode: p.kode || '', nama: p.nama, qty: Math.max(1, d.qty || 1), harga: d.harga });
        await persistItems(); draw(); toast('Sparepart ditambahkan');
      },
    });
  }

  function editInfo() {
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
        Object.assign(o, patch); draw(); toast('Info diperbarui');
      },
    });
  }

  function openPay() {
    const { total } = calc();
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
        o.id = id;
        await ensureReceipt(o).catch((e) => console.error(e));
        draw();
        toast('Pembayaran tersimpan — LUNAS');
        setTimeout(() => receiptModal(o, true), 60);
      },
    });
  }

  draw();
}

/* ---------- Kwitansi digital ---------- */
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
  return `Halo ${o.customerNama}, terima kasih telah servis di ${S.settings.nama}.\n\n`
    + `*KWITANSI PEMBAYARAN*\nNo: ${'KW' + String(o.no).replace(/^WO/, '')}\nKendaraan: ${o.nopol} (${o.kendaraan || '-'})\n`
    + `Total: *${rp(o.total)}* — LUNAS (${o.metodeBayar || '-'})\n\n`
    + `Lihat & unduh kwitansi PDF:\n${url}\n\nSemoga motornya nyaman dipakai. Sampai jumpa di servis berikutnya!`;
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
    title: justPaid ? 'Pembayaran Lunas' : 'Kwitansi Digital', hideSubmit: true,
    body: `${justPaid ? `<div class="pay-total"><span>LUNAS · ${esc(o.metodeBayar || '')}</span><strong>${rp(o.total)}</strong></div>` : ''}
      <div class="kw-prep" id="kwPrep"><div class="spinner"></div><span>Menyiapkan kwitansi PDF…</span></div>
      <div class="kw-opts">
        <button type="button" class="kw-opt wa" data-k="wa" ${o.hp ? '' : 'disabled'}>${icon('chat')}<b>Kirim ke WhatsApp ${esc(o.customerNama)}</b><small>${o.hp ? `Langsung ke ${esc(o.hp)} — berisi link kwitansi PDF` : 'Nomor HP pelanggan belum diisi'}</small></button>
        ${canShareFile ? `<button type="button" class="kw-opt" data-k="share">${icon('share')}<b>Bagikan file PDF</b><small>Pilih WhatsApp lalu kontak pelanggan</small></button>` : ''}
        <button type="button" class="kw-opt" data-k="dl">${icon('download')}<b>Unduh PDF</b><small>Simpan kwitansi ke perangkat</small></button>
        <button type="button" class="kw-opt" data-k="view">${icon('receipt')}<b>Lihat kwitansi online</b><small>Halaman verifikasi + QR code</small></button>
        <button type="button" class="kw-opt" data-k="print">${icon('printer')}<b>Cetak nota</b><small>Printer A5</small></button>
      </div>`,
    onOpen(form) {
      prep.then(() => { $('#kwPrep', form).innerHTML = `${icon('check')}<span>Kwitansi siap · ${esc(receiptFileName(rec))}</span>`; $('#kwPrep', form).classList.add('ok'); })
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
          navigator.share({ files: [file], title: 'Kwitansi ' + rec.receiptNo, text: receiptWaText(o, url) }).catch(() => {});
        } else if (k === 'dl') {
          await prep;
          download(receiptFileName(rec), blob, 'application/pdf', false);
        } else if (k === 'view') {
          await prep.catch(() => {});
          window.open(url, '_blank', 'noopener');
        } else if (k === 'print') printNota(o);
      }));
    },
  });
}

function waMessage(o) {
  const st = S.settings;
  if (o.status === 'lunas')
    return `Halo ${o.customerNama}, terima kasih telah servis di ${st.nama}.\n\nNo. nota: ${o.no}\nKendaraan: ${o.nopol} (${o.kendaraan})\nTotal: ${rp(o.total)} — LUNAS\n\nSemoga motornya nyaman dipakai. Sampai jumpa di servis berikutnya!`;
  const rincian = (o.items || []).map((i) => `- ${i.nama} x${i.qty}: ${rp(i.qty * i.harga)}`).join('\n');
  return `Halo ${o.customerNama}, motor ${o.nopol} (${o.kendaraan}) sudah SELESAI diservis di ${st.nama}.\n\nRincian:\n${rincian}${o.diskon ? `\n- Diskon: -${rp(o.diskon)}` : ''}\nTotal: ${rp(o.total)}\n\nSilakan diambil${st.jamBuka ? ` (jam buka ${st.jamBuka})` : ''}. Terima kasih.`;
}

function printNota(o) {
  const st = S.settings;
  const items = o.items || [];
  const sub = sum(items, (i) => i.qty * i.harga);
  const total = Math.max(0, sub - (Number(o.diskon) || 0));
  const judul = o.status === 'lunas' ? 'NOTA SERVIS' : o.status === 'selesai' ? 'TAGIHAN SERVIS' : 'ESTIMASI BIAYA SERVIS';
  $('#print-area').innerHTML = `<div class="nota">
    <div class="nota-head"><img src="logo.png" alt=""><div class="nota-shop"><b>${esc(st.nama)}</b><br>${esc(st.alamat)}${st.hp ? '<br>Telp/WA ' + esc(st.hp) : ''}</div></div>
    <div class="nota-title">${judul}</div>
    <table class="nota-meta"><tr><td>No.</td><td>${esc(o.no)}</td><td>Tanggal</td><td>${fmtDT(o.paidAt || o.createdAt)}</td></tr>
      <tr><td>Pelanggan</td><td>${esc(o.customerNama)}</td><td>No. Polisi</td><td><b>${esc(o.nopol)}</b></td></tr>
      <tr><td>Kendaraan</td><td>${esc(o.kendaraan || '-')}</td><td>Kilometer</td><td>${o.km ? num(o.km) + ' km' : '-'}</td></tr>
      <tr><td>Mekanik</td><td>${esc(o.mechanicNama || '-')}</td><td>Keluhan</td><td>${esc(o.keluhan || '-')}</td></tr></table>
    <table class="nota-items"><thead><tr><th>Uraian</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead>
      <tbody>${items.map((i) => `<tr><td>${esc(i.nama)}</td><td>${num(i.qty)}</td><td>${rp(i.harga)}</td><td>${rp(i.qty * i.harga)}</td></tr>`).join('') || '<tr><td colspan="4">-</td></tr>'}</tbody></table>
    <table class="nota-tot"><tr><td>Subtotal</td><td>${rp(sub)}</td></tr>
      ${o.diskon ? `<tr><td>Diskon</td><td>− ${rp(o.diskon)}</td></tr>` : ''}
      <tr class="grand"><td>TOTAL</td><td>${rp(total)}</td></tr>
      ${o.status === 'lunas' ? `<tr><td>Dibayar (${esc(o.metodeBayar)})</td><td>${rp(o.dibayar)}</td></tr><tr><td>Kembali</td><td>${rp(o.kembali)}</td></tr>` : ''}</table>
    ${o.catatan ? `<p class="nota-note"><b>Catatan:</b> ${esc(o.catatan)}</p>` : ''}
    ${st.catatanNota ? `<p class="nota-note">${esc(st.catatanNota)}</p>` : ''}
    <div class="nota-sign"><div>Pelanggan<br><br><br>( ${esc(o.customerNama)} )</div><div>Hormat kami<br><br><br>( ${esc(o.kasir || S.staff?.nama || '')} )</div></div>
    <div class="nota-foot">Copyright © SRISP 2026</div>
  </div>`;
  const img = $('#print-area img');
  const go = () => setTimeout(() => window.print(), 80);
  img.complete ? go() : (img.onload = img.onerror = go);
}

/* =========================================================
   BOOKING ONLINE
   ========================================================= */
async function pageBookings() {
  const url = new URL('booking.html', location.href).href;
  setTitle('Booking', `<button class="btn" id="cpLink">${icon('chat')}<span>Salin link booking</span></button>`);
  $('#cpLink').onclick = () => { navigator.clipboard?.writeText(url); toast('Link booking disalin: ' + url); };
  const list = (await db.list('bookings')).sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam));
  setBadge('booking', list.filter((b) => b.status === 'baru').length);
  let tab = 'aktif';
  const TABS = [['aktif', 'Perlu tindakan'], ['diproses', 'Diproses'], ['ditolak', 'Ditolak'], ['semua', 'Semua']];
  const match = (b, t) => t === 'semua' || (t === 'aktif' ? ['baru', 'dikonfirmasi'].includes(b.status) : b.status === t);
  view.innerHTML = `<div class="tabs" id="tabs"></div><div id="list" class="book-grid"></div>`;

  const draw = () => {
    $('#tabs').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}<span>${list.filter((b) => match(b, k)).length}</span></button>`).join('');
    const rows = list.filter((b) => match(b, tab));
    if (tab !== 'aktif') rows.reverse();
    $('#list').innerHTML = rows.length ? rows.map((b) => `
      <article class="card book ${b.tanggal === today() ? 'is-today' : ''}">
        <div class="book-top"><div class="book-date"><b>${new Date(b.tanggal + 'T00:00:00').getDate() || '-'}</b><span>${b.tanggal ? new Date(b.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { month: 'short' }) : ''}</span><small>${esc(b.jam || '')}</small></div>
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
      </article>`).join('') : empty('Tidak ada booking di sini.');
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; draw(); } };
  $('#list').onclick = async (e) => {
    const btn = e.target.closest('button[data-a]');
    if (!btn) return;
    const b = list.find((x) => x.id === btn.dataset.id);
    try {
      if (btn.dataset.a === 'wo') { S.prefill = { ...b, bookingId: b.id }; location.hash = '#servis-baru'; return; }
      if (btn.dataset.a === 'ok') { await db.update('bookings', b.id, { status: 'dikonfirmasi' }); b.status = 'dikonfirmasi'; toast('Booking dikonfirmasi'); }
      if (btn.dataset.a === 'no') { if (!(await confirmBox('Tolak booking ini?', 'Tolak', true))) return; await db.update('bookings', b.id, { status: 'ditolak' }); b.status = 'ditolak'; }
      if (btn.dataset.a === 'del') { if (!(await confirmBox('Hapus booking ini?', 'Hapus', true))) return; await db.remove('bookings', b.id); list.splice(list.indexOf(b), 1); }
      setBadge('booking', list.filter((x) => x.status === 'baru').length);
      draw();
    } catch (err) { toast(err.message, 'err'); }
  };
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
  { name: 'noRangka', label: 'No. Rangka (opsional)' },
];

async function pageCustomers(id) {
  if (id) return pageCustomer(id);
  setTitle('Pelanggan', `<button class="btn primary" id="btnAdd">${icon('plus')}<span>Pelanggan</span></button>`);
  const [cs, vs, os] = await Promise.all([db.list('customers'), db.list('vehicles'), db.list('orders')]);
  const rows = cs.map((c) => {
    const vv = vs.filter((v) => v.customerId === c.id);
    const oo = os.filter((o) => o.customerId === c.id && o.status !== 'batal');
    return { ...c, vv, n: oo.length, spent: sum(oo.filter((o) => o.status === 'lunas'), (o) => o.total), last: oo.map((o) => o.createdAt).sort().pop() };
  }).sort((a, b) => (b.last || '').localeCompare(a.last || '') || a.nama.localeCompare(b.nama));

  view.innerHTML = `<div class="toolbar"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari nama, HP, atau no. polisi…"></div><span class="muted small">${rows.length} pelanggan</span></div><div class="card flush" id="list"></div>`;
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase();
    const qp = normPlate(q);
    const f = rows.filter((c) => !q || c.nama.toLowerCase().includes(q) || (c.hp || '').includes(q) || (qp && c.vv.some((v) => normPlate(v.nopol).includes(qp))));
    $('#list').innerHTML = f.length ? table([
      { label: 'Nama', render: (c) => `<b>${esc(c.nama)}</b><div class="muted small">${esc(c.hp || '-')}</div>` },
      { label: 'Kendaraan', render: (c) => c.vv.map((v) => plate(v.nopol)).join(' ') || '<span class="muted">-</span>' },
      { label: 'Kunjungan', cls: 'r', render: (c) => num(c.n) },
      { label: 'Total belanja', cls: 'r', render: (c) => rp(c.spent) },
      { label: 'Terakhir', render: (c) => (c.last ? fmtDate(c.last) : '-') },
    ], f, { rowHref: (c) => `#pelanggan/${c.id}` }) : empty('Pelanggan tidak ditemukan.');
  };
  $('#q').oninput = draw;
  $('#btnAdd').onclick = () => modal({
    title: 'Tambah Pelanggan', body: fieldsHTML(CUSTOMER_FIELDS),
    onSubmit: async (d) => { const nid = await db.add('customers', d); toast('Pelanggan ditambahkan'); location.hash = '#pelanggan/' + nid; },
  });
  draw();
}

async function pageCustomer(id) {
  const [c, vs, os] = await Promise.all([db.get('customers', id), db.list('vehicles'), db.list('orders')]);
  if (!c) { setTitle('Pelanggan'); view.innerHTML = empty('Pelanggan tidak ditemukan.'); return; }
  setTitle(c.nama, `<a class="btn ghost" href="#pelanggan">${icon('back')}<span>Kembali</span></a>`);
  const vv = vs.filter((v) => v.customerId === id);
  const oo = os.filter((o) => o.customerId === id).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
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
      ${vv.length ? `<div class="veh-list">${vv.map((v) => `<div class="veh">${plate(v.nopol)}<div><b>${esc(`${v.merk || ''} ${v.tipe || ''}`.trim() || '-')}</b><small>${[v.tahun, v.warna, v.kmTerakhir ? num(v.kmTerakhir) + ' km' : ''].filter(Boolean).map(esc).join(' · ')}</small></div>
        <div class="btn-row"><button class="icon-btn" data-ev="${v.id}" title="Ubah">${icon('edit')}</button>${isAdmin() ? `<button class="icon-btn" data-dv="${v.id}" title="Hapus">${icon('trash')}</button>` : ''}</div></div>`).join('')}</div>` : '<p class="muted small">Belum ada kendaraan.</p>'}
    </section>
  </div>`;

  $('#edC').onclick = () => modal({ title: 'Ubah Pelanggan', body: fieldsHTML(CUSTOMER_FIELDS, c), onSubmit: async (d) => { await db.update('customers', id, d); toast('Tersimpan'); pageCustomer(id); } });
  $('#delC') && ($('#delC').onclick = async () => {
    if (oo.length && !isSuper()) return toast('Pelanggan memiliki riwayat servis. Hanya Management yang dapat menghapusnya.', 'err');
    if (!(await confirmBox(`Hapus pelanggan ${c.nama} beserta kendaraannya?${oo.length ? ' Riwayat servis tetap tersimpan.' : ''}`, 'Hapus', true))) return;
    for (const v of vv) await db.remove('vehicles', v.id);
    await db.remove('customers', id); toast('Pelanggan dihapus'); location.hash = '#pelanggan';
  });
  const vForm = (v) => modal({
    title: v ? 'Ubah Kendaraan' : 'Tambah Kendaraan', body: fieldsHTML(VEHICLE_FIELDS, v || {}),
    onSubmit: async (d) => {
      d.nopol = fmtPlate(d.nopol);
      const dup = vs.find((x) => normPlate(x.nopol) === normPlate(d.nopol) && x.id !== v?.id);
      if (dup) { toast('No. polisi sudah terdaftar', 'err'); return false; }
      if (v) await db.update('vehicles', v.id, d); else await db.add('vehicles', { ...d, customerId: id });
      toast('Tersimpan'); pageCustomer(id);
    },
  });
  $('#addV').onclick = () => vForm();
  $$('[data-ev]').forEach((b) => (b.onclick = () => vForm(vv.find((v) => v.id === b.dataset.ev))));
  $$('[data-dv]').forEach((b) => (b.onclick = async () => {
    const v = vv.find((x) => x.id === b.dataset.dv);
    if (!(await confirmBox(`Hapus kendaraan ${v.nopol}?`, 'Hapus', true))) return;
    await db.remove('vehicles', v.id); pageCustomer(id);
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
  view.innerHTML = `${cfg.header || ''}<div class="toolbar"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari…"></div>${tools}</div><div class="card flush" id="list"></div>`;

  const draw = () => {
    const q = $('#q').value.trim().toLowerCase();
    const f = rows.filter((r) => !q || searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)))
      .filter(filter || (() => true))
      .sort((a, b) => String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')));
    const cols = !canEdit ? columns : [...columns, {
      label: '', cls: 'r nowrap', render: (r) => actions.map((a) => `<button class="btn sm" data-act="${a.key}" data-id="${r.id}">${icon(a.icon)}${a.label}</button>`).join(' ')
        + ` <button class="icon-btn" data-edit="${r.id}" title="Ubah">${icon('edit')}</button><button class="icon-btn" data-del="${r.id}" title="Hapus">${icon('trash')}</button>`,
    }];
    $('#list').innerHTML = f.length ? table(cols, f) : empty('Belum ada data.');
  };
  const openForm = (row) => modal({
    title: (row ? 'Ubah ' : 'Tambah ') + newLabel, body: fieldsHTML(fields, row || {}),
    onSubmit: async (d) => {
      if (cfg.beforeSave) d = cfg.beforeSave(d, row);
      if (cfg.save) { const id = await cfg.save(d, row); if (row) Object.assign(row, d); else rows.push({ id, ...d }); }
      else if (row) { await db.update(col, row.id, d); Object.assign(row, d); }
      else { const id = await db.add(col, d); rows.push({ id, ...d }); }
      draw(); toast('Tersimpan');
    },
  });
  $('#btnAdd') && ($('#btnAdd').onclick = () => openForm());
  $('#q').oninput = draw;
  $$('.toolbar [data-redraw]').forEach((el) => (el.onchange = draw));
  $('#list').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const row = rows.find((r) => r.id === (b.dataset.edit || b.dataset.del || b.dataset.id));
    if (!row) return;
    if (b.dataset.edit) openForm(row);
    else if (b.dataset.del) {
      if (!(await confirmBox(`Hapus "${row.nama}"?`, 'Hapus', true))) return;
      await db.remove(col, row.id); if (cfg.afterRemove) await cfg.afterRemove(row); rows.splice(rows.indexOf(row), 1); draw(); toast('Dihapus');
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
    col: 'parts', title: 'Sparepart', newLabel: 'Sparepart',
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
        ])}`,
        onSubmit: async (d) => {
          await db.adjustStock(p.id, d.qty);
          if (d.hargaBeli > 0) { await db.set('partCosts', p.id, { hargaBeli: d.hargaBeli }); p.hargaBeli = d.hargaBeli; }
          await db.add('stockLogs', { partId: p.id, nama: p.nama, qty: d.qty, hargaBeli: d.hargaBeli || p.hargaBeli || 0, supplier: d.supplier, oleh: S.staff?.nama || '' });
          const biaya = d.qty * (d.hargaBeli || Number(p.hargaBeli) || 0);
          if (d.catat && biaya > 0) await db.add('expenses', { olehUid: S.user.uid, tanggal: today(), kategori: 'Pembelian Sparepart', jumlah: biaya, metode: 'Tunai', keterangan: `Stok ${p.nama} +${d.qty}${d.supplier ? ' — ' + d.supplier : ''}`, partId: p.id, oleh: S.staff?.nama || '' });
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
  const jasa = sum(it.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
  const part = sum(it.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
  const jasaPct = Number(m?.komisiJasa) || 0, partPct = Number(m?.komisiPart) || 0;
  return { mechanicId: m?.id || o.mechanicId || '', jasa, part, jasaPct, partPct, nilai: Math.round((jasa * jasaPct + part * partPct) / 100) };
}
// Pakai snapshot saat pembayaran (agar riwayat tidak berubah jika persentase diganti); jika belum ada, hitung dari persentase sekarang
const komisiOf = (o, mechMap) => (o.komisi && o.komisi.mechanicId === o.mechanicId ? o.komisi : komisiSnapshot(o, mechMap[o.mechanicId]));

function periodPicker() {
  const t = today();
  return `<div class="toolbar wrap">
      <label class="field inline"><span>Dari</span><input type="date" id="dFrom" value="${t.slice(0, 8)}01"></label>
      <label class="field inline"><span>Sampai</span><input type="date" id="dTo" value="${t}"></label>
      <div class="seg" id="quick"><button data-q="7">7 hari</button><button data-q="month" class="on">Bulan ini</button><button data-q="last">Bulan lalu</button></div>
    </div>`;
}
function bindPeriod(draw) {
  const t = today();
  $('#quick').onclick = (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    $$('#quick button').forEach((x) => x.classList.toggle('on', x === b));
    const d = new Date();
    if (b.dataset.q === '7') { $('#dFrom').value = addDays(t, -6); $('#dTo').value = t; }
    if (b.dataset.q === 'month') { $('#dFrom').value = t.slice(0, 8) + '01'; $('#dTo').value = t; }
    if (b.dataset.q === 'last') {
      $('#dFrom').value = dayKey(new Date(d.getFullYear(), d.getMonth() - 1, 1).toISOString());
      $('#dTo').value = dayKey(new Date(d.getFullYear(), d.getMonth(), 0).toISOString());
    }
    draw();
  };
  $('#dFrom').onchange = $('#dTo').onchange = () => { $$('#quick button').forEach((x) => x.classList.remove('on')); draw(); };
}

/* =========================================================
   PENGELUARAN
   ========================================================= */
const EXP_CATS = ['Gaji Karyawan', 'Komisi Mekanik', 'Pembelian Sparepart', 'Listrik & Air', 'Sewa Tempat', 'Internet & Pulsa', 'Peralatan & Perawatan', 'Konsumsi', 'Transportasi', 'Pajak & Retribusi', 'Lain-lain'];
// Tidak mengurangi laba bersih secara langsung: belanja stok sudah dihitung lewat modal sparepart terjual,
// komisi sudah dihitung otomatis dari transaksi.
const NON_OPS = ['Pembelian Sparepart', 'Komisi Mekanik'];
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
  const [rows, mechanics] = await Promise.all([isAdmin() ? db.list('expenses') : db.query('expenses', 'olehUid', S.user.uid), db.list('mechanics')]);
  const fields = [...EXP_FIELDS, ...(isAdmin() ? [{ name: 'mechanicId', label: 'Untuk mekanik (gaji/komisi, opsional)', type: 'select', full: true, options: [['', '— Bukan pembayaran mekanik —'], ...mechanics.map((m) => [m.id, m.nama])] }] : [])];
  view.innerHTML = periodPicker() + `
    <div class="toolbar"><div class="search">${icon('search')}<input id="q" type="search" placeholder="Cari keterangan…"></div>
      <select id="fCat" class="inline-select"><option value="">Semua kategori</option>${EXP_CATS.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
    <div id="sum"></div><div class="card flush" id="list"></div>`;

  const draw = () => {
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
      ...(isAdmin() ? [{ label: '', cls: 'r nowrap', render: (e) => `<button class="icon-btn" data-edit="${e.id}" title="Ubah">${icon('edit')}</button><button class="icon-btn" data-del="${e.id}" title="Hapus">${icon('trash')}</button>` }] : []),
    ], f) : empty('Belum ada pengeluaran pada periode ini.');
  };
  const openForm = (row) => modal({
    title: row ? 'Ubah Pengeluaran' : 'Catat Pengeluaran', body: fieldsHTML(fields, row || { tanggal: today() }),
    onSubmit: async (d) => {
      if (d.mechanicId !== undefined) d.mechanicNama = mechanics.find((m) => m.id === d.mechanicId)?.nama || '';
      if (row) { await db.update('expenses', row.id, d); Object.assign(row, d); }
      else { const rec = { ...d, oleh: S.staff?.nama || '', olehUid: S.user.uid }; const id = await db.add('expenses', rec); rows.push({ id, ...rec, createdAt: nowISO() }); }
      draw(); toast('Pengeluaran tersimpan');
    },
  });
  $('#btnAdd').onclick = () => openForm();
  $('#q').oninput = draw; $('#fCat').onchange = draw;
  $('#list').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const row = rows.find((r) => r.id === (b.dataset.edit || b.dataset.del)); if (!row) return;
    if (b.dataset.edit) openForm(row);
    else if (await confirmBox(`Hapus pengeluaran ${rp(row.jumlah)} (${row.kategori})?`, 'Hapus', true)) {
      await db.remove('expenses', row.id); rows.splice(rows.indexOf(row), 1); draw(); toast('Dihapus');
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
  const [orders, mechanics, expenses] = await Promise.all([db.list('orders'), db.list('mechanics'), db.list('expenses')]);
  const mechMap = Object.fromEntries(mechanics.map((m) => [m.id, m]));
  view.innerHTML = periodPicker() + '<div id="kom"></div>';
  let data = [];

  const draw = () => {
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
      <p class="muted small">Komisi dihitung dari transaksi <b>lunas</b> pada periode ini, memakai persentase yang berlaku saat pembayaran. Pembayaran komisi otomatis tercatat di Pengeluaran (kategori Komisi Mekanik).</p>`;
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
  const shown = orders.filter((o) => o.status !== 'batal' && inRange(o.paidAt || o.selesaiAt || o.createdAt))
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
  return (await db.get('mechanics', mid)) || { id: mid, nama: S.staff.nama };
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
  S.unsub = db.watch('orders', 'mechanicId', mech.id, (orders) => {
    const box = $('#mh'); if (!box) return;
    const d = mechData(mech, first, t, orders, []);
    const aktif = orders.filter((o) => ['antri', 'dikerjakan'].includes(o.status)).sort((a, b) => (a.status === 'dikerjakan' ? -1 : 1) - (b.status === 'dikerjakan' ? -1 : 1) || (a.createdAt || '').localeCompare(b.createdAt || ''));
    const siap = orders.filter((o) => o.status === 'selesai');
    const hariIni = orders.filter((o) => ['selesai', 'lunas'].includes(o.status) && dayKey(o.selesaiAt || o.paidAt) === t);
    const recent = orders.filter((o) => o.status === 'lunas').sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || '')).slice(0, 6);
    box.innerHTML = `
      <div class="kpis">
        ${kpi('Komisi bulan ini', rp(d.summary.komisi), 'percent', `${d.summary.unit} unit lunas`, true)}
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
  }, (e) => { const box = $('#mh'); if (box) box.innerHTML = `<div class="hint err">${esc(e.message)}</div>`; });
}

async function pageMekJobs() {
  const mech = await myMechanic();
  setTitle('Pekerjaan Saya', `<span class="live"><i></i>Live</span><button class="btn" id="pdfBtn">${icon('download')}<span>PDF</span></button>`);
  view.innerHTML = periodPicker() + `<div class="tabs" id="tabs"></div><div class="card flush" id="list"><div class="loading"><div class="spinner"></div></div></div>`;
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
  bindPeriod(draw);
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
  S.unsub = db.watch('orders', 'mechanicId', mech.id, (list) => { orders = list; draw(); }, (e) => { if ($('#list')) $('#list').innerHTML = `<div class="hint err m">${esc(e.message)}</div>`; });
}

async function pageMekPay() {
  const mech = await myMechanic();
  setTitle('Gaji & Komisi', `<button class="btn primary" id="pdfBtn">${icon('download')}<span>Unduh PDF</span></button>`);
  const exps = await db.query('expenses', 'mechanicId', mech.id).catch(() => []);
  view.innerHTML = periodPicker() + '<div id="mp"><div class="loading"><div class="spinner"></div></div></div>';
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
  bindPeriod(draw);
  $('#pdfBtn').onclick = (e) => downloadMechPDF(mech, $('#dFrom').value, $('#dTo').value, orders, exps, e.currentTarget);
  S.unsub = db.watch('orders', 'mechanicId', mech.id, (list) => { orders = list; draw(); }, (e) => { if ($('#mp')) $('#mp').innerHTML = `<div class="hint err">${esc(e.message)}</div>`; });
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
   LAPORAN
   ========================================================= */
async function pageReport() {
  const adm = isAdmin();
  setTitle('Laporan', adm ? `<button class="btn" id="btnCsv">${icon('download')}<span>Unduh Excel</span></button>` : '');
  const [orders, expenses, mechanics, costs] = await Promise.all([db.list('orders'), adm ? db.list('expenses') : [], db.list('mechanics'), loadCosts()]);
  const modalOf = (i) => (i.modal !== undefined ? Number(i.modal) || 0 : costs[i.refId] || 0);
  const mechMap = Object.fromEntries(mechanics.map((m) => [m.id, m]));
  const t = today();
  const first = t.slice(0, 8) + '01';
  view.innerHTML = `
    <div class="toolbar wrap">
      <label class="field inline"><span>Dari</span><input type="date" id="dFrom" value="${first}"></label>
      <label class="field inline"><span>Sampai</span><input type="date" id="dTo" value="${t}"></label>
      <div class="seg" id="quick"><button data-q="today">Hari ini</button><button data-q="7">7 hari</button><button data-q="month" class="on">Bulan ini</button><button data-q="last">Bulan lalu</button></div>
    </div>
    <div id="rep"></div>`;

  let paid = [];
  const draw = () => {
    const from = $('#dFrom').value, to = $('#dTo').value;
    paid = orders.filter((o) => o.status === 'lunas' && dayKey(o.paidAt) >= from && dayKey(o.paidAt) <= to)
      .sort((a, b) => (a.paidAt || '').localeCompare(b.paidAt || ''));
    const items = paid.flatMap((o) => (o.items || []).map((i) => ({ ...i, o })));
    const jasaT = sum(items.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
    const partT = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
    const hpp = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * modalOf(i));
    const disk = sum(paid, (o) => o.diskon);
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
    const perMech = group(paid, (o) => o.mechanicNama || '(tanpa mekanik)', (k) => ({ k, n: 0, jasa: 0, t: 0, add(o) { this.n++; this.t += o.total; this.jasa += sum((o.items || []).filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga); } })).sort((a, b) => b.jasa - a.jasa);
    const perPay = group(paid, (o) => o.metodeBayar || '-', (k) => ({ k, n: 0, t: 0, add(o) { this.n++; this.t += o.total; } })).sort((a, b) => b.t - a.t);
    const top = (type) => group(items.filter((i) => i.type === type), (i) => i.nama, (k) => ({ k, q: 0, t: 0, add(i) { this.q += i.qty; this.t += i.qty * i.harga; } })).sort((a, b) => b.q - a.q).slice(0, 10);
    const maxDay = Math.max(1, ...perDay.map((d) => d.t));

    const mini = (title, cols, rows) => `<section class="card flush"><div class="card-head pad"><h2>${title}</h2></div>${rows.length ? table(cols, rows) : '<p class="muted small pad">Tidak ada data.</p>'}</section>`;
    $('#rep').innerHTML = `
      ${!adm ? `<div class="kpis">
        ${kpi('Total pendapatan', rp(total), 'cash', `${fmtDate(from)} – ${fmtDate(to)}`, true)}
        ${kpi('Transaksi lunas', num(paid.length), 'wrench')}
        ${kpi('Rata-rata / transaksi', rp(paid.length ? total / paid.length : 0), 'chart')}
        ${kpi('Diskon', rp(disk), 'tag')}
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
            <div class="pl-row minus"><span>Diskon</span><span>− ${rp(disk)}</span></div>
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
      const items = paid.flatMap((o) => (o.items || []).map((i) => ({ ...i, o })));
      const jasaT = sum(items.filter((i) => i.type === 'jasa'), (i) => i.qty * i.harga);
      const partT = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * i.harga);
      const hpp = sum(items.filter((i) => i.type === 'part'), (i) => i.qty * modalOf(i));
      const total = sum(paid, (o) => o.total), disk = sum(paid, (o) => o.diskon);
      const komisiT = sum(paid, (o) => komisiOf(o, mechMap).nilai);
      const exps = expenses.filter((e) => e.tanggal >= from && e.tanggal <= to).sort((x, y) => x.tanggal.localeCompare(y.tanggal));
      const opex = exps.filter((e) => !NON_OPS.includes(e.kategori));
      const opexCat = [...opex.reduce((m, e) => m.set(e.kategori, (m.get(e.kategori) || 0) + (Number(e.jumlah) || 0)), new Map())];
      const labaBersih = total - hpp - komisiT - sum(opex, (e) => e.jumlah);
      const byDay = [...paid.reduce((m, o) => { const k = dayKey(o.paidAt); const v = m.get(k) || { n: 0, j: 0, p: 0, d: 0, t: 0 }; v.n++; v.j += its(o, 'jasa'); v.p += its(o, 'part'); v.d += Number(o.diskon) || 0; v.t += o.total; return m.set(k, v); }, new Map())];
      const byMech = mechanics.map((m) => { const os = paid.filter((o) => o.mechanicId === m.id); return [m.nama, os.length, sum(os, (o) => its(o, 'jasa')), sum(os, (o) => its(o, 'part')), sum(os, (o) => komisiOf(o, mechMap).nilai)]; }).filter((r) => r[1]);
      const byPart = [...items.filter((i) => i.type === 'part').reduce((m, i) => { const v = m.get(i.nama) || { q: 0, t: 0, h: 0 }; v.q += i.qty; v.t += i.qty * i.harga; v.h += i.qty * modalOf(i); return m.set(i.nama, v); }, new Map())].sort((x, y) => y[1].q - x[1].q);
      const sheets = [
        { name: 'Ringkasan', title: 'LAPORAN LABA RUGI', subtitle: per, columns: [{ label: 'Keterangan', width: 42 }, { label: 'Jumlah', width: 22, type: 'money' }],
          rows: [['Pendapatan jasa', jasaT], ['Penjualan sparepart', partT], ['Diskon', -disk], ['TOTAL PENDAPATAN', total], ['Modal sparepart terjual (HPP)', -hpp], ['LABA KOTOR', total - hpp], ['Komisi mekanik', -komisiT],
            ...opexCat.map(([k, v]) => [k, -v])],
          totals: ['LABA BERSIH', labaBersih] },
        { name: 'Transaksi', title: 'DAFTAR TRANSAKSI LUNAS', subtitle: per,
          columns: [{ label: 'No. WO', width: 18 }, { label: 'Tanggal Bayar', width: 18 }, { label: 'No. Polisi', width: 13 }, { label: 'Kendaraan', width: 20 }, { label: 'Pelanggan', width: 22 }, { label: 'Mekanik', width: 18 },
            { label: 'Jasa', width: 14, type: 'money' }, { label: 'Sparepart', width: 14, type: 'money' }, { label: 'Diskon', width: 12, type: 'money' }, { label: 'Total', width: 15, type: 'money' }, { label: 'Metode', width: 11 }, { label: 'Kasir', width: 16 }],
          rows: paid.map((o) => [o.no, fmtDT(o.paidAt), o.nopol, o.kendaraan, o.customerNama, o.mechanicNama || '-', its(o, 'jasa'), its(o, 'part'), Number(o.diskon) || 0, o.total, o.metodeBayar, showName(o.kasir)]),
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
      <section class="card"><h2>Booking Online</h2>
        <p class="muted small">Bagikan link ini ke pelanggan (bio Instagram, status WhatsApp, Google Maps).</p>
        <div class="copy-row"><input readonly value="${esc(url)}"><button class="btn" id="cpUrl">Salin</button></div>
        <a class="btn ghost sm" href="booking.html" target="_blank" rel="noopener">Buka halaman booking ↗</a></section>
      <section class="card"><h2>Akun Saya</h2>
        <dl class="info-list"><dt>Nama</dt><dd>${esc(S.staff?.nama || '-')}</dd><dt>Email</dt><dd>${esc(S.user.email || '-')}</dd>
        <dt>Peran</dt><dd>${roleLabel(S.staff?.role)}</dd><dt>UID</dt><dd><code class="small">${esc(S.user.uid)}</code></dd></dl>
        <button class="btn sm" id="resetPw">${icon('edit')}Ganti kata sandi (via email)</button></section>
      ${isAdmin() ? `<section class="card"><h2>Data & Cadangan</h2>
        <p class="muted small">Unduh seluruh data bengkel dalam format JSON sebagai cadangan.</p>
        <div class="btn-row wrap"><button class="btn" id="backup">${icon('download')}Unduh cadangan (JSON)</button>
        ${db.demo ? `<button class="btn ghost danger" id="resetDemo">${icon('undo')}Reset data demo</button>` : ''}</div></section>` : ''}
      <section class="card about"><img src="logo-dark.png" alt=""><p class="muted small">AutoSepakat Workshop v2.0<br>${db.demo ? 'Mode demo (localStorage)' : 'Terhubung ke Firebase'}<br>Copyright © SRISP 2026</p></section>
    </div>
  </div>`;

  $('#resetPw').onclick = async () => {
    try { await db.resetPassword(S.user.email); toast('Tautan ganti kata sandi dikirim ke ' + S.user.email); } catch (e) { toast(e.message, 'err'); }
  };
  $('#cpUrl').onclick = () => { navigator.clipboard?.writeText(url); toast('Link disalin'); };
  $('#fSet') && ($('#fSet').onsubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    const d = formData(e.target);
    await db.set('settings', 'bengkel', d);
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
    ]),
    onSubmit: async (d) => {
      try {
        const uid = await db.createUser(d.email, d.password);
        await db.set('staff', uid, { nama: d.nama, email: d.email, role: d.role });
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
    body: `<p class="muted small">Untuk akun yang sudah ada di Firebase Authentication. UID tampil di layar saat staf tersebut mencoba login.</p>` + fieldsHTML([
      { name: 'uid', label: 'UID akun', required: true, full: true },
      { name: 'nama', label: 'Nama', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'role', label: 'Peran', type: 'select', options: roleOpts },
    ]),
    onSubmit: async (d) => { await db.set('staff', d.uid, { nama: d.nama, email: d.email, role: d.role }); toast('Staf ditambahkan'); pageSettings(); },
  }));
  $$('[data-rmstaff]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmBox('Cabut akses staf ini?', 'Cabut akses', true))) return;
    const st = staff.find((x) => x.id === b.dataset.rmstaff);
    await db.remove('staff', b.dataset.rmstaff);
    if (st?.role === 'mekanik' && st.mechanicId) await db.update('mechanics', st.mechanicId, { loginUid: '', loginEmail: '' }).catch(() => {});
    pageSettings();
  }));
  $('#backup')?.addEventListener('click', async () => {
    const cols = ['settings', 'staff', 'customers', 'vehicles', 'mechanics', 'services', 'parts', 'orders', 'bookings', 'stockLogs', 'expenses', 'receipts'];
    const out = { exportedAt: nowISO(), app: 'AutoSepakat Workshop' };
    for (const c of cols) out[c] = await db.list(c).catch(() => []);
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
