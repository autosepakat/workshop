// Panduan penggunaan — AutoSepakat Workshop · Copyright © SRISP 2026
// roles: 'office' = Management/Admin/Kasir, 'admin' = Management/Admin, 'kasir', 'mekanik', 'all'
export const GUIDE = [
  {
    id: 'mulai', title: 'Alur kerja harian (mulai di sini)', icon: 'play', roles: ['office'],
    html: `
    <p>Urutan kerja harian dari buka bengkel sampai tutup:</p>
    <ol class="flow">
      <li><b>Buka kas</b> — kasir menghitung uang modal di laci lalu <i>Buka Kas</i> (muncul otomatis saat login). Tanpa kas dibuka, kasir tidak bisa menerima pembayaran.</li>
      <li><b>Motor datang / booking</b> — buka <a href="#servis-baru">Servis Baru</a>, atau dari <a href="#booking">Booking</a> tekan <i>Buat Work Order</i>.</li>
      <li><b>Isi data</b> — ketik no. polisi; jika motor pernah servis, data motor & pemilik terisi otomatis. Isi keluhan & pilih mekanik.</li>
      <li><b>Mulai Kerjakan</b> — status jadi <i>Dikerjakan</i>. Tambahkan <b>jasa</b> & <b>sparepart</b> yang dipakai.</li>
      <li><b>Tandai Selesai</b> — stok sparepart terpotong otomatis. Kirim kabar via tombol <i>Kabari Pelanggan (WA)</i>.</li>
      <li><b>Terima Pembayaran</b> — pilih metode, isi uang diterima, simpan. Status jadi <i>Lunas</i>.</li>
      <li><b>Kuitansi</b> — langsung muncul pilihan: kirim ke WhatsApp pelanggan, bagikan PDF, unduh, atau cetak.</li>
      <li><b>Tutup kas</b> — akhir hari (ada pengingat di jam tutup kas): hitung uang per pecahan → <i>Tutup Kas</i> → serahkan setoran ke Management.</li>
      <li><b>Management memverifikasi</b> setoran di menu <i>Persetujuan</i>.</li>
    </ol>
    <p class="tip">Semua langkah di atas tercatat di Jejak Aktivitas (siapa & jam berapa).</p>`,
  },
  {
    id: 'dashboard', title: 'Dashboard', icon: 'dashboard', roles: ['office'],
    html: `
    <ul>
      <li><b>Status kas</b> — "Kas buka sejak …" atau "Kas belum dibuka" (tombol ke Kas Harian). Peringatan kuning bila kas kemarin belum ditutup.</li>
      <li><b>Pengingat gajian</b> (Management/Admin) — muncul 3 hari sebelum tanggal gajian.</li>
      <li><b>Ketuk kartu ringkasan</b> untuk melihat rinciannya:
        <ul><li><b>Pendapatan hari ini</b> — daftar transaksi lunas (jam, motor/pembeli, metode, kasir), total per metode bayar & per jenis (jasa/sparepart).</li>
        <li><b>Motor masuk hari ini</b> — semua work order hari ini beserta statusnya.</li>
        <li><b>Di bengkel sekarang</b> — dikelompokkan: siap diambil, dikerjakan, antri.</li>
        <li><b>Booking baru</b> — jadwal booking yang belum diproses.</li></ul>
        Ketuk salah satu baris untuk membuka transaksinya.</li>
      <li><b>Pendapatan hari ini</b> — total transaksi yang sudah lunas hari ini.</li>
      <li><b>Motor masuk hari ini</b> — jumlah work order yang dibuat hari ini.</li>
      <li><b>Di bengkel sekarang</b> — motor yang masih antri, dikerjakan, atau selesai tapi belum dibayar/diambil.</li>
      <li><b>Booking baru</b> — booking online yang belum ditindaklanjuti.</li>
      <li><b>Antrean Bengkel</b> — ketuk salah satu motor untuk membuka work order-nya.</li>
      <li><b>Stok Menipis</b> — sparepart yang stoknya sudah di bawah batas minimum.</li>
    </ul>`,
  },
  {
    id: 'servis', title: 'Servis (Work Order)', icon: 'wrench', roles: ['office'],
    html: `
    <h4>Membuat work order</h4>
    <ol>
      <li>Tekan <b>Servis Baru</b>.</li>
      <li>Ketik <b>no. polisi</b> lalu pindah kolom. Jika terdaftar, muncul keterangan hijau berisi pemilik & riwayat servis terakhir.</li>
      <li>Isi <b>No. Mesin</b> (wajib) — lihat di STNK. Motor lama yang belum punya no. mesin wajib dilengkapi saat servis berikutnya.</li>
      <li>Isi nama & no. WhatsApp (untuk kirim kuitansi), keluhan, mekanik, dan estimasi selesai (opsional).</li>
      <li>Tekan <b>Buat Work Order</b>. Motor baru & pelanggan baru otomatis didaftarkan.</li>
    </ol>
    <h4>No. mesin & pencegahan data dobel</h4>
    <ul>
      <li>Satu no. mesin hanya boleh dimiliki satu kendaraan. Huruf besar/kecil, spasi & tanda strip diabaikan saat dicek.</li>
      <li>Jika no. mesin sudah terdaftar dengan no. polisi lain, muncul peringatan merah dengan 2 pilihan:
        <b>Ini motor yang sama (pelat berganti)</b> → data motor & riwayat servis tetap satu, no. polisi diperbarui (pelat lama tetap tercatat); atau <b>Saya salah ketik</b>.</li>
      <li>No. mesin tampil di work order, nota, dan kuitansi.</li>
    </ul>
    <h4>Menambah pekerjaan</h4>
    <ul>
      <li><b>+ Jasa</b> — pilih dari Daftar Jasa (harga otomatis).</li>
      <li><b>+ Sparepart</b> — cari & pilih, isi jumlah. Jika stok kurang, muncul peringatan.</li>
      <li>Jumlah (qty) bisa diubah langsung di tabel; tombol tempat sampah untuk menghapus item.</li>
    </ul>
    <h4>Status & tombol</h4>
    <table class="g-tbl"><tr><th>Status</th><th>Arti</th><th>Tombol yang tersedia</th></tr>
      <tr><td>Antri</td><td>Menunggu dikerjakan</td><td>Mulai Kerjakan, Batalkan WO</td></tr>
      <tr><td>Dikerjakan</td><td>Sedang dikerjakan mekanik</td><td>Tandai Selesai, Cetak Estimasi</td></tr>
      <tr><td>Selesai</td><td>Motor siap diambil, stok sudah terpotong</td><td>Terima Pembayaran, Kabari Pelanggan (WA), Cetak Tagihan, Buka Kembali</td></tr>
      <tr><td>Lunas</td><td>Sudah dibayar</td><td>Kuitansi PDF & WhatsApp, Cetak Nota</td></tr>
      <tr><td>Batal</td><td>Dibatalkan</td><td>Aktifkan Lagi</td></tr></table>
    <p class="tip"><b>Buka Kembali</b> (dari status Selesai) mengembalikan stok sparepart dan membuka kembali item agar bisa diubah.</p>
    <h4>Mencari data servis</h4>
    <ul>
      <li>Tab <b>Aktif / Antri / Dikerjakan / Selesai</b> selalu menampilkan semua motor yang masih di bengkel.</li>
      <li>Tab <b>Lunas / Batal / Semua</b> menampilkan data <b>per periode</b> (default hari ini). Tekan <i>7 hari</i>, <i>Bulan ini</i>, atau pilih tanggal untuk melihat lebih jauh.</li>
      <li>Cari motor lama: ketik no. polisi di kotak cari, lalu tekan <b>Cari no. polisi di semua tanggal</b>.</li>
    </ul>`,
  },
  {
    id: 'bayar', title: 'Pembayaran & Kuitansi', icon: 'cash', roles: ['office'],
    html: `
    <ol>
      <li>Di work order berstatus <i>Selesai</i>, tekan <b>Terima Pembayaran</b>.</li>
      <li>Pilih metode (Tunai / Transfer / QRIS / Debit). Untuk tunai, isi uang diterima atau tekan tombol nominal cepat — kembalian dihitung otomatis.</li>
      <li>Tekan <b>Simpan — Lunas</b>. Kuitansi digital langsung dibuat.</li>
    </ol>
    <h4>Pilihan kuitansi</h4>
    <ul>
      <li><b>Kirim ke WhatsApp</b> — membuka WA ke nomor pelanggan berisi link kuitansi (pelanggan bisa unduh PDF).</li>
      <li><b>Bagikan file PDF</b> — pilih WhatsApp lalu kontak pelanggan untuk mengirim file PDF-nya.</li>
      <li><b>Unduh PDF</b> — kuitansi berukuran <b>½ A4 mendatar</b> (210 × 148 mm).</li>
      <li><b>Cetak kuitansi</b> / <b>Cetak nota rincian</b> — ukuran ½ A4. Pilih <b>1 lembar</b> (dicetak di bagian atas A4) atau <b>2 rangkap</b> (atas untuk pelanggan, bawah arsip bengkel), lalu gunting di garis putus-putus. Pilihan terakhir diingat.</li>
    </ul>
    <h4>Pengaturan printer</h4>
    <ul>
      <li>Kertas <b>A4 (HVS)</b>, orientasi <b>Portrait/Tegak</b>, skala <b>100% / Actual size</b>, margin <b>None/Tanpa</b>.</li>
      <li>Matikan "Headers and footers" agar tidak muncul alamat web di kertas.</li>
      <li>Transaksi dengan item sangat banyak (lebih dari 9) otomatis dicetak 1 lembar ukuran penuh.</li>
    </ul>
    <p>Kuitansi berisi nomor, tanggal lengkap, terbilang, cap LUNAS, watermark logo, QR code verifikasi & barcode. Pelanggan yang memindai QR akan melihat kuitansi asli dari database.</p>
    <p>Kuitansi bisa dibuka lagi kapan saja dari work order berstatus Lunas → <b>Kuitansi PDF & WhatsApp</b>.</p>
    <p class="tip">Kasir wajib <b>membuka kas</b> sebelum bisa menerima pembayaran. Pembayaran tunai otomatis masuk perhitungan laci; transfer/QRIS/debit tidak.</p>
    <h4>Salah input pembayaran?</h4>
    <ul>
      <li><b>Kasir</b>: buka transaksinya → <b>Ajukan Koreksi (salah input)</b> → tunggu persetujuan Management. Lihat bagian <i>Koreksi Salah Input</i>.</li>
      <li><b>Admin/Management</b>: tekan <b>Batalkan Pembayaran</b> → status kembali Selesai & kuitansi dibatalkan → perbaiki → bayar ulang.</li>
      <li><b>Management</b> dapat <b>Hapus WO</b> permanen (stok kembali, jasa & kuitansi ikut terhapus).</li>
    </ul>`,
  },
  {
    id: 'kas', title: 'Kas Harian (buka & tutup kas)', icon: 'cash', roles: ['office'],
    html: `
    <p>Kas harian mencocokkan <b>uang di laci</b> dengan catatan aplikasi, setiap hari.</p>
    <p><b>Seharusnya di laci = modal awal + penerimaan TUNAI − pengeluaran tunai dari laci.</b> Transfer, QRIS & debit tidak dihitung karena tidak masuk laci.</p>
    <h4>Buka kas (pagi)</h4>
    <ol>
      <li>Saat kasir login, muncul pop-up <b>Buka Kas</b> (atau menu <b>Kas Harian</b> → <i>Buka Kas</i>).</li>
      <li>Hitung uang modal/kembalian di laci → isi <b>Uang modal di laci</b>. Angka otomatis terisi dari sisa laci penutupan terakhir.</li>
      <li>Tekan <b>Buka kas</b>. Menu Kas Harian bertanda hijau <i>Buka</i>.</li>
    </ol>
    <h4>Selama hari berjalan</h4>
    <ul>
      <li>Setiap pembayaran tunai otomatis tercatat masuk laci.</li>
      <li>Pengeluaran tunai yang dicatat kasir (mis. beli bensin, konsumsi) otomatis dihitung keluar dari laci.</li>
      <li>Kas yang masih tutup → kasir tidak bisa menerima pembayaran sampai kas dibuka.</li>
    </ul>
    <h4>Tutup kas (akhir hari)</h4>
    <ol>
      <li>Pada <b>jam tutup kas</b> (diatur Management di Pengaturan, default 17:00) muncul pop-up pengingat. Bila masih ada transaksi pilih <i>Nanti</i>; pengingat muncul lagi 30 menit kemudian.</li>
      <li>Menu <b>Kas Harian</b> → <b>Tutup Kas</b>. Isi jumlah lembar/koin tiap pecahan — total dihitung otomatis.</li>
      <li>Isi <b>Disetor ke Management</b> (otomatis = uang fisik − modal awal). Sisanya tetap di laci sebagai modal besok.</li>
      <li>Tekan <b>Tutup kas</b>. Hasil langsung tampil: <b>COCOK</b>, <b>LEBIH</b>, atau <b>KURANG</b>. Bila ada selisih, isi penjelasannya.</li>
      <li>Serahkan uang setoran ke Management.</li>
    </ol>
    <p class="tip">Kasir tidak melihat angka "seharusnya" sebelum menutup kas — uang dihitung apa adanya agar hasilnya jujur. Kas kemarin yang lupa ditutup harus ditutup dulu sebelum transaksi hari ini.</p>
    <div data-role="admin">
    <h4>Management / Admin (akses penuh)</h4>
    <ul>
      <li>Melihat <b>seharusnya di laci</b> secara langsung (live) selama kas buka.</li>
      <li>Bisa <b>buka kas</b> (atas nama kasir yang bertugas) dan <b>tutup kas</b> kapan saja.</li>
      <li>Setiap kas ditutup → bunyi + notifikasi, masuk menu <b>Persetujuan</b> → <b>Verifikasi setoran</b>: isi uang setoran yang benar-benar diterima.</li>
      <li>Di riwayat kas: <b>Rincian</b> (daftar penerimaan & pengeluaran laci, pecahan), <b>Ubah</b>, <b>Buka ulang</b>, <b>Hapus</b>, dan unduh <b>Excel</b>.</li>
      <li>Saat mencatat pengeluaran tunai atau belanja stok, pilih <b>Sumber uang</b>: "laci kas kasir" bila uangnya diambil dari laci, atau "Dana Management".</li>
    </ul>
    </div>`,
  },
  {
    id: 'koreksi', title: 'Koreksi Salah Input (kasir → persetujuan Management)', icon: 'edit', roles: ['office'],
    html: `
    <p>Kasir <b>tidak bisa mengubah atau menghapus</b> data yang sudah tersimpan (transaksi lunas, pengeluaran, kas yang sudah ditutup). Bila salah input, kasir <b>mengajukan koreksi</b> dan Management yang memutuskan. Setelah disetujui, perubahan <b>diterapkan otomatis</b> oleh aplikasi.</p>
    <table class="g-tbl"><tr><th>Salah input</th><th>Di mana mengajukan</th><th>Pilihan koreksi</th><th>Jika disetujui</th></tr>
      <tr><td>Metode bayar salah (mis. Tunai padahal Transfer)</td><td>Buka transaksi lunas → <b>Ajukan Koreksi</b></td><td>Salah metode bayar</td><td>Metode diganti, kuitansi diperbarui, hitungan kas ikut menyesuaikan</td></tr>
      <tr><td>Item, harga, jumlah, atau pelanggan salah</td><td>Buka transaksi lunas → <b>Ajukan Koreksi</b></td><td>Batalkan pembayaran</td><td>Pembayaran dibatalkan (penjualan: stok kembali). Kasir memperbaiki lalu <b>bayar ulang</b></td></tr>
      <tr><td>Pengeluaran salah jumlah/tanggal/metode/keterangan</td><td>Pengeluaran → tombol <b>Koreksi</b> di baris tersebut</td><td>Ubah data</td><td>Data pengeluaran diperbarui</td></tr>
      <tr><td>Pengeluaran dobel / tidak jadi</td><td>Pengeluaran → <b>Koreksi</b></td><td>Hapus</td><td>Pengeluaran dihapus</td></tr>
      <tr><td>Salah hitung uang saat tutup kas</td><td>Kas Harian → riwayat → <b>Ajukan koreksi</b></td><td>Buka ulang kas</td><td>Kas terbuka lagi, kasir menghitung & menutup ulang</td></tr></table>
    <h4>Langkah kasir</h4>
    <ol>
      <li>Tekan <b>Ajukan Koreksi</b> → pilih jenis koreksi → isi data yang benar (bila ada) → tulis <b>alasan</b> → <b>Kirim ke Management</b>.</li>
      <li>Data <b>belum berubah</b> sampai disetujui. Status terlihat di <b>Kas Harian › Pengajuan Koreksi Saya</b>.</li>
      <li>Saat Management memutuskan, layar kasir berbunyi dengan pesan <i>disetujui</i> / <i>ditolak</i> (beserta alasannya).</li>
      <li>Untuk "batalkan pembayaran": setelah disetujui, buka transaksi → perbaiki → <b>Terima Pembayaran</b> lagi.</li>
    </ol>
    <div data-role="admin">
    <h4>Management / Admin</h4>
    <ul>
      <li>Pengajuan masuk ke menu <b>Persetujuan</b> (bunyi + notifikasi), lengkap dengan data sebelum → sesudah dan alasannya.</li>
      <li><b>Setujui & terapkan</b> → aplikasi langsung menjalankan koreksinya. <b>Tolak</b> → isi alasan untuk kasir.</li>
      <li>Jika datanya sudah berubah sebelum diputuskan (mis. sudah dibatalkan), pengajuan otomatis <i>kedaluwarsa</i>.</li>
      <li>Admin/Management tetap bisa mengoreksi langsung tanpa pengajuan. Semua tercatat di Jejak Aktivitas.</li>
    </ul>
    </div>`,
  },
  {
    id: 'persetujuan', title: 'Persetujuan (diskon, koreksi, setoran kas)', icon: 'shield', roles: ['admin'],
    html: `
    <p>Satu tempat untuk semua yang menunggu keputusan Management. Angka merah di menu = jumlah yang menunggu; setiap pengajuan baru berbunyi & muncul notifikasi.</p>
    <table class="g-tbl"><tr><th>Jenis</th><th>Dari</th><th>Tombol</th></tr>
      <tr><td><span class="tag">Diskon</span></td><td>Kasir minta diskon item/nota</td><td>Setujui / Tolak</td></tr>
      <tr><td><span class="tag part">Koreksi</span></td><td>Kasir salah input transaksi, pengeluaran, atau kas</td><td>Setujui & terapkan / Tolak</td></tr>
      <tr><td><span class="tag">Tutup kas</span></td><td>Kasir menutup kas (fisik, seharusnya, selisih, setoran)</td><td>Verifikasi setoran</td></tr></table>
    <p>Tab <b>Riwayat</b> menampilkan keputusan diskon & koreksi per periode.</p>`,
  },
  {
    id: 'jual', title: 'Jual Sparepart (tanpa servis)', icon: 'cart', roles: ['office'],
    html: `
    <ol>
      <li>Menu <b>Jual Sparepart</b> (atau tombol <i>Jual</i> di Dashboard / Servis).</li>
      <li>Isi nama & no. WhatsApp pembeli bila perlu (boleh dikosongkan) → <b>Mulai transaksi</b>.</li>
      <li><b>+ Sparepart</b> → pilih barang & jumlah. Ulangi untuk barang lain.</li>
      <li><b>Terima Pembayaran</b> → stok langsung terpotong, kuitansi bisa dikirim ke WhatsApp / dicetak.</li>
    </ol>
    <ul>
      <li>Penjualan yang belum dibayar berstatus <i>Draft</i> dan tampil di menu Servis › tab Aktif.</li>
      <li>Masuk laporan sebagai penjualan sparepart, tanpa mekanik & tanpa komisi.</li>
      <li>Salah input setelah lunas: kasir <i>Ajukan Koreksi</i>; setelah disetujui stok kembali & status Draft. Admin/Management bisa langsung <i>Batalkan Pembayaran</i>.</li>
    </ul>`,
  },
  {
    id: 'diskon', title: 'Diskon & persetujuan Management', icon: 'tag', roles: ['office'],
    html: `
    <p>Diskon bisa diberikan <b>per item</b> (jasa/sparepart tertentu) atau untuk <b>seluruh nota</b>.</p>
    <h4>Kasir — mengajukan diskon</h4>
    <ol>
      <li>Di work order / penjualan, ketuk ikon <b>label</b> pada item (atau <i>Minta diskon nota</i> di Ringkasan Biaya).</li>
      <li>Pilih nominal (Rp) atau persen (%), isi <b>alasan</b> → <b>Kirim ke Management</b>.</li>
      <li>Item bertanda <i>"Diskon menunggu"</i>. Saat Management memutuskan, layar berbunyi & total berubah otomatis.</li>
    </ol>
    <p class="tip">Kasir tidak bisa memasang diskon sendiri — aturan ini dikunci di database. Jika pelanggan tidak mau menunggu, pembayaran tetap bisa dilakukan tanpa diskon.</p>
    <div data-role="admin">
    <h4>Management / Admin — menyetujui</h4>
    <ul>
      <li>Permintaan baru berbunyi + notifikasi, dan muncul di menu <b>Persetujuan</b> (angka merah).</li>
      <li>Tekan <b>Setujui</b> → diskon langsung diterapkan ke transaksi kasir. Atau <b>Tolak</b> dengan alasan.</li>
      <li>Admin/Management juga bisa langsung memberi diskon lewat ikon label tanpa persetujuan.</li>
      <li>Semua diskon tercatat di Jejak Aktivitas dan tampil terpisah di Laporan (diskon jasa, sparepart, nota).</li>
    </ul>
    <p class="tip">Komisi mekanik dihitung dari nilai jasa <b>setelah</b> diskon item.</p>
    </div>`,
  },
  {
    id: 'booking', title: 'Booking Online & Notifikasi', icon: 'calendar', roles: ['office'],
    html: `
    <ul>
      <li>Bagikan link booking (tombol <b>Salin link booking</b>) ke WhatsApp, Instagram, atau Google Maps. Pelanggan mengisi nama, no. WA, no. polisi, tanggal & jam.</li>
      <li>Satu no. HP hanya bisa booking sekali per tanggal (mencegah dobel/spam).</li>
      <li>Tab <b>Perlu tindakan</b>: booking baru & yang sudah dikonfirmasi. Tab <b>Riwayat</b>: per periode tanggal booking.</li>
      <li>Tombol: <b>Konfirmasi</b> → <b>WA</b> (kirim konfirmasi ke pelanggan) → saat motor datang tekan <b>Buat Work Order</b> (data terisi otomatis). Atau <b>Tolak</b>.</li>
    </ul>
    <h4>Notifikasi booking masuk</h4>
    <ol>
      <li>Di Dashboard tekan <b>Aktifkan</b> pada banner notifikasi (atau Pengaturan/Akun Saya › Notifikasi Booking).</li>
      <li>Izinkan notifikasi saat browser bertanya.</li>
      <li>Tekan <b>Tes bunyi & notifikasi</b> untuk mencoba.</li>
    </ol>
    <p class="tip">Lakukan di setiap HP/komputer yang ingin berbunyi. Di iPhone, install aplikasi ke Layar Utama dulu. Notifikasi saat aplikasi benar-benar ditutup memerlukan pengaturan tambahan oleh pengelola sistem.</p>`,
  },
  {
    id: 'pengingat', title: 'Pengingat Servis (WhatsApp)', icon: 'bell', roles: ['office'],
    html: `
    <p>Mengajak konsumen kembali servis berkala lewat WhatsApp — aman, gratis, tanpa risiko nomor bengkel diblokir.</p>
    <ol>
      <li>Buka menu <b>Pengingat Servis</b> (angka merah = jumlah konsumen yang perlu diingatkan). Dashboard juga menampilkan jumlahnya.</li>
      <li>Tab <b>Perlu diingatkan</b> berisi konsumen yang servis terakhirnya sudah lewat batas hari (default 60 hari), diurutkan dari yang paling lama.</li>
      <li>Tekan <b>Kirim WA</b> → WhatsApp terbuka dengan pesan yang sudah terisi (nama, no. polisi, motor, servis terakhir & link booking) → tekan kirim → kembali ke aplikasi.</li>
      <li>Konsumen otomatis pindah ke tab <b>Sudah diingatkan</b> sehingga tidak terkirim dua kali. Setelah konsumen servis lagi, ia akan muncul kembali saat jatuh tempo berikutnya.</li>
    </ol>
    <ul>
      <li>Ikon ✓ = tandai sudah diingatkan tanpa mengirim (mis. sudah ditelepon).</li>
      <li>Ikon ✕ = <b>jangan ingatkan lagi</b> (konsumen keberatan / membalas STOP). Bisa diaktifkan lagi dari tab <i>Tidak diingatkan</i>.</li>
      <li>No. HP kosong → tombol <i>Isi No. HP</i> membuka data pelanggan.</li>
      <li>Pilih <i>≤ 1 tahun</i> / <i>≤ 2 tahun</i> untuk menjangkau konsumen yang sudah lama tidak datang.</li>
    </ul>
    <p class="tip">Kirim satu per satu seperti chat biasa. Hindari aplikasi "broadcast otomatis" pihak lain — WhatsApp bisa memblokir nomor yang mengirim pesan massal.</p>
    <div data-role="admin">
    <h4>Management / Admin</h4>
    <p>Tombol <b>Atur pesan</b>: ubah batas hari dan isi pesan. Kode otomatis: {nama}, {nopol}, {motor}, {tanggal}, {servis}, {km}, {bengkel}, {link}.</p>
    </div>`,
  },
  {
    id: 'pelanggan', title: 'Pelanggan & Kendaraan', icon: 'users', roles: ['office'],
    html: `
    <ul>
      <li>Halaman menampilkan <b>50 pelanggan terbaru</b>. Untuk pelanggan lain, ketik <b>nama</b>, <b>no. HP</b>, atau <b>no. polisi</b> lalu tekan <b>Cari</b>.</li>
      <li>Buka pelanggan untuk melihat riwayat servis, total belanja, dan daftar motornya.</li>
      <li><b>+ Kendaraan</b> untuk menambah motor milik pelanggan yang sama. <b>No. mesin wajib</b> diisi dan tidak boleh sama dengan kendaraan lain.</li>
      <li>Kendaraan bertanda merah <i>"No. mesin belum diisi"</i> → tekan ikon pensil untuk melengkapi.</li>
      <li>Kasir dapat menambah & mengubah data. Hapus pelanggan: Admin (jika belum punya riwayat) atau Management.</li>
    </ul>
    <p class="tip">Pelanggan baru biasanya tidak perlu ditambah manual — otomatis terdaftar saat membuat work order.</p>`,
  },
  {
    id: 'sparepart', title: 'Sparepart & Stok (belanja stok)', icon: 'box', roles: ['office'],
    html: `
    <h4>Daftar sparepart</h4>
    <p>Daftar diberi <b>nomor urut</b> dan dibagi per <b>halaman (30 sparepart)</b>. Pindah halaman dengan tombol di bawah daftar. Pencarian tetap mencari di semua halaman.</p>
    <h4>Stok berkurang otomatis</h4>
    <p>Saat work order ditandai <b>Selesai</b>, sparepart yang dipakai langsung dikurangi dari stok. Saat <b>Buka Kembali</b> atau <b>Batalkan WO</b>, stok dikembalikan.</p>
    <h4>Belanja / stok masuk — <u>hanya lewat +Stok</u></h4>
    <ol>
      <li>Buka <b>Sparepart</b> → tekan <b>+Stok</b> pada barang yang dibeli.</li>
      <li>Isi jumlah masuk, harga beli baru (jika berubah), dan nama toko.</li>
      <li>Biarkan <b>"Catat sebagai pengeluaran"</b> tercentang → simpan.</li>
    </ol>
    <p>Hasil: stok bertambah <b>dan</b> otomatis tercatat di Pengeluaran sebagai <i>Pembelian Sparepart</i>. <b>Jangan</b> input belanja sparepart lagi di menu Pengeluaran.</p>
    <h4>Sparepart baru</h4>
    <p>Tekan <b>+ Sparepart</b>: isi kode, nama, kategori, harga beli (modal), harga jual, stok, dan stok minimum (batas peringatan).</p>
    <h4>Part yang dibeli dari luar untuk satu motor</h4>
    <ol>
      <li>Daftarkan di Sparepart dengan stok 0 (sekali saja untuk part yang sama).</li>
      <li>Masukkan ke work order (abaikan peringatan stok).</li>
      <li>Tekan +Stok sejumlah yang dibeli → stok kembali 0 dan belanja tercatat.</li>
    </ol>
    <p class="tip">Kasir hanya bisa melihat sparepart (tanpa harga modal). Tambah/ubah/hapus & +Stok khusus Admin/Management — kasir cukup menyerahkan nota toko ke Admin.</p>`,
  },
  {
    id: 'hapus', title: 'Menghapus Data (wajib kata sandi)', icon: 'shield', roles: ['office'],
    html: `
    <p>Setiap penghapusan data tersimpan wajib dikonfirmasi dengan <b>kata sandi akun yang sedang login</b>: pelanggan, kendaraan, sparepart, jasa, mekanik, pengeluaran, work order/penjualan, booking, catatan kas, akses staf, dan persetujuan koreksi "hapus".</p>
    <ul>
      <li>Kata sandi salah → data tidak terhapus. Terlalu sering salah → tunggu beberapa menit.</li>
      <li>Menghapus baris item saat menyusun work order yang belum dibayar tidak perlu kata sandi (itu masih tahap mengedit).</li>
      <li>Semua penghapusan tercatat di Jejak Aktivitas beserta nama & perangkatnya.</li>
    </ul>`,
  },
  {
    id: 'jasa', title: 'Daftar Jasa', icon: 'tag', roles: ['office'],
    html: `<p>Katalog jasa beserta harga resmi (mis. Servis Ringan, Ganti Oli, Tune Up). Dipakai saat menambah jasa ke work order sehingga harga selalu seragam. Tambah/ubah harga: Admin/Management. Kasir hanya bisa memilih dari daftar ini.</p>`,
  },
  {
    id: 'mekanik-admin', title: 'Mekanik (data, komisi, gaji, login)', icon: 'user', roles: ['admin'],
    html: `
    <h4>Menambah mekanik</h4>
    <ol>
      <li>Menu <b>Mekanik</b> → <b>+ Mekanik</b>.</li>
      <li>Isi nama, no. HP, keahlian, <b>komisi dari jasa (%)</b>, komisi dari sparepart (%), dan <b>gaji pokok per bulan</b> → Simpan.</li>
    </ol>
    <h4>Membuat login mekanik</h4>
    <ol>
      <li>Di baris mekanik tekan <b>Login</b> → isi email & kata sandi awal → <b>Buat login</b>.</li>
      <li>Berikan email & sandi ke mekanik. Ia masuk lewat form <b>Masuk</b> di halaman depan.</li>
      <li>Untuk memblokir: tekan <b>Login</b> lagi → <b>Cabut akses login</b>.</li>
    </ol>
    <p class="tip">Mekanik nonaktif tidak muncul di pilihan work order, tetapi riwayatnya tetap tersimpan.</p>`,
  },
  {
    id: 'laporan', title: 'Laporan', icon: 'chart', roles: ['office'],
    html: `
    <ul>
      <li>Default menampilkan <b>hari ini</b>. Tekan <b>7 hari</b>, <b>Bulan ini</b>, <b>Bulan lalu</b>, atau pilih tanggal.</li>
      <li>Berisi pendapatan, pendapatan harian, kinerja mekanik, metode bayar, sparepart & jasa terlaris, daftar transaksi.</li>
    </ul>
    <div data-role="admin">
    <h4>Khusus Admin / Management</h4>
    <ul>
      <li><b>Laba Rugi</b>: pendapatan − modal sparepart <i>yang terjual</i> − komisi mekanik − biaya operasional = <b>Laba bersih</b>.</li>
      <li><b>Arus Kas</b>: uang masuk − semua uang keluar (termasuk belanja stok & komisi yang sudah dibayar).</li>
      <li><b>Unduh Excel</b>: file .xlsx berisi 6 sheet rapi (Ringkasan, Transaksi, Harian, Mekanik, Sparepart, Pengeluaran).</li>
    </ul>
    <p class="tip">Belanja stok tidak langsung mengurangi laba; yang mengurangi laba adalah modal sparepart saat terjual. Karena itu laba bisa berbeda dengan arus kas.</p>
    </div>`,
  },
  {
    id: 'pengeluaran', title: 'Pengeluaran', icon: 'wallet', roles: ['office'],
    html: `
    <table class="g-tbl"><tr><th>Jenis pengeluaran</th><th>Dicatat lewat</th></tr>
      <tr><td>Belanja sparepart (stok)</td><td><b>Otomatis</b> — Sparepart › +Stok</td></tr>
      <tr><td>Komisi mekanik</td><td><b>Otomatis</b> — Komisi Mekanik › Bayar</td></tr>
      <tr><td>Gaji karyawan (kasir, admin, mekanik)</td><td><b>Otomatis</b> — Penggajian › Bayar gaji</td></tr>
      <tr><td>Listrik & air, sewa, internet, konsumsi, transportasi, pajak</td><td>Manual di Pengeluaran</td></tr>
      <tr><td>Alat bengkel, bahan habis pakai (majun, cairan pembersih)</td><td>Manual — kategori <i>Peralatan & Perawatan</i></td></tr></table>
    <p>Cara input manual: <b>+ Pengeluaran</b> → isi tanggal, kategori, jumlah, metode, keterangan → Simpan.</p>
    <ul>
      <li><b>Kasir</b>: pengeluaran <i>tunai</i> otomatis dihitung keluar dari laci kas (kas harus dibuka). Salah input → tombol <b>Koreksi</b> di barisnya.</li>
      <li><b>Management/Admin</b>: pilih <b>Sumber uang</b> — "laci kas kasir" bila uang diambil dari laci, atau "Dana Management". Ubah/hapus langsung dengan ikon pensil/tempat sampah.</li>
    </ul>
    <p class="tip">Kategori <i>Pembelian Sparepart</i>, <i>Komisi Mekanik</i> & <i>Gaji Karyawan</i> sengaja tidak bisa dipilih saat input manual agar tidak tercatat dua kali. Kasir hanya melihat pengeluaran yang ia catat sendiri; perubahan lewat pengajuan koreksi.</p>`,
  },
  {
    id: 'komisi', title: 'Komisi Mekanik', icon: 'percent', roles: ['admin'],
    html: `
    <ul>
      <li>Komisi dihitung otomatis dari servis <b>lunas</b>: nilai jasa × % komisi jasa (+ nilai sparepart × % komisi sparepart bila diisi). Persentase dikunci saat pembayaran.</li>
      <li>Pilih periode (default bulan ini) untuk melihat total, sudah dibayar, dan sisa per mekanik.</li>
      <li><b>Bayar</b> → isi jumlah → tersimpan & otomatis tercatat di Pengeluaran.</li>
      <li><b>Rincian</b> (komisi per motor), <b>PDF</b> (laporan mekanik), <b>Slip WA</b> (kirim slip ke WhatsApp mekanik).</li>
    </ul>`,
  },
  {
    id: 'gaji-admin', title: 'Penggajian (gaji semua karyawan)', icon: 'wallet', roles: ['admin'],
    html: `
    <h4>Pola gaji</h4>
    <table class="g-tbl"><tr><th>Komponen</th><th>Kasir / Admin</th><th>Mekanik</th><th>Dibayar lewat</th></tr>
      <tr><td>Gaji pokok bulanan</td><td>✓</td><td>✓</td><td>Penggajian › Bayar gaji</td></tr>
      <tr><td>Bonus / tunjangan / lembur</td><td>✓</td><td>✓</td><td>Diisi saat Bayar gaji</td></tr>
      <tr><td>Potongan / kasbon</td><td>✓</td><td>✓</td><td>Diisi saat Bayar gaji</td></tr>
      <tr><td>Komisi dari servis</td><td>–</td><td>✓</td><td>Ikut dibayar saat gajian (Penggajian)</td></tr></table>
    <p><b>Hari gajian</b> diatur di Pengaturan › Profil Bengkel (default tanggal 30; bulan yang lebih pendek otomatis memakai hari terakhir). Mulai 3 hari sebelumnya, Dashboard menampilkan pengingat gajian.</p>
    <h4>Langkah</h4>
    <ol>
      <li><b>Atur gaji pokok</b> sekali saja: menu <b>Penggajian</b> → <i>Atur gaji</i> pada tiap karyawan (atau saat membuat akun kasir / data mekanik).</li>
      <li>Pada hari gajian: <b>Penggajian</b> → pilih bulan → <b>Bayar gaji</b> (kasir) atau <b>Bayar gaji + komisi</b> (mekanik). Gaji pokok & komisi sudah terisi otomatis; tambahkan bonus/potongan bila ada → Simpan.</li>
      <li>Kirim <b>Slip</b> (PDF) atau <b>WA</b> ke karyawan — satu slip berisi gaji pokok, komisi, bonus & potongan.</li>
      <li>Perlu membayar komisi di luar jadwal (mis. mingguan)? Pakai menu <b>Komisi Mekanik</b> → Bayar. Saat gajian, jumlah itu otomatis dikurangkan.</li>
    </ol>
    <p class="tip">Pembayaran otomatis tercatat di Pengeluaran (Gaji Karyawan) dan langsung terlihat oleh karyawan di halaman <b>Gaji Saya</b> / portal mekanik. Gaji boleh dibayar bertahap (mis. dua kali sebulan) — sisa dihitung otomatis. Angka gaji hanya bisa dilihat Management/Admin dan karyawan yang bersangkutan.</p>`,
  },
  {
    id: 'gaji-saya', title: 'Gaji Saya', icon: 'cash', roles: ['kasir', 'admin'],
    html: `
    <ul>
      <li>Menampilkan <b>gaji pokok</b> Anda, gaji yang <b>diterima bulan ini</b>, dan <b>sisa</b> yang belum dibayar.</li>
      <li><b>Riwayat Gaji</b> per bulan: rincian pokok, bonus, potongan, metode, dan jumlah diterima.</li>
      <li>Tombol <b>Slip PDF</b> untuk mengunduh slip gaji bulan tersebut.</li>
    </ul>
    <p class="tip">Data gaji Anda hanya bisa dilihat oleh Anda dan Management. Ada selisih? Hubungi Management.</p>`,
  },
  {
    id: 'aktivitas', title: 'Jejak Aktivitas', icon: 'history', roles: ['admin'],
    html: `
    <p>Catatan otomatis siapa melakukan apa dan kapan: login, buat/batal/hapus WO, ubah harga, diskon & item, pembayaran & pembatalannya, stok, data master, pengeluaran, komisi, staf, unduh laporan/cadangan.</p>
    <ul>
      <li>Default hari ini; pilih periode untuk melihat lebih jauh.</li>
      <li>Saring per pengguna, cari kata (no. WO, no. polisi), atau centang <b>Hanya aksi sensitif</b> (tampil merah).</li>
      <li>Catatan <b>tidak bisa diubah atau dihapus siapa pun</b>.</li>
    </ul>`,
  },
  {
    id: 'pengaturan', title: 'Pengaturan, Staf & Cadangan', icon: 'sliders', roles: ['admin'],
    html: `
    <ul>
      <li><b>Profil Bengkel</b>: nama, alamat, no. WA, jam buka, catatan nota — tampil di nota, kuitansi & halaman booking.</li>
      <li><b>Jam pengingat tutup kas</b>: pada jam ini kasir mendapat pop-up untuk menutup kas (default 17:00).</li>
      <li><b>Tanggal gajian</b>: hari pembayaran gaji + komisi (default 30) — dipakai pengingat Dashboard & isian otomatis Penggajian.</li>
      <li><b>Staf & Hak Akses</b> → <b>Buat akun staf</b>: nama, email, kata sandi awal, peran (Kasir / Admin*), gaji pokok (opsional). Cabut akses dengan ikon tempat sampah. <small>*Admin hanya bisa dibuat Management.</small></li>
      <li><b>Notifikasi</b>: aktifkan agar HP berbunyi untuk booking, permintaan diskon, koreksi, dan tutup kas.</li>
      <li><b>Unduh cadangan (JSON)</b>: simpan salinan seluruh data, disarankan seminggu sekali.</li>
    </ul>`,
  },
  {
    id: 'peran', title: 'Hak akses tiap peran', icon: 'shield', roles: ['office'],
    html: `
    <table class="g-tbl"><tr><th>Fitur</th><th>Management</th><th>Admin</th><th>Kasir</th></tr>
      <tr><td>Servis, pembayaran, kuitansi, booking</td><td>✓</td><td>✓</td><td>✓</td></tr>
      <tr><td>Ubah harga item, jasa manual</td><td>✓</td><td>✓</td><td>–</td></tr>
      <tr><td>Diskon item / nota</td><td>✓ langsung</td><td>✓ langsung</td><td>ajukan, perlu persetujuan</td></tr>
      <tr><td>Jual sparepart tanpa servis</td><td>✓</td><td>✓</td><td>✓</td></tr>
      <tr><td>Batalkan WO yang sudah dikerjakan</td><td>✓</td><td>✓</td><td>–</td></tr>
      <tr><td>Batalkan pembayaran / ubah data yang sudah tersimpan</td><td>✓</td><td>✓</td><td>ajukan koreksi, perlu persetujuan</td></tr>
      <tr><td>Buka & tutup kas harian</td><td>✓ (kapan saja)</td><td>✓</td><td>✓ (wajib sebelum terima bayar)</td></tr>
      <tr><td>Lihat "seharusnya di laci", verifikasi setoran, buka ulang/ubah kas</td><td>✓</td><td>✓</td><td>–</td></tr>
      <tr><td>Hapus WO lunas</td><td>✓</td><td>–</td><td>–</td></tr>
      <tr><td>Tambah/ubah pelanggan</td><td>✓</td><td>✓</td><td>✓</td></tr>
      <tr><td>Hapus pelanggan</td><td>✓</td><td>✓ (tanpa riwayat)</td><td>–</td></tr>
      <tr><td>Ubah sparepart, jasa, mekanik, +Stok</td><td>✓</td><td>✓</td><td>lihat saja</td></tr>
      <tr><td>Harga modal, laba rugi, unduh Excel</td><td>✓</td><td>✓</td><td>–</td></tr>
      <tr><td>Persetujuan (diskon, koreksi, setoran kas)</td><td>✓</td><td>✓</td><td>–</td></tr>
      <tr><td>Komisi mekanik, penggajian, aktivitas, pengaturan</td><td>✓</td><td>✓</td><td>–</td></tr>
      <tr><td>Melihat gaji sendiri (Gaji Saya)</td><td>–</td><td>✓</td><td>✓</td></tr>
      <tr><td>Buat akun Admin</td><td>✓</td><td>–</td><td>–</td></tr></table>
    <p class="tip">Mekanik memakai portal sendiri dan hanya melihat data miliknya.</p>`,
  },
  // ---------- MEKANIK ----------
  {
    id: 'mek-beranda', title: 'Beranda', icon: 'dashboard', roles: ['mekanik'],
    html: `
    <ul>
      <li>Tanda <b>● LIVE</b>: data berubah sendiri saat kasir menugaskan motor kepada Anda.</li>
      <li><b>Komisi bulan ini</b>, <b>Sedang dikerjakan</b>, <b>Selesai hari ini</b>, dan <b>Perkiraan penghasilan</b> (gaji pokok + komisi).</li>
      <li><b>Pekerjaan Aktif</b>: ketuk motor untuk melihat keluhan, konsumen, dan item pekerjaan.</li>
    </ul>`,
  },
  {
    id: 'mek-pekerjaan', title: 'Pekerjaan Saya', icon: 'wrench', roles: ['mekanik'],
    html: `
    <ul>
      <li>Daftar motor & konsumen yang Anda servis. Default hari ini; tekan <b>7 hari</b> / <b>Bulan ini</b> / pilih tanggal.</li>
      <li>Tab Aktif / Selesai / Lunas untuk menyaring. Ketuk baris untuk rincian.</li>
      <li>Komisi bertanda * adalah perkiraan — dihitung pasti setelah servis lunas.</li>
      <li>Tombol <b>PDF</b> mengunduh laporan pekerjaan periode yang dipilih.</li>
    </ul>`,
  },
  {
    id: 'mek-gaji', title: 'Gaji & Komisi', icon: 'wallet', roles: ['mekanik'],
    html: `
    <ul>
      <li>Rincian gaji pokok, komisi jasa (dan sparepart bila ada), total penghasilan, yang <b>sudah diterima</b>, dan <b>sisa</b>.</li>
      <li><b>Komisi per Motor</b>: setiap motor lunas beserta komisinya.</li>
      <li><b>Unduh PDF</b>: slip/laporan penghasilan untuk disimpan.</li>
    </ul>
    <p class="tip">Ada selisih? Hubungi management dengan menunjukkan PDF periode tersebut.</p>`,
  },
  // ---------- SEMUA ----------
  {
    id: 'akun', title: 'Akun, tampilan & install aplikasi', icon: 'user', roles: ['all'],
    html: `
    <ul>
      <li><b>Ganti kata sandi</b>: menu Akun Saya / Pengaturan → <i>Ganti kata sandi (via email)</i>, atau <i>Lupa kata sandi?</i> di halaman login.</li>
      <li><b>Mode terang/gelap</b>: ikon bulan/matahari di pojok kanan atas.</li>
      <li><b>Install di HP</b>: tombol <i>Install Aplikasi</i> di halaman login. Android: menu ⋮ › Instal aplikasi. iPhone: Bagikan › Tambah ke Layar Utama.</li>
      <li><b>Keluar</b>: ikon pintu di pojok kiri bawah menu.</li>
      <li><b>Riwayat versi</b>: ketuk nomor versi di samping copyright.</li>
    </ul>`,
  },
  {
    id: 'masalah', title: 'Masalah umum & solusinya', icon: 'alert', roles: ['all'],
    html: `
    <table class="g-tbl"><tr><th>Masalah</th><th>Solusi</th></tr>
      <tr><td>Data kemarin / bulan lalu tidak muncul</td><td>Hampir semua halaman default <b>hari ini</b>. Tekan 7 hari / Bulan ini atau pilih tanggal.</td></tr>
      <tr><td>Motor lama tidak ketemu saat dicari</td><td>Ketik no. polisi lengkap lalu tekan <i>Cari no. polisi di semua tanggal</i>. Data lama dirapikan otomatis saat Management/Admin login setelah update.</td></tr>
      <tr><td>Stok minus</td><td>Sparepart dipakai melebihi stok. Admin menambah lewat +Stok sesuai barang yang dibeli.</td></tr>
      <tr><td>Tampilan belum berubah setelah update</td><td>Tutup lalu buka lagi aplikasi / tarik layar untuk memuat ulang.</td></tr>
      <tr><td>Notifikasi booking tidak bunyi</td><td>Pengaturan › Notifikasi Booking → Aktifkan → Tes. Pastikan izin notifikasi browser tidak diblokir & HP tidak dalam mode senyap.</td></tr>
      <tr><td>"Akses ditolak"</td><td>Akun belum terdaftar sebagai staf atau aturan database belum diperbarui — hubungi Management.</td></tr>
      <tr><td>Kasir tidak bisa menerima pembayaran</td><td>Kas belum dibuka, atau kas kemarin belum ditutup. Buka menu <b>Kas Harian</b>.</td></tr>
      <tr><td>Kas selisih</td><td>Cek <b>Rincian</b> kas: ada pembayaran yang salah metode (tunai/transfer) atau pengeluaran tunai yang belum dicatat? Kasir ajukan koreksi; Management bisa <i>Ubah</i> atau <i>Buka ulang</i> kas.</td></tr>
      <tr><td>Salah input setelah tersimpan (kasir)</td><td>Tekan <b>Ajukan Koreksi</b> pada data tersebut — lihat bagian Koreksi Salah Input.</td></tr>
      <tr><td>Lupa kata sandi</td><td>Halaman login → <i>Lupa kata sandi?</i> → cek email.</td></tr></table>`,
  },
];
