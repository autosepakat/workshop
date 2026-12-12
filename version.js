// Riwayat versi — AutoSepakat Workshop · Copyright © SRISP 2026
export const VERSION = '2.10.1';
export const CHANGELOG = [
  { v: '2.10.1', d: '13 Des 2026', items: [
    'Logo kuitansi & nota untuk konsumen: AUTO SEPAKAT — Solusi Perawatan Sepeda Motor',
  ] },
  { v: '2.10.0', d: '13 Des 2026', items: [
    'Istilah baku: "Kuitansi" (sebelumnya kwitansi) di seluruh aplikasi; tautan kuitansi lama tetap berfungsi',
    'Setiap penghapusan data wajib konfirmasi kata sandi',
    'Sparepart: nomor urut & halaman (30 per halaman)',
  ] },
  { v: '2.9.1', d: '12 Des 2026', items: [
    'Kuitansi & nota: bingkai tepi, huruf lebih besar & hitam pekat agar jelas saat dicetak',
    'Catatan transaksi & catatan nota (garansi) selalu tampil di kuitansi',
  ] },
  { v: '2.9.0', d: '12 Des 2026', items: [
    'Kuitansi PDF ukuran ½ A4 mendatar (210 × 148 mm)',
    'Cetak nota & kuitansi ½ A4: 1 lembar atau 2 rangkap (pelanggan + arsip) dalam 1 kertas A4',
    'Tata letak nota & kuitansi 2 kolom: rincian di kiri, total + tanda tangan di kanan',
  ] },
  { v: '2.8.1', d: '12 Des 2026', items: [
    'Kartu Dashboard bisa diketuk untuk melihat rincian: pendapatan, motor masuk, di bengkel, booking baru',
  ] },
  { v: '2.8.0', d: '12 Des 2026', items: [
    'Pengingat Servis: daftar konsumen jatuh tempo + kirim WhatsApp sekali tekan dengan pesan otomatis',
    'Tanda sudah diingatkan / jangan ingatkan lagi, jumlah jatuh tempo di Dashboard',
    'Batas hari & isi pesan pengingat bisa diatur Management',
  ] },
  { v: '2.7.1', d: '12 Des 2026', items: [
    'No. mesin wajib saat input kendaraan + cek duplikasi otomatis',
    'Motor ganti pelat tetap satu data (riwayat servis tidak terpecah)',
    'No. mesin tampil di work order, nota & kuitansi',
  ] },
  { v: '2.7.0', d: '12 Des 2026', items: [
    'Kas Harian: buka & tutup kas dengan hitung pecahan, selisih otomatis, setoran ke Management',
    'Pop-up buka kas saat login & pengingat tutup kas di jam yang ditentukan',
    'Koreksi salah input: kasir mengajukan, Management menyetujui, perubahan diterapkan otomatis',
    'Menu Persetujuan terpadu: diskon, koreksi, dan verifikasi setoran kas',
    'Sumber uang pengeluaran (laci kas / dana Management); panduan diperbarui menyeluruh',
  ] },
  { v: '2.6.1', d: '12 Des 2026', items: [
    'Gaji pokok + komisi mekanik dibayar sekaligus di hari gajian, satu slip',
    'Tanggal gajian di Pengaturan + pengingat di Dashboard',
  ] },
  { v: '2.6.0', d: '12 Des 2026', items: [
    'Penggajian: gaji pokok semua karyawan (kasir, admin, mekanik), bayar dengan bonus/potongan, slip gaji PDF & WhatsApp',
    'Menu Gaji Saya untuk kasir & admin',
    'Data gaji bersifat rahasia — hanya Management/Admin & karyawan yang bersangkutan',
    'Pesan kesalahan memakai bahasa sehari-hari; nomor versi seragam di seluruh aplikasi',
  ] },
  { v: '2.5.0', d: '12 Des 2026', items: [
    'Jual Sparepart: penjualan langsung tanpa servis (stok, kuitansi, laporan)',
    'Diskon per item & per nota; tampil di nota, kuitansi, laporan & Excel',
    'Kasir mengajukan diskon → Management menyetujui/menolak secara realtime (menu Persetujuan Diskon)',
    'Komisi mekanik dihitung dari nilai setelah diskon item',
  ] },
  { v: '2.4.3', d: '12 Des 2026', items: [
    'Portal mekanik tidak lagi membutuhkan pengaturan index database — langsung berfungsi',
    'Perapian data lama berjalan otomatis saat Admin/Management login (tanpa tombol)',
  ] },
  { v: '2.4.2', d: '12 Des 2026', items: [
    'Beranda mekanik tetap menampilkan pekerjaan aktif walau index database belum dibuat',
    'Pesan & tombol "Buat index" lebih jelas dan terbaca',
  ] },
  { v: '2.4.1', d: '12 Des 2026', items: [
    'Menu Panduan sesuai peran + tombol ? di setiap halaman, bisa dicetak / disimpan PDF',
    'Pengeluaran: kategori Pembelian Sparepart & Komisi Mekanik tidak bisa diinput manual (tercatat otomatis) agar tidak dobel',
  ] },
  { v: '2.4.0', d: '12 Des 2026', items: [
    'Hemat kuota: data dibaca per periode (default hari ini), antrean dibaca per status, badge dihitung tanpa membaca isi data',
    'Pelanggan: 50 terbaru + pencarian no. polisi / no. HP / nama; cari motor di semua tanggal dari menu Servis',
    'Notifikasi booking masuk: bunyi + notifikasi sistem, dan push saat aplikasi ditutup (opsional)',
    'Jejak aktivitas (audit log) untuk aksi penting — tidak bisa diubah/dihapus',
    'Keamanan: dukungan App Check (reCAPTCHA v3), booking dibatasi 1x per no. HP per tanggal, jebakan bot',
  ] },
  { v: '2.3.1', d: '12 Des 2026', items: [
    'Watermark logo bengkel pada kuitansi PDF, kuitansi online, nota cetak & laporan mekanik',
    'Tanggal di kuitansi kini lengkap dengan hari & tahun; tanggal di aplikasi & Excel menyertakan tahun',
  ] },
  { v: '2.3.0', d: '12 Des 2026', items: [
    'Hak akses per peran: Management, Admin, Kasir, Mekanik',
    'Kasir tidak bisa melihat modal sparepart & laba, tidak bisa menghapus pelanggan atau mengubah data master',
    'Portal Mekanik: pekerjaan realtime, performa, gaji & komisi, unduh PDF',
    'Management dapat membuat login untuk mekanik',
    'Laporan diunduh sebagai file Excel (.xlsx) rapi berformat tabel',
    'Harga modal sparepart disimpan terpisah & hanya bisa dibaca Admin/Management',
    'Riwayat versi di samping copyright',
  ] },
  { v: '2.2.0', d: '12 Des 2026', items: [
    'Pencatatan pengeluaran per kategori',
    'Laporan Laba Rugi (laba bersih) & Arus Kas',
    'Komisi mekanik otomatis, pembayaran komisi & slip via WhatsApp',
    'Domain autosepakat.web.id',
  ] },
  { v: '2.1.0', d: '12 Des 2026', items: [
    'Mode terang & gelap',
    'Kuitansi digital PDF dengan QR code verifikasi & barcode',
    'Kirim kuitansi ke WhatsApp pelanggan',
  ] },
  { v: '2.0.0', d: '12 Des 2026', items: [
    'Desain baru bertema otomotif, halaman depan login',
    'Tombol login Management di pojok kanan atas',
    'Aplikasi bisa di-install (PWA) & tetap terbuka saat offline',
    'Pembuatan akun staf langsung dari aplikasi',
  ] },
  { v: '1.0.0', d: '11 Des 2026', items: [
    'Rilis awal: work order servis, antrean, sparepart & stok, kasir & nota, booking online, pelanggan, laporan',
  ] },
];
