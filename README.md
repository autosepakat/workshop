# AutoSepakat Workshop

Aplikasi web manajemen **bengkel sepeda motor**: work order servis, antrean, sparepart & stok, kasir + cetak nota, booking online pelanggan, notifikasi WhatsApp, dan laporan pendapatan.

Dibangun dengan HTML + CSS + JavaScript murni (tanpa build), **Firebase Authentication**, **Cloud Firestore**, dan **Firebase Hosting**, dengan deploy otomatis dari **GitHub Actions**.

> Copyright © SRISP 2026. All rights reserved.

---

## Fitur

| Modul | Isi |
|---|---|
| **Dashboard** | Pendapatan hari ini, motor masuk, antrean aktif, stok menipis, booking baru |
| **Servis (Work Order)** | Input cepat berdasarkan no. polisi (data motor & pemilik terisi otomatis), alur status *Antri → Dikerjakan → Selesai → Lunas*, pilih mekanik, tambah jasa & sparepart, diskon |
| **Stok otomatis** | Stok sparepart dipotong saat servis ditandai *Selesai*, dikembalikan bila WO dibuka kembali / dibatalkan |
| **Kasir** | Tunai / Transfer / QRIS / Debit, tombol uang cepat, hitung kembalian, cetak nota (A5), estimasi & tagihan |
| **WhatsApp** | Kabari pelanggan motor sudah selesai beserta rincian biaya, ucapan terima kasih, konfirmasi booking |
| **Booking online** | Halaman publik `booking.html` untuk pelanggan; staf bisa konfirmasi, tolak, atau langsung jadikan work order |
| **Pelanggan & kendaraan** | Banyak motor per pelanggan, riwayat servis, total belanja |
| **Sparepart** | Kode, kategori, harga modal & jual, stok minimum, lokasi rak, tambah stok (tercatat di `stockLogs`) |
| **Daftar jasa & mekanik** | Katalog harga jasa, data mekanik aktif/nonaktif |
| **Laporan** | Per periode: pendapatan, jasa vs sparepart, laba kotor, pendapatan harian, kinerja mekanik, metode bayar, sparepart & jasa terlaris, export CSV |
| **Pengaturan** | Profil bengkel (tampil di nota & booking), manajemen staf (admin/staf), cadangan data JSON |
| **Responsif** | Nyaman dipakai di HP, tablet, dan komputer; bisa di-*install* ke layar utama (PWA manifest) |

### Mode demo
Selama `public/js/firebase-config.js` belum diisi, aplikasi berjalan dalam **mode demo**: data contoh disimpan di browser (localStorage) dan login cukup klik **Masuk**. Cocok untuk mencoba sebelum menyambungkan Firebase.

---

## Struktur folder

```
autosepakat-workshop/
├── .github/workflows/firebase-hosting.yml   # deploy otomatis
├── public/                                  # semua file yang di-hosting
│   ├── index.html                           # aplikasi staf (login + dashboard)
│   ├── booking.html                         # halaman booking pelanggan
│   ├── manifest.webmanifest
│   ├── css/style.css
│   ├── img/logo.png, img/icon.png
│   └── js/
│       ├── firebase-config.js               # ← ISI DENGAN CONFIG FIREBASE ANDA
│       ├── db.js                            # lapisan data (Firebase / demo)
│       ├── app.js                           # aplikasi staf
│       ├── booking.js                       # halaman booking
│       └── util.js
├── firebase.json
├── .firebaserc                              # ← ganti project id
├── firestore.rules                          # aturan keamanan database
└── firestore.indexes.json
```

---

## Langkah pemasangan

### 1. Buat project Firebase
1. Buka <https://console.firebase.google.com> → **Add project** (mis. `autosepakat-workshop`).
2. **Build › Authentication › Get started** → aktifkan **Email/Password**.
3. **Build › Firestore Database › Create database** → pilih lokasi `asia-southeast2 (Jakarta)` → mode **production**.
4. **Project settings › General › Your apps** → klik ikon **Web `</>`** → daftarkan app → salin objek `firebaseConfig`.

### 2. Isi konfigurasi
- Tempel config tadi ke `public/js/firebase-config.js`.
- Ganti `GANTI_PROJECT_ID` di `.firebaserc` dengan ID project Anda.

> Config Web Firebase **bukan rahasia** dan aman di-commit ke GitHub. Keamanan data dijaga oleh `firestore.rules`.

### 3. Pasang aturan keamanan Firestore
Pilih salah satu:
- **Lewat Console:** Firestore › **Rules** → tempel isi `firestore.rules` → **Publish**.
- **Lewat CLI:**
  ```bash
  npm install -g firebase-tools
  firebase login
  firebase deploy --only firestore:rules
  ```

### 4. Buat akun admin pertama
1. **Authentication › Users › Add user** → isi email & kata sandi admin.
2. Salin **User UID** akun tersebut.
3. **Firestore › Start collection** → Collection ID: `staff` → Document ID: *(tempel UID)* → tambahkan field:
   - `nama` (string): `Admin`
   - `email` (string): email admin
   - `role` (string): `admin`
4. Buka aplikasi dan login. Isi **Pengaturan › Profil Bengkel**, lalu tambahkan data jasa, sparepart, dan mekanik.

**Menambah staf berikutnya:** buat user di Authentication → staf login sekali (aplikasi akan menampilkan UID-nya) → admin menambahkan UID di **Pengaturan › Staf & Hak Akses** dengan peran `staf` atau `admin`.

> Akun yang bisa login tetapi tidak ada di koleksi `staff` **tidak bisa** membaca data apa pun.

### 5. Upload ke GitHub
```bash
cd autosepakat-workshop
git init
git add .
git commit -m "AutoSepakat Workshop v1.0"
git branch -M main
git remote add origin https://github.com/USERNAME/autosepakat-workshop.git
git push -u origin main
```

### 6. Deploy otomatis (GitHub Actions → Firebase Hosting)
**Cara termudah:** jalankan `firebase init hosting:github` di folder project — CLI akan membuat service account dan memasang secret di repo Anda secara otomatis (jawab *No* saat ditanya menimpa file workflow).

**Cara manual:**
1. Google Cloud Console › **IAM & Admin › Service Accounts** (project yang sama) → buat service account dengan peran **Firebase Hosting Admin** → **Keys › Add key › JSON** → unduh.
2. Di GitHub repo: **Settings › Secrets and variables › Actions › New repository secret**:
   - `FIREBASE_SERVICE_ACCOUNT` = isi lengkap file JSON tadi
   - `FIREBASE_PROJECT_ID` = ID project Firebase
3. Push ke `main` → tab **Actions** akan men-deploy. Aplikasi tersedia di `https://PROJECT_ID.web.app`.

Setiap Pull Request juga otomatis mendapat URL *preview* (berlaku 7 hari).

> Jangan pernah commit file JSON service account ke repository (sudah tercantum di `.gitignore`).

**Deploy manual tanpa GitHub Actions:** `firebase deploy`

### 7. Domain sendiri (opsional)
Hosting › **Add custom domain**, lalu tambahkan domain tersebut di Authentication › Settings › **Authorized domains**.

---

## Menjalankan di komputer sendiri
Modul JavaScript harus dibuka lewat server (bukan `file://`):
```bash
cd public
python3 -m http.server 8000
# buka http://localhost:8000
```
atau `firebase emulators:start --only hosting`.

---

## Struktur data Firestore

| Koleksi | Keterangan |
|---|---|
| `staff/{uid}` | `nama, email, role (admin/staf)` |
| `settings/bengkel` | `nama, alamat, hp, jamBuka, catatanNota` |
| `customers` | `nama, hp, alamat` |
| `vehicles` | `customerId, nopol, merk, tipe, tahun, warna, kmTerakhir` |
| `mechanics` | `nama, hp, spesialis, aktif` |
| `services` | katalog jasa: `nama, kategori, harga, estimasiMenit` |
| `parts` | `kode, nama, kategori, satuan, hargaBeli, hargaJual, stok, stokMin, lokasi` |
| `orders` | work order: `no, status, customer*, vehicle*, nopol, km, keluhan, mechanic*, items[], diskon, total, metodeBayar, dibayar, kembali, paidAt, stokDipotong` |
| `bookings` | `nama, hp, nopol, kendaraan, tanggal, jam, keluhan, status` |
| `stockLogs` | riwayat barang masuk |

Semua tanggal disimpan sebagai string ISO‑8601.

---

## Catatan
- Aplikasi membaca seluruh dokumen per koleksi — sangat cukup untuk bengkel skala kecil–menengah (ribuan transaksi) dan masih dalam kuota gratis Firebase (paket Spark) untuk pemakaian normal.
- Lakukan **cadangan berkala** lewat Pengaturan › Data & Cadangan.
- Format nota diatur di bagian `/* Cetak nota */` pada `css/style.css` (default A5).

---

Copyright © SRISP 2026. All rights reserved.
