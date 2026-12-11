// PWA: service worker + tombol install — AutoSepakat Workshop · Copyright © SRISP 2026
let deferred = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone();
const btns = () => document.querySelectorAll('[data-install]');
const show = (v) => btns().forEach((b) => (b.hidden = !v));

export const canInstall = () => !standalone() && (!!deferred || isIOS());

export function setupPWA() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; show(true); });
  window.addEventListener('appinstalled', () => { deferred = null; show(false); });
  if (isIOS()) show(true);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-install]');
    if (!b) return;
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null;
      show(false);
    } else if (isIOS()) {
      alert('Untuk memasang di iPhone/iPad:\n1. Ketuk tombol Bagikan (kotak dengan panah ke atas)\n2. Pilih "Tambah ke Layar Utama"');
    } else {
      alert('Buka menu browser (⋮) lalu pilih "Instal aplikasi" / "Tambahkan ke layar utama".');
    }
  });
}
