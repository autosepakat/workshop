// =============================================================
//  KONFIGURASI FIREBASE — AutoSepakat Workshop
//  Copyright © SRISP 2026
//  Nilai config Web Firebase bukan rahasia; keamanan data dijaga
//  oleh Firestore Rules (file firestore.rules).
// =============================================================
export const firebaseConfig = {
  apiKey: "AIzaSyCStR10QCPUQNsXI7yGHHx42EtGHPPG6T0",
  authDomain: "autosepakat-5d3e7.firebaseapp.com",
  projectId: "autosepakat-5d3e7",
  storageBucket: "autosepakat-5d3e7.firebasestorage.app",
  messagingSenderId: "274998603305",
  appId: "1:274998603305:web:71cbfac357461643397638"
};

// Email Super Admin (login lewat tombol "Admin" di pojok kanan atas,
// cukup dengan kata sandi). Harus sama dengan yang ada di firestore.rules.
export const SUPERADMIN_EMAIL = "autosepakat191126@gmail.com";

// ---- Opsional (lihat README) ----
// Kunci situs reCAPTCHA v3 untuk Firebase App Check (anti-spam). Kosongkan untuk menonaktifkan.
export const RECAPTCHA_SITE_KEY = "";
// Web Push certificate (VAPID key) dari Firebase Console › Project settings › Cloud Messaging.
// Diperlukan untuk notifikasi booking saat aplikasi tertutup. Kosongkan untuk menonaktifkan.
export const VAPID_KEY = "";
