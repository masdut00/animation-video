import { ease, lerp } from '../../engines/animation/src/motion.js';

// Butuh lawan: tokoh lain terdekat di adegan yang sama, paling jauh JANGKAUAN, berdiri, dan tidak di balik benda.
// Mesin melangkahkan tokoh ini ke depan lawannya (lihat tempatPeluk di pose.js), jadi latar tidak perlu titik khusus.
// Beri kedua tokoh gerakan ini pada saat yang sama supaya saling memeluk. Tanpa lawan, ia memeluk udara di depannya.
export const JANGKAUAN = 4.5; // satuan dunia; dipakai juga oleh pemeriksa storyboard

export default {
  id: 'memeluk',
  durasi: null,
  // tiba = detik sejak langkah menuju lawan selesai: tangan terbuka selama mendekat, menutup saat sampai
  pose: (u, { t, tiba = 9, badan: b }) => {
    const tutup = ease(Math.min(u - 0.3, tiba + 0.15) / 0.35), goyang = Math.sin(t * 2.2) * tutup;
    return {
      tanganL: [lerp(-b.bahuX + 1.75 * b.lengan, -b.bahuX + 1.7 * b.lengan, tutup), b.bahuY + lerp(0.5, 0.8, tutup) * b.lengan],
      tanganR: [b.bahuX + lerp(1.5, 1.88, tutup) * b.lengan, b.bahuY + lerp(0.9, 0.22, tutup) * b.lengan],
      pinggulX: 14 * tutup,
      miring: lerp(-2, 3, tutup) + 1.5 * goyang,
      // kepala condong ke luar, supaya wajah lawan tetap terlihat
      kepala: lerp(-3, -10, tutup) + 1.5 * goyang,
      angguk: 0.35 * tutup,
      toleh: 0.7,
      lihatX: 0.8,
      tekan: 0.03 * tutup,
    };
  },
};
