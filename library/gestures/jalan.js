import { clamp, ease, lerp } from '../../engines/animation/src/motion.js';

const KAKU = 18; // derajat ujung kaki naik saat tumit mendarat

// Satu telapak pada fase 0..1; satu putaran = dua langkah s. Selama bagian `tumpu`, telapak mundur secepat badan maju,
// jadi tidak bergeser di lantai: tumit mendarat, telapak rata, lalu tumit terangkat.
function telapak(fase, s, tumpu, angkat) {
  const f = fase - Math.floor(fase);
  if (f < tumpu) {
    const v = f / tumpu;
    return [s * (tumpu - 2 * f), 0, 22.6 * ease((v - 0.7) / 0.3) - KAKU * (1 - ease(v / 0.2))];
  }
  // kaki ayun lepas dan mendarat dengan laju yang sama dengan lantai
  const v = (f - tumpu) / (1 - tumpu), jauh = 2 * s * tumpu, laju = -2 * s * (1 - tumpu);
  const x = -jauh / 2 + jauh * ease(v) + laju * (v * (1 - v) ** 2 - v * v * (1 - v));
  return [x, -angkat * Math.sin(Math.PI * v) ** 1.2, lerp(32 * Math.sin(Math.PI * clamp(0.25 + v)), -KAKU, ease((v - 0.45) / 0.5))];
}

// Gerak kaki bersama untuk jalan dan lari. fase = tumpu: kaki kiri baru lepas, mirip sikap berdiri; perpindahan berangkat dan tiba di sini.
// samping: 1 = menyamping penuh, 0 = lurus ke kamera.
export function langkahKaki(fase, { badan: b, langkah, samping, tumpu, angkat }) {
  const kaki = (sisi, f) => {
    const [x, y, putar] = telapak(f, langkah * samping, tumpu, angkat * b.tinggi);
    return [x + sisi * lerp(24 * b.lebar, 10, samping), y, lerp(sisi, 1, samping), putar * samping * Math.min(1, langkah / 90)];
  };
  return {
    kakiL: kaki(-1, fase), kakiR: kaki(1, fase + 0.5),
    // -1 saat kaki kiri di tengah tumpuannya, 1 saat kaki kanan; dari samping goyangnya ke arah kamera, jadi hampir tak terlihat
    berat: -Math.cos(2 * Math.PI * (fase - tumpu / 2)) * lerp(1, 0.15, samping),
  };
}

// Tangan berayun seperti bandul dari bahu; a = radian ke arah hadap, tekuk = 0 lurus sampai 1 terlipat.
export const ayunTangan = (b, sisi, a, tekuk) => {
  const r = b.lengan * (1.5 - 0.35 * tekuk);
  return [sisi * b.bahuX + r * Math.sin(a), b.bahuY + r * Math.cos(a)];
};

// Lama berjalan sejauh jarak: dipercepat sampai `maks` supaya tiba sebelum sisa waktu shot habis.
export const lamaJalan = (jarak, sisa, { laju, maks }) => Math.max(Math.min(jarak / laju + 0.25, sisa), jarak / maks + 0.25, 0.5);

export default {
  id: 'jalan',
  durasi: null,
  // laju dan laju paling tinggi (satuan dunia/detik), langkah terpendek (satuan rangka), tempo = detik per langkah
  pindah: { laju: 2.2, maks: 5, langkah: 96, tempo: 0.3 },
  // tempuh dan langkah: jarak yang sudah dijalani dan panjang langkah (satuan rangka)
  pose: (u, { badan: b, tempuh = 0, langkah = 96, samping = 0 }) => {
    const fase = 0.6 + tempuh / (2 * langkah), kaki = langkahKaki(fase, { badan: b, langkah, samping, tumpu: 0.6, angkat: 36 });
    // tangan berlawanan dengan kaki di sisi yang sama, sedikit terlambat
    const ayun = Math.cos(2 * Math.PI * (fase - 0.05));
    const tangan = (sisi, a) => {
      const [x, y] = ayunTangan(b, sisi, 0.08 + 0.5 * a, 0.3 + 0.35 * Math.max(0, a));
      return [lerp(sisi * (92 - 6 * a) * b.lebar, x, samping), lerp((-34 - 16 * a) * b.tinggi, y, samping)];
    };
    return {
      ...kaki,
      tanganL: tangan(-1, -ayun),
      tanganR: tangan(1, ayun),
      // terendah tepat sesudah tumit mendarat, tertinggi saat kaki ayun melewati kaki tumpu
      tekan: 0.022 + 0.026 * Math.cos(4 * Math.PI * (fase - 0.06)),
      pinggulX: 5 * b.lebar * kaki.berat * (1 - samping),
      miring: 5 * samping,
      kepala: -3 * samping + 1.5 * Math.cos(4 * Math.PI * (fase - 0.14)),
      toleh: lerp(0.15, 0.85, samping),
      lihatX: 0.7 * samping,
    };
  },
};
