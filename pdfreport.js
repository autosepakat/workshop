// Laporan PDF mekanik — AutoSepakat Workshop · Copyright © SRISP 2026
import { rp, num, fmtDate } from './util.js';
import { loadLibs, watermark } from './receipt.js';
import { VERSION } from './version.js';

const t = (s) => String(s ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/•/g, '-').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
let logo = null;
async function getLogo() {
  if (logo) return logo;
  const b = await (await fetch('logo.png')).blob();
  logo = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  return logo;
}

/**
 * data: { bengkel, mech, from, to, rows:[{tanggal,no,nopol,kendaraan,konsumen,pekerjaan,status,jasa,komisi}],
 *         payments:[{tanggal,kategori,keterangan,jumlah}], summary:{unit,jasa,part,komisi,gajiPokok,dibayar} }
 */
export async function mechanicReportPDF(d) {
  await loadLibs();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 12, R = W - M;
  const RED = [225, 6, 0], INK = [20, 20, 22], GREY = [110, 110, 116];
  const b = d.bengkel || {};

  const header = async (first) => {
    await watermark(doc, W, H);
    doc.setFillColor(...INK); doc.rect(0, 0, W, 5, 'F');
    doc.setFillColor(...RED); doc.rect(0, 5, W * 0.4, 1.4, 'F');
    if (first) {
      try { doc.addImage(await getLogo(), 'PNG', M, 11, 52, 52 * 282 / 947); } catch {}
      doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
      doc.text(t(b.nama), R, 14, { align: 'right' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GREY);
      doc.text(doc.splitTextToSize(t(b.alamat), 80).slice(0, 2), R, 18.5, { align: 'right' });
    }
  };
  const footer = () => {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setFillColor(...INK); doc.rect(0, H - 9, W, 9, 'F');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(220);
      doc.text(`Copyright © SRISP 2026  |  AutoSepakat Workshop v${VERSION}  |  Dicetak ${t(new Date().toLocaleString('id-ID'))}`, M, H - 3.6);
      doc.text(`Hal. ${i}/${n}`, R, H - 3.6, { align: 'right' });
    }
  };

  await header(true);
  let y = 34;
  doc.setFillColor(...INK); doc.rect(M, y, W - 2 * M, 11, 'F');
  doc.setFillColor(...RED); doc.rect(M, y, 2.4, 11, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(14);
  doc.text(t(d.title || 'LAPORAN KINERJA & PENGHASILAN MEKANIK'), M + 6, y + 7.4);
  y += 17;
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text(t(d.mech.nama), M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GREY);
  doc.text(`Periode ${t(fmtDate(d.from))} - ${t(fmtDate(d.to))}${d.mech.spesialis ? '   |   ' + t(d.mech.spesialis) : ''}`, M, y + 5);
  y += 11;

  // kotak ringkasan
  const s = d.summary;
  const boxes = [
    ['Unit dikerjakan', num(s.unit)], ['Nilai jasa', rp(s.jasa)], ['Komisi', rp(s.komisi)],
    ['Gaji pokok', rp(s.gajiPokok)], ['Total penghasilan', rp(s.gajiPokok + s.komisi)], ['Sudah diterima', rp(s.dibayar)],
  ];
  const bw = (W - 2 * M - 10) / 3;
  boxes.forEach(([k, v], i) => {
    const x = M + (i % 3) * (bw + 5), yy = y + Math.floor(i / 3) * 17;
    const hl = i === 4;
    doc.setFillColor(...(hl ? RED : [245, 244, 241])); doc.rect(x, yy, bw, 14, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...(hl ? [255, 255, 255] : GREY));
    doc.text(k.toUpperCase(), x + 3, yy + 4.6);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...(hl ? [255, 255, 255] : INK));
    doc.text(v, x + 3, yy + 11);
  });
  y += 40;

  // tabel generik
  const drawTable = async (title, cols, rows, totalRow) => {
    if (y > H - 40) { doc.addPage(); await header(false); y = 16; }
    doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(11); doc.setTextColor(...INK);
    doc.text(title.toUpperCase(), M, y); doc.setFillColor(...RED); doc.rect(M + doc.getTextWidth(title.toUpperCase()) + 3, y - 2, 8, 1.4, 'F');
    y += 4;
    const totalW = cols.reduce((a, c) => a + c.w, 0), scale = (W - 2 * M) / totalW;
    const xs = []; let acc = M; cols.forEach((c) => { xs.push(acc); acc += c.w * scale; });
    const head = () => {
      doc.setFillColor(...INK); doc.rect(M, y, W - 2 * M, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(255);
      cols.forEach((c, i) => {
        const cw = c.w * scale;
        doc.text(c.label, c.align === 'right' ? xs[i] + cw - 2 : xs[i] + 2, y + 4.7, { align: c.align === 'right' ? 'right' : 'left' });
      });
      y += 7;
    };
    head();
    doc.setFontSize(7.6);
    if (!rows.length) { doc.setFont('helvetica', 'italic'); doc.setTextColor(...GREY); doc.text('Tidak ada data pada periode ini.', M + 2, y + 5); y += 9; return; }
    for (let ri = 0; ri < rows.length; ri++) {
      const row = rows[ri];
      const cellLines = cols.map((c, i) => doc.splitTextToSize(t(row[i]), c.w * scale - 4));
      const h = Math.max(...cellLines.map((l) => l.length)) * 3.6 + 3;
      if (y + h > H - 16) { doc.addPage(); await header(false); y = 16; head(); doc.setFontSize(8); }
      if (ri % 2) { doc.setFillColor(247, 246, 243); doc.rect(M, y, W - 2 * M, h, 'F'); }
      doc.setDrawColor(222); doc.setLineWidth(0.15); doc.line(M, y + h, R, y + h);
      cols.forEach((c, i) => {
        const cw = c.w * scale;
        doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); doc.setTextColor(...INK);
        doc.text(cellLines[i], c.align === 'right' ? xs[i] + cw - 2 : xs[i] + 2, y + 4.4, { align: c.align === 'right' ? 'right' : 'left' });
      });
      y += h;
    }
    if (totalRow) {
      doc.setFillColor(253, 231, 230); doc.rect(M, y, W - 2 * M, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...INK);
      cols.forEach((c, i) => {
        if (totalRow[i] === undefined || totalRow[i] === '') return;
        const cw = c.w * scale;
        doc.text(t(totalRow[i]), c.align === 'right' ? xs[i] + cw - 2 : xs[i] + 2, y + 4.7, { align: c.align === 'right' ? 'right' : 'left' });
      });
      y += 7;
    }
    y += 8;
  };

  await drawTable('Motor yang dikerjakan', [
    { label: 'TANGGAL', w: 23 }, { label: 'NO. WO', w: 31 }, { label: 'KENDARAAN', w: 32 }, { label: 'KONSUMEN', w: 26 },
    { label: 'PEKERJAAN', w: 40 }, { label: 'STATUS', w: 21 }, { label: 'JASA', w: 21, align: 'right' }, { label: 'KOMISI', w: 21, align: 'right', bold: true },
  ], d.rows.map((r) => [fmtDate(r.tanggal), r.no, `${r.nopol}\n${r.kendaraan || ''}`, r.konsumen, r.pekerjaan, r.status, rp(r.jasa), r.komisi ? rp(r.komisi) : '-']),
  ['TOTAL', '', `${num(s.unit)} unit lunas`, '', '', '', rp(s.jasa), rp(s.komisi)]);

  await drawTable('Pembayaran diterima', [
    { label: 'TANGGAL', w: 24 }, { label: 'JENIS', w: 34 }, { label: 'KETERANGAN', w: 100 }, { label: 'JUMLAH', w: 30, align: 'right', bold: true },
  ], d.payments.map((p) => [fmtDate(p.tanggal), p.kategori, p.keterangan || '-', rp(p.jumlah)]), ['TOTAL', '', '', rp(s.dibayar)]);

  // ringkasan akhir
  if (y > H - 50) { doc.addPage(); await header(false); y = 20; }
  const sisa = Math.max(0, s.gajiPokok + s.komisi - s.dibayar);
  doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.rect(R - 80, y, 80, 26);
  [['Gaji pokok', rp(s.gajiPokok)], ['Komisi periode ini', rp(s.komisi)], ['Sudah diterima', '- ' + rp(s.dibayar)]].forEach(([k, v], i) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GREY); doc.text(k, R - 77, y + 6 + i * 5);
    doc.setTextColor(...INK); doc.text(v, R - 3, y + 6 + i * 5, { align: 'right' });
  });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Sisa belum diterima', R - 77, y + 22.5); doc.text(rp(sisa), R - 3, y + 22.5, { align: 'right' });
  doc.setFont('helvetica', 'italic'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
  doc.text(doc.splitTextToSize('Komisi dihitung dari servis berstatus LUNAS pada periode ini. Gaji pokok ditampilkan per bulan sesuai data mekanik. Hubungi management bila ada selisih.', R - 90 - M), M, y + 5);

  footer();
  doc.setProperties({ title: `Laporan Mekanik ${d.mech.nama}`, author: b.nama || 'AutoSepakat Workshop', creator: 'AutoSepakat Workshop' });
  return doc.output('blob');
}

/**
 * Slip gaji bulanan (kasir, admin, mekanik)
 * d: { bengkel, nama, peran, bulan, bulanLabel, gajiPokok, payments:[{tanggal, metode, jumlah, rincian:{pokok,bonus,potongan}, keterangan}] }
 */
export async function salarySlipPDF(d) {
  await loadLibs();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = 148, H = 210, M = 10, R = W - M;
  const RED = [225, 6, 0], INK = [20, 20, 22], GREY = [110, 110, 116];
  const b = d.bengkel || {};
  await watermark(doc, W, H);
  doc.setFillColor(...INK); doc.rect(0, 0, W, 4, 'F');
  doc.setFillColor(...RED); doc.rect(0, 4, W * 0.42, 1.4, 'F');
  try { doc.addImage(await getLogo(), 'PNG', M, 9, 46, 46 * 282 / 947); } catch {}
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(t(b.nama), R, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
  doc.text(doc.splitTextToSize(t(b.alamat), 72).slice(0, 2), R, 16, { align: 'right' });

  let y = 30;
  doc.setFillColor(...INK); doc.rect(M, y, W - 2 * M, 10, 'F');
  doc.setFillColor(...RED); doc.rect(M, y, 2.2, 10, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(13); doc.text('SLIP GAJI', M + 6, y + 6.8);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(t(d.bulanLabel).toUpperCase(), R - 3, y + 6.5, { align: 'right' });
  y += 17;
  const kv = (k, v, yy) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GREY); doc.text(k, M, yy); doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.text(t(v), M + 32, yy); };
  kv('Nama', d.nama, y); kv('Jabatan', d.peran, y + 5); kv('Periode', d.bulanLabel, y + 10);
  y += 18;

  const gajiP = d.payments.filter((p) => p.kategori !== 'Komisi Mekanik');
  const komP = d.payments.filter((p) => p.kategori === 'Komisi Mekanik');
  const pokok = gajiP.reduce((s, p) => s + (p.rincian?.pokok ?? p.jumlah), 0);
  const komisi = komP.reduce((s, p) => s + (Number(p.jumlah) || 0), 0);
  const rinc = d.payments.filter((p) => p.rincian);
  const bonus = rinc.reduce((s, p) => s + (p.rincian.bonus || 0), 0);
  const pot = rinc.reduce((s, p) => s + (p.rincian.potongan || 0), 0);
  const total = d.payments.reduce((s, p) => s + (Number(p.jumlah) || 0), 0);
  const line = (k, v, opt = {}) => {
    if (opt.fill) { doc.setFillColor(...opt.fill); doc.rect(M, y - 4.6, W - 2 * M, 7, 'F'); }
    doc.setFont('helvetica', opt.bold ? 'bold' : 'normal'); doc.setFontSize(opt.big ? 11 : 9); doc.setTextColor(...(opt.color || INK));
    doc.text(k, M + 3, y); doc.text(v, R - 3, y, { align: 'right' });
    y += opt.big ? 8 : 6.4;
  };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GREY); doc.text('RINCIAN PENGHASILAN', M, y); y += 5;
  line('Gaji pokok (per bulan)', rp(d.gajiPokok), { fill: [245, 244, 241] });
  line('Gaji pokok dibayar', rp(pokok));
  if (d.komisiInfo || komisi) line(d.komisiInfo ? `Komisi servis (${d.komisiInfo.n} unit)` : 'Komisi servis', rp(komisi));
  line('Bonus / tunjangan / lembur', bonus ? '+ ' + rp(bonus) : rp(0));
  line('Potongan / kasbon', pot ? '- ' + rp(pot) : rp(0), { color: pot ? RED : INK });
  doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.line(M, y - 3.4, R, y - 3.4); y += 2;
  line('TOTAL DITERIMA', rp(total), { bold: true, big: true });
  const sisa = Math.max(0, (d.gajiPokok || 0) - pokok) + Math.max(0, (d.komisiInfo?.total || 0) - komisi);
  if (sisa) line('Sisa belum dibayar', rp(sisa), { color: GREY });
  y += 4;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GREY); doc.text('PEMBAYARAN', M, y); y += 4;
  doc.setFillColor(...INK); doc.rect(M, y, W - 2 * M, 6, 'F');
  doc.setTextColor(255); doc.setFontSize(7.5); doc.text('TANGGAL', M + 2, y + 4); doc.text('METODE', M + 30, y + 4); doc.text('KETERANGAN', M + 52, y + 4); doc.text('JUMLAH', R - 2, y + 4, { align: 'right' });
  y += 6;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...INK);
  for (const p of d.payments) {
    const ket = doc.splitTextToSize(t(p.keterangan || '-'), 56);
    doc.text(t(fmtDate(p.tanggal)), M + 2, y + 4.2); doc.text(t(p.metode || '-'), M + 30, y + 4.2); doc.text(ket, M + 52, y + 4.2);
    doc.setFont('helvetica', 'bold'); doc.text(rp(p.jumlah), R - 2, y + 4.2, { align: 'right' }); doc.setFont('helvetica', 'normal');
    y += Math.max(1, ket.length) * 3.6 + 3;
    doc.setDrawColor(225); doc.setLineWidth(0.15); doc.line(M, y, R, y);
  }
  if (!d.payments.length) { doc.setTextColor(...GREY); doc.text('Belum ada pembayaran pada periode ini.', M + 2, y + 4.5); y += 8; }

  const sy = Math.max(y + 12, H - 52);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GREY);
  doc.text('Penerima,', M + 22, sy, { align: 'center' }); doc.text('Management,', R - 22, sy, { align: 'center' });
  doc.setDrawColor(180); doc.line(M + 4, sy + 20, M + 40, sy + 20); doc.line(R - 40, sy + 20, R - 4, sy + 20);
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.text(t(d.nama), M + 22, sy + 24, { align: 'center' }); doc.text(t(b.nama), R - 22, sy + 24, { align: 'center' });
  doc.setFillColor(...INK); doc.rect(0, H - 9, W, 9, 'F');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(220);
  doc.text(`Copyright © SRISP 2026  |  AutoSepakat Workshop v${VERSION}  |  Dokumen rahasia`, M, H - 3.6);
  doc.setProperties({ title: `Slip Gaji ${d.nama} ${d.bulanLabel}`, author: b.nama || 'AutoSepakat Workshop' });
  return doc.output('blob');
}
