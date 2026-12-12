// Cloud Function: kirim notifikasi push ke HP/komputer staf saat booking online masuk.
// AutoSepakat Workshop · Copyright © SRISP 2026
// Region harus sama dengan lokasi database Firestore Anda (default di README: asia-southeast2 / Jakarta).
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();
const REGION = process.env.FIRESTORE_REGION || 'asia-southeast2';

exports.notifyBooking = onDocumentCreated({ document: 'bookings/{id}', region: REGION }, async (event) => {
  const b = event.data?.data();
  if (!b) return;
  const db = getFirestore();
  const snap = await db.collection('pushTokens').get();
  const tokens = snap.docs.map((d) => d.id);
  if (!tokens.length) return;

  const title = `Booking baru: ${b.nama || '-'}`;
  const body = `${b.nopol || ''} · ${b.tanggal || ''} ${b.jam || ''} — ${b.keluhan || ''}`.slice(0, 180);
  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data: { title, body, tag: `booking-${event.params.id}`, url: './index.html#booking' },
    webpush: { headers: { Urgency: 'high', TTL: '86400' } },
  });

  // Bersihkan token perangkat yang sudah tidak aktif
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error?.code || '';
    if (!r.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) dead.push(tokens[i]);
  });
  await Promise.all(dead.map((t) => db.collection('pushTokens').doc(t).delete()));
});

// Permintaan diskon dari kasir → push ke HP Management/Admin
exports.notifyDiscount = onDocumentCreated({ document: 'discountRequests/{id}', region: REGION }, async (event) => {
  const r = event.data?.data();
  if (!r) return;
  const db = getFirestore();
  const snap = await db.collection('pushTokens').where('role', 'in', ['admin', 'superadmin']).get();
  const tokens = snap.docs.map((d) => d.id);
  if (!tokens.length) return;
  const rp = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data: {
      title: `Permintaan diskon dari ${r.requestedNama || 'kasir'}`,
      body: `${r.itemNama || ''}: - ${rp(r.nilai)} (${r.persen || 0}%) · ${r.label || r.orderNo || ''} — ${r.alasan || ''}`.slice(0, 180),
      tag: `diskon-${event.params.id}`, url: './index.html#persetujuan',
    },
    webpush: { headers: { Urgency: 'high', TTL: '3600' } },
  });
  const dead = [];
  res.responses.forEach((x, i) => { if (!x.success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(x.error?.code || '')) dead.push(tokens[i]); });
  await Promise.all(dead.map((t) => db.collection('pushTokens').doc(t).delete()));
});
