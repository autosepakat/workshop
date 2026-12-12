// Halaman kuitansi publik (verifikasi) — AutoSepakat Workshop · Copyright © SRISP 2026
import { db } from './db.js';
import { esc, rp, num, fmtDT, fmtLong, waLink } from './util.js';
import { loadLibs, qrSvg, barcodeSvg, receiptPDF, receiptFileName, terbilang, showName } from './receipt.js';
import { VERSION } from './version.js';
document.querySelectorAll('[data-ver]').forEach((el) => (el.textContent = 'v' + VERSION));
import { setupTheme } from './theme.js';
import { setupPWA } from './pwa.js';
setupTheme();
setupPWA();

const box = document.getElementById('kw');
const id = new URLSearchParams(location.search).get('k') || '';

(async () => {
  let r = null;
  try { await db.init(); if (id) r = await db.get('receipts', id); } catch (e) { console.error(e); }
  if (!r) {
    box.innerHTML = `<div class="card kw-invalid"><div class="done-check bad">!</div><h2>Kuitansi tidak ditemukan</h2>
      <p class="muted">Tautan tidak valid atau kuitansi telah dibatalkan. Hubungi bengkel untuk informasi lebih lanjut.</p></div>`;
    return;
  }
  await loadLibs();
  const b = r.bengkel || {};
  document.title = `Kuitansi ${r.receiptNo} · ${b.nama || 'AutoSepakat Workshop'}`;
  box.innerHTML = `
    <div class="kw-verified">✓ Kuitansi asli — diterbitkan oleh <b>${esc(b.nama)}</b></div>
    <article class="kw-paper">
      <header class="kw-head"><img src="logo-doc.png" alt=""><div><b>${esc(b.nama)}</b><span>${esc(b.alamat)}</span>${b.hp ? `<span>Telp/WA ${esc(b.hp)}</span>` : ''}</div></header>
      <div class="kw-title"><span>Kuitansi Pembayaran</span><small>No. ${esc(r.receiptNo)}</small></div>
      <dl class="kw-rows">
        <dt>Telah terima dari</dt><dd><b>${esc(r.customerNama)}</b></dd>
        <dt>Uang sejumlah</dt><dd><b>${esc(terbilang(r.total))}</b></dd>
        <dt>Untuk pembayaran</dt><dd>${r.jenis === 'jual' ? `Pembelian sparepart, No. ${esc(r.orderNo)}` : `Servis ${esc(r.nopol)} (${esc(r.kendaraan || '-')}), No. ${esc(r.orderNo)}`}</dd>
        <dt>Tanggal bayar</dt><dd>${esc(fmtLong(r.tanggal))}</dd>
      </dl>
      <div class="kw-meta">
        ${r.jenis === 'jual' ? '<div><span>Jenis</span><b>Penjualan sparepart</b></div>' : `<div><span>No. Polisi</span><b>${esc(r.nopol)}</b></div><div><span>Kendaraan</span><b>${esc(r.kendaraan || '-')}</b></div>${r.noMesin ? `<div><span>No. Mesin</span><b>${esc(r.noMesin)}</b></div>` : ''}
        <div><span>Kilometer</span><b>${r.km ? num(r.km) + ' km' : '-'}</b></div><div><span>Mekanik</span><b>${esc(r.mechanicNama || '-')}</b></div>`}
        <div><span>Metode</span><b>${esc(r.metodeBayar || '-')}</b></div><div><span>Kasir</span><b>${esc(showName(r.kasir) || '-')}</b></div>
      </div>
      <table class="kw-items"><thead><tr><th>Uraian</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead><tbody>
        ${(r.items || []).map((i) => `<tr><td>${esc(i.nama)}${i.diskon ? `<div class="kw-disc">Diskon − ${rp(i.diskon)}</div>` : ''}</td><td>${num(i.qty)}</td><td>${rp(i.harga)}</td><td>${i.diskon ? `<s>${rp(i.qty * i.harga)}</s><br>` : ''}<b>${rp(i.qty * i.harga - (i.diskon || 0))}</b></td></tr>`).join('')}
      </tbody></table>
      <div class="kw-tot">
        <div><span>Subtotal</span><span>${rp(r.subtotal)}</span></div>
        ${r.diskonItem ? `<div><span>Diskon item</span><span>- ${rp(r.diskonItem)}</span></div>` : ''}
        ${r.diskon ? `<div><span>Diskon nota</span><span>- ${rp(r.diskon)}</span></div>` : ''}
        <div class="grand"><span>Total</span><span>${rp(r.total)}</span></div>
        <div><span>Dibayar</span><span>${rp(r.dibayar)}</span></div>
        <div><span>Kembali</span><span>${rp(r.kembali)}</span></div>
        <div class="kw-stamp">LUNAS</div>
      </div>
      <div class="kw-codes"><div class="kw-qr">${qrSvg(location.href, 120)}</div><div class="kw-bar">${barcodeSvg(r.receiptNo)}</div></div>
      ${r.catatan ? `<p class="kw-note"><b>Catatan:</b> ${esc(r.catatan)}</p>` : ''}
      ${b.catatanNota ? `<p class="kw-note">${esc(b.catatanNota)}</p>` : ''}
    </article>
    <div class="kw-actions">
      <button class="btn primary lg" id="dl">Unduh PDF</button>
      <button class="btn lg" id="sh" hidden>Bagikan</button>
      ${b.hp ? `<a class="btn wa lg" href="${waLink(b.hp, `Halo ${b.nama}, saya ${r.customerNama} (kuitansi ${r.receiptNo}).`)}" target="_blank" rel="noopener">Hubungi Bengkel</a>` : ''}
    </div>`;
  let blob = null;
  const getBlob = async () => (blob ||= await receiptPDF(r, location.href));
  getBlob().catch(() => {});
  document.getElementById('dl').onclick = async () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await getBlob()); a.download = receiptFileName(r);
    document.body.appendChild(a); a.click(); a.remove();
  };
  const sh = document.getElementById('sh');
  if (navigator.canShare) {
    sh.hidden = false;
    sh.onclick = async () => {
      const file = new File([await getBlob()], receiptFileName(r), { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Kuitansi ' + r.receiptNo }).catch(() => {});
      else navigator.share({ url: location.href, title: 'Kuitansi ' + r.receiptNo }).catch(() => {});
    };
  }
})();
