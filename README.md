# AutoSepakat Workshop v2.3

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
kwitansi.html  kwitansi.js   ← halaman kwitansi online (verifikasi via QR)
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
   (Wajib diulang setiap ada versi baru `firestore.rules` — v2.3 mengubah aturan untuk hak akses per peran & menambah koleksi `partCosts`.)

## 3. Login

| Siapa | Cara masuk |
|---|---|
| **Management** (pemilik) | Tombol **MANAGEMENT** di pojok kanan atas → cukup ketik **kata sandi** akun `autosepakat191126@gmail.com` |
| **Admin / Kasir** | Form **Masuk** di halaman depan, akun dibuat di Pengaturan › Staf & Hak Akses |
| **Mekanik** | Form **Masuk** di halaman depan, akun dibuat di menu **Mekanik › Login** |

### Hak akses per peran

| Fitur | Management | Admin | Kasir | Mekanik |
|---|:-:|:-:|:-:|:-:|
| Servis, pembayaran, kwitansi, booking | ✓ | ✓ | ✓ | – |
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
- **Kwitansi digital PDF** — terbit otomatis saat pembayaran lunas: nomor kwitansi, *terbilang*, cap LUNAS, **QR code** verifikasi & **barcode** Code128. Bisa:
  - **Kirim ke WhatsApp** pelanggan langsung ke nomornya (berisi link kwitansi online + tombol unduh PDF)
  - **Bagikan file PDF** (Android/iPhone: pilih WhatsApp → kontak)
  - **Unduh PDF** / cetak
  - Pelanggan memindai QR → membuka `kwitansi.html` yang menampilkan kwitansi asli dari database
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

`staff`, `settings/bengkel`, `partCosts` (harga modal), `expenses` (pengeluaran), `receipts` (kwitansi, dibuka publik hanya lewat ID acak), `customers`, `vehicles`, `mechanics`, `services`, `parts`, `orders`, `bookings`, `stockLogs`.

## Opsional: Firebase Hosting
`firebase.json` sudah disiapkan (folder publik = root). Dari komputer: `npm i -g firebase-tools && firebase login && firebase deploy`.

---

Copyright © SRISP 2026. All rights reserved.


## Riwayat versi
Klik nomor versi di samping copyright (bawah layar) untuk melihat riwayat perubahan.
