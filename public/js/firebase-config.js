// =============================================================
//  KONFIGURASI FIREBASE
//  Ambil dari: Firebase Console > Project settings > General >
//  Your apps > (Web app) > SDK setup and configuration > Config
//
//  Selama apiKey masih "GANTI_...", aplikasi berjalan dalam
//  MODE DEMO (data disimpan di browser / localStorage).
//
//  Catatan: nilai config Web Firebase BUKAN rahasia dan aman
//  disimpan di repository GitHub. Keamanan data dijaga oleh
//  file firestore.rules.
// =============================================================
export const firebaseConfig = {
  apiKey: "AIzaSyCStR10QCPUQNsXI7yGHHx42EtGHPPG6T0",
  authDomain: "autosepakat-5d3e7.firebaseapp.com",
  projectId: "autosepakat-5d3e7",
  storageBucket: "autosepakat-5d3e7.firebasestorage.app",
  messagingSenderId: "274998603305",
  appId: "1:274998603305:web:71cbfac357461643397638"
};
