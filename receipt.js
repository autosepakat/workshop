// Kwitansi digital (PDF + QR + barcode) — AutoSepakat Workshop · Copyright © SRISP 2026
import { rp, num, fmtDT, fmtLong } from './util.js';

/* ---------- pemuat library (lazy, hanya saat dibutuhkan) ---------- */
const loaded = {};
function loadScript(src) {
  return (loaded[src] ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => { delete loaded[src]; rej(new Error('Gagal memuat ' + src + '. Periksa koneksi.')); };
    document.head.appendChild(s);
  }));
}
export const loadLibs = () => Promise.all([loadScript('lib-jspdf.js'), loadScript('lib-qrcode.js'), loadScript('lib-barcode.js')]);

export const showName = (n) => (/^super ?admin$/i.test(String(n || '').trim()) ? 'Management' : n);
export const receiptUrl = (id) => new URL('kwitansi.html?k=' + encodeURIComponent(id), location.href).href;

export function genToken(n = 22) {
  const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => c[x % c.length]).join('');
}

/* ---------- terbilang (Bahasa Indonesia) ---------- */
export function terbilang(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const f = (x) =>
    x < 12 ? s[x]
      : x < 20 ? f(x - 10) + ' belas'
      : x < 100 ? f(Math.floor(x / 10)) + ' puluh ' + f(x % 10)
      : x < 200 ? 'seratus ' + f(x - 100)
      : x < 1000 ? f(Math.floor(x / 100)) + ' ratus ' + f(x % 100)
      : x < 2000 ? 'seribu ' + f(x - 1000)
      : x < 1e6 ? f(Math.floor(x / 1000)) + ' ribu ' + f(x % 1000)
      : x < 1e9 ? f(Math.floor(x / 1e6)) + ' juta ' + f(x % 1e6)
      : x < 1e12 ? f(Math.floor(x / 1e9)) + ' miliar ' + f(x % 1e9)
      : f(Math.floor(x / 1e12)) + ' triliun ' + f(x % 1e12);
  const r = (f(n).replace(/\s+/g, ' ').trim() || 'nol') + ' rupiah';
  return r.replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ---------- snapshot data kwitansi (disimpan di koleksi receipts) ---------- */
export function buildReceipt(o, st, kasir) {
  const disc = (i) => (i.uid ? Math.min(Number(o.diskonItem?.[i.uid]) || 0, (Number(i.qty) || 0) * (Number(i.harga) || 0)) : 0);
  const items = (o.items || []).map((i) => ({ type: i.type, nama: i.nama, qty: Number(i.qty) || 0, harga: Number(i.harga) || 0, diskon: disc(i) }));
  const subtotal = items.reduce((s, i) => s + i.qty * i.harga, 0);
  const diskonItem = items.reduce((s, i) => s + i.diskon, 0);
  return {
    receiptNo: 'KW' + String(o.no || '').replace(/^WO/, ''),
    orderNo: o.no, orderId: o.id || '',
    tanggal: o.paidAt || new Date().toISOString(),
    customerNama: o.customerNama || '', nopol: o.nopol || '', kendaraan: o.kendaraan || '', km: Number(o.km) || 0, noMesin: o.noMesin || '',
    mechanicNama: o.mechanicNama || '', keluhan: o.keluhan || '',
    jenis: o.jenis || 'servis', items, subtotal, diskonItem, diskon: Number(o.diskon) || 0, total: Number(o.total) || 0,
    metodeBayar: o.metodeBayar || '', dibayar: Number(o.dibayar) || 0, kembali: Number(o.kembali) || 0,
    kasir: showName(o.kasir || kasir || ''),
    bengkel: { nama: st.nama || '', alamat: st.alamat || '', hp: st.hp || '', catatanNota: st.catatanNota || '' },
  };
}

/* ---------- QR & barcode untuk halaman web ---------- */
export function qrSvg(text, px = 132) {
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
export function barcodeSvg(text) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  window.JsBarcode(svg, text, { format: 'CODE128', displayValue: true, fontSize: 14, height: 52, width: 1.6, margin: 6, background: '#ffffff', lineColor: '#000000', font: 'monospace' });
  return svg.outerHTML;
}

/* ---------- PDF ---------- */
const imgCache = {};
async function getImg(src) {
  if (imgCache[src]) return imgCache[src];
  const blob = await (await fetch(src)).blob();
  imgCache[src] = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  return imgCache[src];
}
const getLogo = () => getImg('logo.png');
// Watermark logo bengkel di tengah halaman (transparan, di belakang isi)
export async function watermark(doc, W, H) {
  try {
    const img = await getImg('logo-light.png');
    const w = W * 0.82, h = w * 282 / 947;
    doc.setGState(new doc.GState({ opacity: 0.07 }));
    doc.addImage(img, 'PNG', (W - w) / 2, (H - h) / 2, w, h, 'wm', 'FAST');
    doc.setGState(new doc.GState({ opacity: 1 }));
  } catch {}
}
// jsPDF font standar hanya mendukung karakter Latin-1
const t = (s) => String(s ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');

export async function receiptPDF(r, url) {
  await loadLibs();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = 148, H = 210, M = 10, R = W - M;
  const RED = [225, 6, 0], INK = [20, 20, 22], GREY = [110, 110, 116];
  const b = r.bengkel || {};
  r = { ...r, kasir: showName(r.kasir) };
  await watermark(doc, W, H);

  // pita atas
  doc.setFillColor(...INK); doc.rect(0, 0, W, 4, 'F');
  doc.setFillColor(...RED); doc.rect(0, 4, W * 0.42, 1.4, 'F');

  // logo & identitas bengkel
  try { doc.addImage(await getLogo(), 'PNG', M, 9, 46, 46 * 282 / 947); } catch {}
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(t(b.nama), R, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
  let hy = 16;
  doc.splitTextToSize(t(b.alamat), 72).slice(0, 3).forEach((ln) => { doc.text(ln, R, hy, { align: 'right' }); hy += 3.4; });
  if (b.hp) doc.text('Telp/WA ' + t(b.hp), R, hy, { align: 'right' });

  // judul
  let y = 30;
  doc.setFillColor(...INK); doc.rect(M, y, W - 2 * M, 10, 'F');
  doc.setFillColor(...RED); doc.rect(M, y, 2.2, 10, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(13);
  doc.text('KWITANSI PEMBAYARAN', M + 6, y + 6.8);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text('No. ' + t(r.receiptNo), R - 3, y + 6.5, { align: 'right' });

  // "telah terima dari" ala kwitansi
  y += 15;
  doc.setTextColor(...INK);
  const row = (label, val, yy, bold = false) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GREY); doc.text(label, M, yy);
    doc.setTextColor(...INK); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(9);
    const lines = doc.splitTextToSize(t(val), W - 2 * M - 34);
    doc.text(lines, M + 34, yy);
    return yy + Math.max(1, lines.length) * 4.4;
  };
  y = row('Telah terima dari', r.customerNama, y, true);
  y = row('Uang sejumlah', terbilang(r.total), y, true);
  const jual = r.jenis === 'jual';
  y = row('Untuk pembayaran', jual ? `Pembelian sparepart, No. ${r.orderNo}` : `Servis ${r.nopol} (${r.kendaraan || '-'}), No. ${r.orderNo}`, y);
  y = row('Tanggal bayar', fmtLong(r.tanggal), y);

  // meta 2 kolom
  y += 1.5;
  doc.setDrawColor(225); doc.setLineWidth(0.2); doc.line(M, y, R, y); y += 5;
  const meta = jual ? [['Jenis', 'Penjualan sparepart'], ['Metode bayar', r.metodeBayar || '-'], ['Kasir', r.kasir || '-'], ['Jumlah item', String((r.items || []).length)]] : [
    ['No. Polisi', r.nopol], ['Kendaraan', r.kendaraan || '-'],
    ['No. Mesin', r.noMesin || '-'], ['Kilometer', r.km ? num(r.km) + ' km' : '-'],
    ['Mekanik', r.mechanicNama || '-'], ['', ''],
    ['Metode bayar', r.metodeBayar || '-'], ['Kasir', r.kasir || '-'],
  ];
  doc.setFontSize(8);
  meta.forEach(([k, v], i) => {
    const x = i % 2 ? W / 2 + 2 : M;
    const yy = y + Math.floor(i / 2) * 4.6;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...GREY); doc.text(k, x, yy);
    doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.text(doc.splitTextToSize(t(v), W / 2 - 26)[0], x + 22, yy);
  });
  y += Math.ceil(meta.length / 2) * 4.6 + 1.2;

  // tabel item
  const cols = [M + 2, R - 50, R - 26, R - 2];
  const head = () => {
    doc.setFillColor(242, 241, 238); doc.rect(M, y - 4.2, W - 2 * M, 6.4, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
    doc.text('URAIAN', cols[0], y); doc.text('QTY', cols[1], y, { align: 'right' }); doc.text('HARGA', cols[2], y, { align: 'right' }); doc.text('JUMLAH', cols[3], y, { align: 'right' });
    y += 6;
  };
  head();
  doc.setFontSize(8.5);
  for (const it of (r.items || [])) {
    const name = doc.splitTextToSize(t(it.nama), R - 54 - cols[0]);
    if (y + name.length * 4 > H - 62) { doc.addPage('a5'); await watermark(doc, W, H); y = 16; head(); doc.setFontSize(8.5); }
    doc.setTextColor(...INK); doc.setFont('helvetica', 'normal');
    doc.setFillColor(...(it.type === 'part' ? RED : INK)); doc.rect(M, y - 2.6, 0.9, 3, 'F');
    doc.text(name, cols[0], y);
    doc.text(num(it.qty), cols[1], y, { align: 'right' });
    doc.text(rp(it.harga), cols[2], y, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.text(rp(it.qty * it.harga - (it.diskon || 0)), cols[3], y, { align: 'right' });
    y += name.length * 4;
    if (it.diskon) {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(7.5); doc.setTextColor(...RED);
      doc.text(`Diskon - ${rp(it.diskon)} (dari ${rp(it.qty * it.harga)})`, cols[0], y);
      doc.setFontSize(8.5); doc.setTextColor(...INK); y += 3.6;
    }
    y += 1.6;
    doc.setDrawColor(235); doc.line(M, y - 2.4, R, y - 2.4);
  }
  if (!(r.items || []).length) { doc.setTextColor(...GREY); doc.text('-', cols[0], y); y += 5; }

  // total
  y += 2;
  const tot = (k, v, big = false) => {
    doc.setFont('helvetica', big ? 'bold' : 'normal'); doc.setFontSize(big ? 11 : 8.5);
    doc.setTextColor(...(big ? INK : GREY)); doc.text(k, R - 52, y);
    doc.setTextColor(...INK); doc.text(v, R - 2, y, { align: 'right' }); y += big ? 6.5 : 4.6;
  };
  tot('Subtotal', rp(r.subtotal));
  if (r.diskonItem) tot('Diskon item', '- ' + rp(r.diskonItem));
  if (r.diskon) tot('Diskon nota', '- ' + rp(r.diskon));
  doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.line(R - 54, y - 2.6, R, y - 2.6); y += 2;
  tot('TOTAL', rp(r.total), true);
  tot('Dibayar', rp(r.dibayar));
  tot('Kembali', rp(r.kembali));

  // cap LUNAS (miring)
  const sx = M + 28, sy = y - 16;
  doc.setTextColor(...RED); doc.setDrawColor(...RED); doc.setLineWidth(0.9);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
  doc.text('LUNAS', sx, sy, { angle: 12, align: 'center' });
  const rr = (cx, cy, w, h, deg) => {
    const a = -deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const p = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, yy]) => [cx + x * c - yy * s, cy + x * s + yy * c]);
    p.forEach((pt, i) => { const q = p[(i + 1) % 4]; doc.line(pt[0], pt[1], q[0], q[1]); });
  };
  rr(sx + 0.6, sy - 3.4, 38, 12, 12);

  // area bawah: QR + barcode + tanda tangan
  let by = Math.max(y + 4, H - 56);
  if (by > H - 52) { doc.addPage('a5'); await watermark(doc, W, H); by = 20; }
  const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), size = 28, cell = size / n;
  doc.setFillColor(0, 0, 0);
  for (let rr2 = 0; rr2 < n; rr2++) for (let cc = 0; cc < n; cc++) if (qr.isDark(rr2, cc)) doc.rect(M + cc * cell, by + rr2 * cell, cell + 0.02, cell + 0.02, 'F');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...GREY);
  doc.text(['Pindai QR untuk', 'verifikasi keaslian', 'kwitansi ini.'], M + size + 3, by + 4);

  const canvas = document.createElement('canvas');
  window.JsBarcode(canvas, r.receiptNo, { format: 'CODE128', displayValue: false, margin: 0, height: 70, width: 2.4 });
  const bw = 54, bh = 11;
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', M + size + 3, by + size - bh - 4, bw, bh);
  doc.setFont('courier', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...INK);
  doc.text(t(r.receiptNo), M + size + 3 + bw / 2, by + size + 0.2, { align: 'center' });

  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GREY);
  doc.text('Hormat kami,', R - 18, by + 3, { align: 'center' });
  doc.setDrawColor(180); doc.setLineWidth(0.2); doc.line(R - 34, by + 22, R - 2, by + 22);
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold');
  doc.text(t(r.kasir || b.nama), R - 18, by + 26, { align: 'center' });

  // catatan & footer
  doc.setFont('helvetica', 'italic'); doc.setFontSize(7); doc.setTextColor(...GREY);
  if (b.catatanNota) doc.text(doc.splitTextToSize(t(b.catatanNota), W - 2 * M), M, by + 35);
  doc.setFillColor(...INK); doc.rect(0, H - 10, W, 10, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(230);
  doc.text('Kwitansi digital sah tanpa tanda tangan basah', M, H - 5.6);
  doc.text('Copyright © SRISP 2026', R, H - 5.6, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(5.5); doc.setTextColor(160);
  doc.text(doc.splitTextToSize(t(url.replace(/^https?:\/\//, '')), W - 2 * M)[0], M, H - 2.4);

  doc.setProperties({ title: 'Kwitansi ' + r.receiptNo, subject: 'Kwitansi pembayaran servis', author: b.nama || 'AutoSepakat Workshop', creator: 'AutoSepakat Workshop' });
  return doc.output('blob');
}

export const receiptFileName = (r) => `Kwitansi-${r.receiptNo}-${String(r.nopol || '').replace(/\s+/g, '')}.pdf`;
