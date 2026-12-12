# AutoSepakat Workshop v2.8

Alamat aplikasi: **https://autosepakat.web.id**

Aplikasi web + PWA manajemen **bengkel sepeda motor** bertema gelap otomotif.
Hosting: **GitHub Pages** (atau Firebase Hosting) · Database & login: **Firebase**.

> Copyright © SRISP 2026. All rights reserved.

---

## Semua file berada di SATU folder (tanpa subfolder)

Ini disengaja, supaya bisa di-upload ke GitHub langsung dari HP
(GitHub di HP tidak bisa meng-upload folder).

```
index.html            ← halaman depan (login staf + tombol ADMIN)
booking.html          ← booking online untuk pelanggan
style.css
app.js  db.js  util.js  pwa.js  theme.js  receipt.js  booking.js
kuitansi.html  kuitansi.js   ← halaman kuitansi online (verifikasi via QR)
lib-jspdf.js  lib-qrcode.js  lib-barcode.js   ← library PDF, QR code & barcode
firebase-config.js    ← sudah berisi config project autosepakat-5d3e7
sw.js  manifest.json  ← PWA (bisa di-install ke HP)
logo.png  logo-dark.png  logo-light.png  icon-192.png  icon-512.png  icon-maskable-512.png  apple-touch-icon.png
firestore.rules       ← aturan keamanan (dipasang di Firebase Console)
firebase.json  .firebaserc  firestore.indexes.json  .nojekyll
```

---

## 1. Upload ke GitHub (dari HP)

1. Buka repository Anda di github.com.
2. **Hapus file/folder versi lama** (`public/`, `css/`, `js/`, `img/`, `index.html` lama, dll).
3. **Add file › Upload files** → pilih **semua file** hasil ekstrak zip → **Commit changes**.
4. **Settings › Pages** → Source: *Deploy from a branch* → Branch: `main` / folder `/ (root)` → Save.
5. Tunggu 1–2 menit, buka `https://USERNAME.github.io/NAMA-REPO/`.

> Jika setelah update tampilan masih versi lama, tutup lalu buka lagi aplikasinya (atau tarik layar untuk refresh) — service worker akan mengambil versi terbaru.

## 1b. Domain autosepakat.web.id

1. File **`CNAME`** (isi: `autosepakat.web.id`) sudah ada di zip — ikut di-upload ke GitHub.
2. Di panel DNS tempat membeli domain, buat record:

   | Tipe | Nama/Host | Nilai |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | CNAME | www | USERNAME.github.io |

   Hapus record A/CNAME lama untuk `@` dan `www` (mis. parkir domain dari registrar).
3. GitHub › Settings › Pages › **Custom domain**: `autosepakat.web.id` → Save. Setelah centang hijau, aktifkan **Enforce HTTPS** (sertifikat bisa butuh beberapa jam).
4. Firebase › Authentication › Settings › **Authorized domains** → tambahkan `autosepakat.web.id` dan `www.autosepakat.web.id`.

Propagasi DNS biasanya beberapa menit sampai 24 jam.

## 2. Pengaturan Firebase (sekali saja)

1. **Authentication › Sign-in method** → pastikan **Email/Password** aktif.
2. **Authentication › Settings › Authorized domains** → **Add domain** → tambahkan `USERNAME.github.io`.
3. **Firestore Database** → buat database (lokasi `asia-southeast2` Jakarta) bila belum ada.
4. **Firestore › Rules** → hapus isinya, tempel seluruh isi file **`firestore.rules`** → **Publish**.
   (Wajib diulang setiap ada versi baru `firestore.rules` — v2.4 menambah koleksi `auditLogs` & `pushTokens`.)

## 3. Login

| Siapa | Cara masuk |
|---|---|
| **Management** (pemilik) | Tombol **MANAGEMENT** di pojok kanan atas → cukup ketik **kata sandi** akun `autosepakat191126@gmail.com` |
| **Admin / Kasir** | Form **Masuk** di halaman depan, akun dibuat di Pengaturan › Staf & Hak Akses |
| **Mekanik** | Form **Masuk** di halaman depan, akun dibuat di menu **Mekanik › Login** |

### Hak akses per peran

| Fitur | Management | Admin | Kasir | Mekanik |
|---|:-:|:-:|:-:|:-:|
| Servis, pembayaran, kuitansi, booking | ✓ | ✓ | ✓ | – |
| Ubah harga item & diskon, jasa manual | ✓ | ✓ | – | – |
| Batalkan WO yang sudah dikerjakan | ✓ | ✓ | – | – |
| Hapus WO lunas | ✓ | – | – | – |
| Tambah/ubah pelanggan | ✓ | ✓ | ✓ | – |
| Hapus pelanggan (tanpa riwayat / dengan riwayat) | ✓ / ✓ | ✓ / – | – | – |
| Lihat sparepart, jasa, mekanik | ✓ | ✓ | lihat saja | – |
| Ubah/hapus sparepart, jasa, mekanik, tambah stok | ✓ | ✓ | – | – |
| Harga modal sparepart | ✓ | ✓ | – | – |
| Laporan pendapatan | ✓ | ✓ | ✓ (tanpa laba) | – |
| Laba rugi, arus kas, unduh Excel | ✓ | ✓ | – | – |
| Pengeluaran | semua | semua | catat & lihat milik sendiri | – |
| Komisi mekanik & slip | ✓ | ✓ | – | milik sendiri |
| Pengaturan bengkel & staf | ✓ (termasuk Admin) | ✓ (Kasir & Mekanik) | – | – |
| Pekerjaan, performa, gaji & komisi realtime + PDF | – | – | – | ✓ (milik sendiri) |

Batasan ini dijaga di dua lapis: tampilan aplikasi **dan** Firestore Rules di server (contoh: harga modal disimpan di koleksi `partCosts` yang hanya bisa dibaca Admin/Management).
Catatan: data persentase komisi & gaji pokok mekanik ikut tersimpan di dokumen mekanik yang bisa dibaca kasir (untuk memilih mekanik), namun tidak ditampilkan di aplikasi kasir.

Management otomatis punya akses penuh — tidak perlu membuat dokumen apa pun di Firestore.

**Menambah staf:** Pengaturan › Staf & Hak Akses › **Buat akun staf** (isi nama, email, kata sandi awal, peran).


Ganti email Management: ubah `SUPERADMIN_EMAIL` di `firebase-config.js` **dan** email di fungsi `isSuper()` pada `firestore.rules`.

## 4. Install sebagai aplikasi (PWA)

- **Android (Chrome):** tombol **Install Aplikasi** di halaman login, atau menu ⋮ › *Instal aplikasi*.
- **iPhone (Safari):** tombol Bagikan › *Tambah ke Layar Utama*.

Aplikasi terbuka layar penuh tanpa bilah browser, punya ikon sendiri, pintasan (Servis Baru, Antrean, Booking), dan data yang sudah dibuka tetap terbaca saat sinyal hilang.

---

## Fitur

- **Dashboard** — pendapatan hari ini, motor masuk, antrean, stok menipis, booking baru
- **Work order** — input via no. polisi (data motor & pemilik otomatis), status *Antri → Dikerjakan → Selesai → Lunas*, mekanik, jasa & sparepart, diskon
- **Stok otomatis** — terpotong saat servis selesai, kembali bila WO dibuka/dibatalkan
- **Kasir** — Tunai/Transfer/QRIS/Debit, kembalian, cetak nota A5 / tagihan / estimasi
- **Kuitansi digital PDF** — terbit otomatis saat pembayaran lunas: nomor kuitansi, *terbilang*, cap LUNAS, **QR code** verifikasi & **barcode** Code128. Bisa:
  - **Kirim ke WhatsApp** pelanggan langsung ke nomornya (berisi link kuitansi online + tombol unduh PDF)
  - **Bagikan file PDF** (Android/iPhone: pilih WhatsApp → kontak)
  - **Unduh PDF** / cetak
  - Pelanggan memindai QR → membuka `kuitansi.html` yang menampilkan kuitansi asli dari database
- **Pengeluaran** — catat gaji, listrik, sewa, internet, peralatan, dll. Tambah stok sparepart otomatis tercatat sebagai pengeluaran *Pembelian Sparepart*
- **Laba bersih** — Laporan › Laba Rugi: pendapatan − modal sparepart terjual − komisi − biaya operasional; plus Arus Kas (uang masuk − semua uang keluar)
- **Komisi mekanik** — persentase per mekanik (dari jasa dan/atau sparepart), dihitung otomatis dari transaksi lunas, tombol Bayar (tercatat di Pengeluaran), rincian per motor, slip komisi via WhatsApp. Khusus admin
- **Mode terang & gelap** — tombol matahari/bulan di pojok kanan atas, tersimpan otomatis
- **WhatsApp** — kabari motor selesai + rincian biaya, ucapan terima kasih, konfirmasi booking
- **Booking online** — `booking.html` untuk pelanggan → staf konfirmasi / jadikan work order
- **Pelanggan & kendaraan**, **Sparepart** (tambah stok tercatat), **Daftar jasa**, **Mekanik**
- **Laporan** — pendapatan, laba rugi, harian, kinerja mekanik, metode bayar, terlaris; **unduh Excel (.xlsx)** 6 sheet berformat tabel rapi
- **Pengaturan** — profil bengkel, staf & hak akses, ganti kata sandi, cadangan data JSON

## Struktur data Firestore

`staff`, `settings/bengkel`, `partCosts` (harga modal), `expenses` (pengeluaran), `receipts` (kuitansi, dibuka publik hanya lewat ID acak), `customers`, `vehicles`, `mechanics`, `services`, `parts`, `orders`, `bookings`, `stockLogs`.

## Opsional: Firebase Hosting
`firebase.json` sudah disiapkan (folder publik = root). Dari komputer: `npm i -g firebase-tools && firebase login && firebase deploy`.

---

Copyright © SRISP 2026. All rights reserved.


## Riwayat versi
Klik nomor versi di samping copyright (bawah layar) untuk melihat riwayat perubahan.


---

## Pembaruan v2.4 — langkah setelah upload

1. **Firestore › Rules** → tempel ulang isi `firestore.rules` → **Publish**.
2. Selesai. Perapian data lama (pencarian no. polisi/HP/nama & data portal mekanik) berjalan **otomatis** saat Management/Admin login pertama kali setelah update. Tidak ada index database yang perlu dibuat.

### Hemat kuota Firebase
Data dibaca **per periode** (default *Hari ini*; tombol 7 hari / Bulan ini / Bulan lalu / tanggal custom). Antrean aktif dibaca berdasarkan status, angka badge dihitung tanpa membaca isi data, daftar pelanggan menampilkan 50 terbaru + pencarian. Untuk mencari motor lama: ketik no. polisi di menu **Servis** lalu tekan **Cari no. polisi di semua tanggal**.

### Jejak aktivitas
Menu **Aktivitas** (Admin & Management): siapa melakukan apa dan kapan — buat/hapus/batal WO, ubah harga, diskon, item, pembayaran & pembatalannya, stok, data master, pengeluaran, komisi, staf, login, unduh laporan/cadangan. Catatan **tidak bisa diubah atau dihapus siapa pun** (dijaga Firestore Rules). Centang *Hanya aksi sensitif* untuk menyaring.

### Notifikasi booking masuk
**A. Langsung aktif (tanpa pengaturan):** saat aplikasi terbuka atau berjalan di latar belakang, booking baru membunyikan alarm + notifikasi sistem + angka di ikon aplikasi. Aktifkan per perangkat: banner di Dashboard atau **Pengaturan/Akun Saya › Notifikasi Booking › Aktifkan**.

**B. Saat aplikasi ditutup (push) — opsional, butuh paket Blaze:**
1. Firebase Console › ⚙ Project settings › **Cloud Messaging** › *Web Push certificates* › **Generate key pair** → salin kuncinya ke `VAPID_KEY` di `firebase-config.js`.
2. Ubah paket ke **Blaze** (wajib untuk Cloud Functions; kuota gratisnya besar, biaya untuk skala bengkel biasanya sangat kecil — pasang *budget alert* di Google Cloud Billing).
3. Deploy fungsi dari **Google Cloud Shell** (bisa dari browser HP: https://shell.cloud.google.com):
   ```bash
   # upload zip ini ke Cloud Shell (menu ⋮ › Upload), lalu:
   unzip autosepakat-workshop-v2.4.zip && cd autosepakat-v2.4
   npm i -g firebase-tools
   firebase login --no-localhost
   cd functions && npm install && cd ..
   firebase deploy --only functions,firestore:rules,firestore:indexes --project autosepakat-5d3e7
   ```
   Jika database Firestore Anda **bukan** di `asia-southeast2`, ubah `REGION` di `functions/index.js`.
4. Upload ulang `firebase-config.js` ke GitHub, lalu di tiap HP staf tekan **Aktifkan** sekali lagi.
iPhone/iPad: notifikasi hanya berfungsi bila aplikasi di-*install* ke Layar Utama (iOS 16.4+).

### Keamanan
**Booking:** satu no. HP hanya bisa booking sekali per tanggal; ada jebakan bot tersembunyi.

**App Check (anti-spam/bot, disarankan):**
1. Buat kunci di https://www.google.com/recaptcha/admin → tipe **reCAPTCHA v3** → domain `autosepakat.web.id` (+ `www.autosepakat.web.id`).
2. Firebase Console › **App Check** › pilih aplikasi web › **reCAPTCHA v3** → tempel **secret key** → Save.
3. Tempel **site key** ke `RECAPTCHA_SITE_KEY` di `firebase-config.js` → upload ke GitHub.
4. Pantau tab *APIs* di App Check ±1–2 hari. Jika permintaan sah sudah ~100% terverifikasi, klik **Enforce** untuk **Cloud Firestore**.

**Batasi API key ke domain Anda:**
Google Cloud Console (project `autosepakat-5d3e7`) › **APIs & Services › Credentials** › *Browser key (auto created by Firebase)* › **Application restrictions: Websites** → tambahkan:
```
https://autosepakat.web.id/*
https://www.autosepakat.web.id/*
https://autosepakat-5d3e7.firebaseapp.com/*
```
(Tambahkan juga alamat `...github.io/*` bila masih dipakai.) Simpan, lalu tes login & booking.

## Panduan penggunaan (v2.4.1)
Menu **Panduan** di aplikasi berisi cara pakai setiap menu, disesuaikan dengan peran yang login (Management/Admin, Kasir, Mekanik). Tombol **?** di pojok kanan atas setiap halaman langsung membuka panduan halaman tersebut. Tombol **Cetak / PDF** di halaman Panduan untuk membagikan panduan ke staf.

**Pengeluaran:** kategori *Pembelian Sparepart* dan *Komisi Mekanik* tidak bisa dipilih saat input manual — keduanya tercatat otomatis lewat **Sparepart › +Stok** dan **Komisi Mekanik › Bayar**, sehingga tidak ada pencatatan ganda.

## Pembaruan v2.5 — Jual Sparepart & Diskon

**Langkah setelah upload:** tempel ulang isi `firestore.rules` di Firebase › Firestore › Rules › **Publish** (wajib — aturan baru mengunci diskon agar kasir tidak bisa memasangnya sendiri, dan menambah koleksi `discountRequests`).

- **Jual Sparepart** — penjualan tanpa servis: pilih barang → bayar → stok terpotong, kuitansi WA/PDF, masuk laporan (tanpa mekanik & komisi).
- **Diskon per item & per nota** — tercetak di nota & kuitansi, terpisah di Laporan dan Excel (diskon jasa, sparepart, nota).
- **Kasir mengajukan diskon → Management menyetujui** dari menu **Persetujuan Diskon** (berbunyi + notifikasi). Setelah disetujui, layar kasir otomatis berubah. Admin/Management bisa langsung memberi diskon.
- **Komisi mekanik** dihitung dari nilai jasa setelah diskon item.
- Notifikasi push permintaan diskon saat aplikasi ditutup ikut aktif bila fitur push (Blaze + Cloud Functions) sudah dipasang — deploy ulang functions.

## Pembaruan v2.6 — Penggajian
Langkah setelah upload: tempel ulang `firestore.rules` › **Publish** (menambah koleksi rahasia `payroll` & akses Gaji Saya). Login sekali sebagai Management — gaji pokok mekanik lama otomatis dipindahkan ke penyimpanan rahasia.
- **Penggajian** (Management/Admin): atur gaji pokok tiap karyawan, bayar gaji bulanan dengan bonus/potongan, slip PDF/WA.
- **Gaji Saya** (Kasir/Admin): lihat gaji pokok, riwayat & slip.
- Mekanik: gaji pokok & pembayaran gaji tampil di portal mekanik; komisi tetap lewat menu Komisi Mekanik.
- v2.6.1: hari gajian (Pengaturan) — gaji pokok + komisi mekanik dibayar sekaligus dengan satu slip; pengingat gajian di Dashboard.

## Pembaruan v2.7 — Kas Harian & Koreksi
Wajib: tempel ulang `firestore.rules` › **Publish** (koleksi baru `cashSessions` & `corrections`, kasir tidak bisa mengubah transaksi lunas).
- **Kas Harian**: kasir buka kas (modal awal) → tutup kas (hitung pecahan) → setor. Management verifikasi di **Persetujuan**.
- **Koreksi salah input**: kasir ajukan dari transaksi lunas / pengeluaran / riwayat kas; Management setujui → diterapkan otomatis.
- Pengaturan: jam pengingat tutup kas.
- v2.7.1: no. mesin wajib & anti-duplikasi kendaraan (tidak perlu ubah aturan database).
- v2.8.0: menu Pengingat Servis (WhatsApp). Login sekali sebagai Management agar data servis terakhir kendaraan lama terisi otomatis. Tidak perlu ubah aturan database.
