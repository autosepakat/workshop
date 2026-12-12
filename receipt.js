// Kuitansi digital (PDF + QR + barcode) — AutoSepakat Workshop · Copyright © SRISP 2026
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
export const receiptUrl = (id) => new URL('kuitansi.html?k=' + encodeURIComponent(id), location.href).href;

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

/* ---------- snapshot data kuitansi (disimpan di koleksi receipts) ---------- */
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
    mechanicNama: o.mechanicNama || '', keluhan: o.keluhan || '', catatan: o.catatan || '',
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
const getDocLogo = () => getImg('logo-doc.png'); // logo untuk dokumen konsumen (latar putih)
// Watermark logo bengkel di tengah halaman (transparan, di belakang isi)
export async function watermark(doc, W, H) {
  try {
    const img = await getImg('logo-doc.png');
    const w = W * 0.7, h = w * 453 / 1550;
    doc.setGState(new doc.GState({ opacity: 0.07 }));
    doc.addImage(img, 'PNG', (W - w) / 2, (H - h) / 2, w, h, 'wm', 'FAST');
    doc.setGState(new doc.GState({ opacity: 1 }));
  } catch {}
}
// jsPDF font standar hanya mendukung karakter Latin-1
const t = (s) => String(s ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');

// Kuitansi PDF ukuran ½ A4 mendatar (210 × 148 mm = A5 landscape)
export async function receiptPDF(r, url) {
  await loadLibs();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'landscape' });
  const W = 210, H = 148, M = 10, R = W - M;
  const LX = M, LR = 134;          // kolom kiri: identitas & rincian
  const RX = 141, RW = R - RX;     // kolom kanan: total, cap, tanda tangan, QR
  const RED = [225, 6, 0], INK = [0, 0, 0], GREY = [55, 55, 60];
  const b = r.bengkel || {};
  const jual = r.jenis === 'jual';
  r = { ...r, kasir: showName(r.kasir) };

  const frame = async (cont = false) => {
    await watermark(doc, W, H);
    // bingkai
    doc.setDrawColor(...INK); doc.setLineWidth(0.5); doc.rect(4.5, 4.5, W - 9, H - 9);
    doc.setDrawColor(...RED); doc.setLineWidth(1.2); doc.line(4.5, 4.5, 60, 4.5);
    try { doc.addImage(await getDocLogo(), 'PNG', M, 7.5, 50, 50 * 453 / 1550); } catch {}
    doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
    doc.text(t(b.nama), R, 11, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GREY);
    let hy = 14.8;
    doc.splitTextToSize(t(b.alamat), 95).slice(0, 2).forEach((ln) => { doc.text(ln, R, hy, { align: 'right' }); hy += 3.4; });
    if (b.hp) doc.text('Telp/WA ' + t(b.hp), R, hy, { align: 'right' });
    // judul: teks hitam di atas putih (jelas saat dicetak)
    const ty = 23.5;
    doc.setFillColor(...RED); doc.rect(M, ty, 2, 8.5, 'F');
    doc.setTextColor(...INK); doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(14);
    doc.text('KUITANSI PEMBAYARAN' + (cont ? ' (lanjutan)' : ''), M + 5, ty + 6.4);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text('No. ' + t(r.receiptNo), R, ty + 3.6, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(t(fmtDT(r.tanggal)), R, ty + 7.8, { align: 'right' });
    doc.setDrawColor(...INK); doc.setLineWidth(0.6); doc.line(M, ty + 10, R, ty + 10);
    // kaki (di dalam bingkai)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); doc.setTextColor(...GREY);
    doc.text('Kuitansi digital sah tanpa tanda tangan basah  |  ' + doc.splitTextToSize(t(url.replace(/^https?:\/\//, '')), 80)[0], M, H - 7);
    doc.text('Copyright \u00A9 SRISP 2026', R, H - 7, { align: 'right' });
    return ty + 15.5;
  };
  let y = await frame();

  // ---- kolom kiri: "telah terima dari"
  const row = (label, val, bold = false) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GREY); doc.text(label, LX, y);
    doc.setTextColor(...INK); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(t(val), LR - LX - 31);
    doc.text(lines, LX + 31, y);
    y += Math.max(1, lines.length) * 4.3;
  };
  row('Telah terima dari', r.customerNama, true);
  row('Uang sejumlah', terbilang(r.total), true);
  row('Untuk pembayaran', jual ? `Pembelian sparepart, No. ${r.orderNo}` : `Servis ${r.nopol} (${r.kendaraan || '-'}), No. ${r.orderNo}`);
  // meta 2 kolom
  const meta = jual ? [['Jenis', 'Penjualan sparepart'], ['Metode', r.metodeBayar || '-'], ['Kasir', r.kasir || '-'], ['Jml item', String((r.items || []).length)]] : [
    ['No. Polisi', r.nopol], ['Kendaraan', r.kendaraan || '-'],
    ['No. Mesin', r.noMesin || '-'], ['Kilometer', r.km ? num(r.km) + ' km' : '-'],
    ['Mekanik', r.mechanicNama || '-'], ['Kasir', r.kasir || '-'],
  ];
  y += 0.6;
  doc.setDrawColor(225); doc.setLineWidth(0.2); doc.line(LX, y - 2.4, LR, y - 2.4); y += 1.4;
  const half = (LR - LX) / 2;
  meta.forEach(([k, v], i) => {
    const x = LX + (i % 2) * half, yy = y + Math.floor(i / 2) * 4.2;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); doc.setTextColor(...GREY); doc.text(k, x, yy);
    doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.text(doc.splitTextToSize(t(v), half - 21)[0], x + 19, yy);
  });
  y += Math.ceil(meta.length / 2) * 4.2 + 1.6;

  // ---- tabel item (kolom kiri)
  const cols = [LX + 2, LR - 42, LR - 21, LR - 1];
  const head = () => {
    doc.setFillColor(242, 241, 238); doc.rect(LX, y - 3.6, LR - LX, 5.4, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.6); doc.setTextColor(...INK);
    doc.text('URAIAN', cols[0], y); doc.text('QTY', cols[1], y, { align: 'right' }); doc.text('HARGA', cols[2], y, { align: 'right' }); doc.text('JUMLAH', cols[3], y, { align: 'right' });
    y += 4.8;
  };
  head();
  for (const it of (r.items || [])) {
    doc.setFontSize(8.8);
    const name = doc.splitTextToSize(t(it.nama), cols[1] - 12 - cols[0]);
    const need = name.length * 3.9 + (it.diskon ? 3.2 : 0) + 1.2;
    if (y + need > H - 11) { doc.addPage('a5', 'landscape'); y = await frame(true); head(); doc.setFontSize(8.8); }
    doc.setTextColor(...INK); doc.setFont('helvetica', 'normal');
    doc.setFillColor(...(it.type === 'part' ? RED : INK)); doc.rect(LX, y - 2.4, 0.8, 2.8, 'F');
    doc.text(name, cols[0], y);
    doc.text(num(it.qty), cols[1], y, { align: 'right' });
    doc.text(rp(it.harga), cols[2], y, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.text(rp(it.qty * it.harga - (it.diskon || 0)), cols[3], y, { align: 'right' });
    y += name.length * 3.9;
    if (it.diskon) {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(6.8); doc.setTextColor(...RED);
      doc.text(`Diskon - ${rp(it.diskon)} (dari ${rp(it.qty * it.harga)})`, cols[0], y - 0.4);
      y += 3.2;
    }
    y += 1.2;
    doc.setDrawColor(235); doc.line(LX, y - 2.2, LR, y - 2.2);
  }
  if (!(r.items || []).length) { doc.setTextColor(...GREY); doc.setFontSize(8); doc.text('-', cols[0], y); y += 4; }
  // ---- kolom kanan (selalu di halaman terakhir)
  let ry = 40.5;
  doc.setDrawColor(200); doc.setLineWidth(0.25); doc.line(RX - 3.5, 37, RX - 3.5, H - 11);
  const tot = (k, v, big = false) => {
    doc.setFont('helvetica', big ? 'bold' : 'normal'); doc.setFontSize(big ? 12 : 9);
    doc.setTextColor(...(big ? INK : GREY)); doc.text(k, RX, ry);
    doc.setTextColor(...INK); doc.text(v, R, ry, { align: 'right' }); ry += big ? 6.4 : 4.4;
  };
  tot('Subtotal', rp(r.subtotal));
  if (r.diskonItem) tot('Diskon item', '- ' + rp(r.diskonItem));
  if (r.diskon) tot('Diskon nota', '- ' + rp(r.diskon));
  doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.line(RX, ry - 2.4, R, ry - 2.4); ry += 2;
  tot('TOTAL', rp(r.total), true);
  tot('Dibayar (' + t(r.metodeBayar || '-') + ')', rp(r.dibayar));
  tot('Kembali', rp(r.kembali));

  // cap LUNAS
  const sx = RX + RW / 2, sy = ry + 7;
  doc.setTextColor(...RED); doc.setDrawColor(...RED); doc.setLineWidth(0.8);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
  doc.text('LUNAS', sx, sy, { angle: 10, align: 'center' });
  const rr = (cx, cy, w, h, deg) => {
    const a = -deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const p = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, yy]) => [cx + x * c - yy * s, cy + x * s + yy * c]);
    p.forEach((pt, i) => { const q = p[(i + 1) % 4]; doc.line(pt[0], pt[1], q[0], q[1]); });
  };
  rr(sx + 0.4, sy - 3, 34, 11, 10);

  // catatan (garansi / catatan transaksi) — selalu tampil
  let ny = sy + 10;
  const notes = [r.catatan && 'Catatan: ' + r.catatan, b.catatanNota].filter(Boolean);
  const size = 22, by = H - 10.5 - size;
  if (notes.length) {
    doc.setFont('helvetica', 'italic'); doc.setFontSize(7.6); doc.setTextColor(...INK);
    const lines = notes.flatMap((x) => doc.splitTextToSize(t(x), RW));
    const maxL = Math.max(1, Math.floor((by - 2 - ny) / 3.2));
    const shown = lines.length > maxL ? [...lines.slice(0, maxL - 1), lines[maxL - 1].replace(/.{0,3}$/, '...')] : lines;
    doc.text(shown, RX, ny);
  }
  // QR + barcode (kiri) & tanda tangan (kanan) di bawah kolom kanan
  const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), cell = size / n;
  doc.setFillColor(0, 0, 0);
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) if (qr.isDark(a, c)) doc.rect(RX + c * cell, by + a * cell, cell + 0.02, cell + 0.02, 'F');
  const canvas = document.createElement('canvas');
  window.JsBarcode(canvas, r.receiptNo, { format: 'CODE128', displayValue: false, margin: 0, height: 60, width: 2 });
  const bx = RX + size + 3, bw = R - bx;
  doc.addImage(canvas.toDataURL('image/png'), 'PNG', bx, by + size - 9, bw, 7);
  doc.setFont('courier', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...INK);
  doc.text(t(r.receiptNo), bx + bw / 2, by + size + 0.6, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.6); doc.setTextColor(...GREY);
  doc.text('Hormat kami,', bx + bw / 2, by + 1.5, { align: 'center' });
  doc.setDrawColor(190); doc.setLineWidth(0.2); doc.line(bx + 2, by + 9.5, R - 2, by + 9.5);
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
  doc.text(doc.splitTextToSize(t(r.kasir || b.nama), bw)[0], bx + bw / 2, by + 12.6, { align: 'center' });

  doc.setProperties({ title: 'Kuitansi ' + r.receiptNo, subject: 'Kuitansi pembayaran', author: b.nama || 'AutoSepakat Workshop', creator: 'AutoSepakat Workshop' });
  return doc.output('blob');
}

export const receiptFileName = (r) => `Kuitansi-${r.receiptNo}-${String(r.nopol || '').replace(/\s+/g, '')}.pdf`;
