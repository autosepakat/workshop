# AutoSepakat Workshop v2.0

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
app.js  db.js  util.js  pwa.js  booking.js
firebase-config.js    ← sudah berisi config project autosepakat-5d3e7
sw.js  manifest.json  ← PWA (bisa di-install ke HP)
logo.png  logo-dark.png  icon-192.png  icon-512.png  icon-maskable-512.png  apple-touch-icon.png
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

## 2. Pengaturan Firebase (sekali saja)

1. **Authentication › Sign-in method** → pastikan **Email/Password** aktif.
2. **Authentication › Settings › Authorized domains** → **Add domain** → tambahkan `USERNAME.github.io`.
3. **Firestore Database** → buat database (lokasi `asia-southeast2` Jakarta) bila belum ada.
4. **Firestore › Rules** → hapus isinya, tempel seluruh isi file **`firestore.rules`** → **Publish**.

## 3. Login

| Siapa | Cara masuk |
|---|---|
| **Super Admin** (pemilik) | Tombol **ADMIN** di pojok kanan atas → cukup ketik **kata sandi** akun `autosepakat191126@gmail.com` |
| **Staf / kasir / admin** | Form **Masuk** di halaman depan dengan email & kata sandi yang dibuat Super Admin |

Super Admin otomatis punya akses penuh — tidak perlu membuat dokumen apa pun di Firestore.

**Menambah staf:** Pengaturan › Staf & Hak Akses › **Buat akun staf** (isi nama, email, kata sandi awal, peran).
Peran **Admin** = akses penuh (kecuali mengubah Super Admin), **Staf** = operasional harian.

Ganti email Super Admin: ubah `SUPERADMIN_EMAIL` di `firebase-config.js` **dan** email di fungsi `isSuper()` pada `firestore.rules`.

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
- **WhatsApp** — kabari motor selesai + rincian biaya, ucapan terima kasih, konfirmasi booking
- **Booking online** — `booking.html` untuk pelanggan → staf konfirmasi / jadikan work order
- **Pelanggan & kendaraan**, **Sparepart** (tambah stok tercatat), **Daftar jasa**, **Mekanik**
- **Laporan** — pendapatan, jasa vs part, laba kotor, harian, kinerja mekanik, metode bayar, terlaris, export CSV
- **Pengaturan** — profil bengkel, staf & hak akses, ganti kata sandi, cadangan data JSON

## Struktur data Firestore

`staff`, `settings/bengkel`, `customers`, `vehicles`, `mechanics`, `services`, `parts`, `orders`, `bookings`, `stockLogs`.

## Opsional: Firebase Hosting
`firebase.json` sudah disiapkan (folder publik = root). Dari komputer: `npm i -g firebase-tools && firebase login && firebase deploy`.

---

Copyright © SRISP 2026. All rights reserved.
