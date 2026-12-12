// Halaman booking publik — AutoSepakat Workshop · Copyright © SRISP 2026
import { db } from './db.js';
import { esc, today, fmtDate, plateCanon, waLink, pad, normHp, cleanMsg } from './util.js';
import { VERSION } from './version.js';
document.querySelectorAll('[data-ver]').forEach((el) => (el.textContent = 'v' + VERSION));
import { setupPWA } from './pwa.js';
import { setupTheme } from './theme.js';
setupPWA();
setupTheme();

const $ = (s) => document.querySelector(s);
const f = $('#bf');
let st = { nama: 'AutoSepakat Workshop' };

// Slot jam 08:00–16:30 tiap 30 menit
const slots = [];
for (let h = 8; h <= 16; h++) for (const m of [0, 30]) slots.push(`${pad(h)}:${pad(m)}`);
f.jam.innerHTML = '<option value="">Pilih jam</option>' + slots.map((s) => `<option>${s}</option>`).join('');
f.tanggal.min = today();
f.tanggal.value = today();

const updateSlots = () => {
  const isToday = f.tanggal.value === today();
  const nowHM = `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
  [...f.jam.options].forEach((o) => { if (o.value) o.disabled = isToday && o.value <= nowHM; });
  if (f.jam.selectedOptions[0]?.disabled) f.jam.value = '';
};
f.tanggal.addEventListener('change', updateSlots);
updateSlots();

(async () => {
  try {
    await db.init();
    const s = await db.get('settings', 'bengkel');
    if (s) st = s;
  } catch {}
  $('#info').innerHTML = [
    st.alamat && `<span>📍 ${esc(st.alamat)}</span>`,
    st.jamBuka && `<span>🕗 ${esc(st.jamBuka)}</span>`,
    st.hp && `<a href="${waLink(st.hp)}" target="_blank" rel="noopener">💬 ${esc(st.hp)}</a>`,
  ].filter(Boolean).join('');
})();

f.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#err').innerHTML = '';
  if (!f.checkValidity()) return f.reportValidity();
  if (normHp(f.hp.value).length < 10) { $('#err').innerHTML = '<div class="hint err">No. WhatsApp tidak valid.</div>'; return; }
  if (f.tanggal.value < today()) { $('#err').innerHTML = '<div class="hint err">Tanggal tidak boleh di masa lalu.</div>'; return; }
  const btn = f.querySelector('[type=submit]');
  btn.disabled = true;
  btn.textContent = 'Mengirim…';
  const d = {
    nama: f.nama.value.trim(), hp: f.hp.value.trim(), nopol: plateCanon(f.nopol.value), kendaraan: f.kendaraan.value.trim(),
    tanggal: f.tanggal.value, jam: f.jam.value, keluhan: f.keluhan.value.trim(), status: 'baru',
  };
  // Jebakan bot: kolom tersembunyi "website" hanya diisi oleh robot spam
  const isBot = !!f.website.value;
  try {
    await db.init();
    // ID = no. HP + tanggal → satu nomor hanya bisa booking sekali per tanggal
    if (!isBot) await db.set('bookings', `${normHp(d.hp)}_${d.tanggal}`, { ...d, createdAt: new Date().toISOString() });
    f.classList.add('hidden');
    const msg = `Halo ${st.nama}, saya ${d.nama} sudah booking servis untuk ${d.nopol} pada ${fmtDate(d.tanggal)} pukul ${d.jam}. Keluhan: ${d.keluhan}`;
    $('#done').innerHTML = `<div class="done-check">✓</div><h2>Booking terkirim!</h2>
      <p>Terima kasih, <b>${esc(d.nama)}</b>. Booking Anda untuk <b>${esc(d.nopol)}</b> pada <b>${fmtDate(d.tanggal)}, ${esc(d.jam)}</b> sudah kami terima.</p>
      <p class="muted">Tim kami akan mengonfirmasi melalui WhatsApp ke ${esc(d.hp)}.</p>
      ${st.hp ? `<a class="btn wa block lg" href="${waLink(st.hp, msg)}" target="_blank" rel="noopener">Konfirmasi via WhatsApp</a>` : ''}
      <button class="btn ghost block" onclick="location.reload()">Buat booking lain</button>`;
    $('#done').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    const dup = /permission|insufficient/i.test(err.message || err.code || '');
    $('#err').innerHTML = `<div class="hint err">${dup ? `Nomor <b>${esc(d.hp)}</b> sudah memiliki booking pada ${esc(fmtDate(d.tanggal))}. Silakan pilih tanggal lain atau hubungi bengkel.` : 'Gagal mengirim booking. ' + esc(cleanMsg(err))}</div>`;
    btn.disabled = false;
    btn.textContent = 'Kirim Booking';
  }
});
