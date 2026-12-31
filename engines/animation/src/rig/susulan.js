import { clamp, spr } from '../motion.js';

const F = 1 / 30;
const PANJANG = 32; // frame; kain pasti diam 1.1 detik setelah badan diam
const bobot = new Map();

// Bobot tiap frame yang lalu = kenaikan tanggapan pegas pada frame itu, berjumlah 1.
function bobotPegas(w, z) {
  const kunci = `${w} ${z}`;
  if (!bobot.has(kunci)) {
    const penuh = spr((PANJANG - 0.5) * F, w, z);
    bobot.set(kunci, Array.from({ length: PANJANG }, (_, k) => (spr((k + 0.5) * F, w, z) - spr((k - 0.5) * F, w, z)) / penuh));
  }
  return bobot.get(kunci);
}

// Letak bagian yang ditarik pegas oleh fnPose(t) -> angka[], tanpa keadaan simulasi. tunda dalam frame.
export function susulan(fnPose, t, { tunda = 0, w, z }) {
  const hasil = fnPose(t).map(() => 0);
  bobotPegas(w, z).forEach((b, k) => fnPose(t - (k + tunda) * F).forEach((v, i) => { hasil[i] += b * v; }));
  return hasil;
}

// Lenturan kain dan rambut: titik di y0 menempel, titik di y1 mengayun penuh. sudut positif = ujung ke kanan layar,
// kembang 1 = ujung terangkat dan melebar (badan sedang turun).
export const lambai = (y0, y1, sudut, kembang = 0) => (x, y) => {
  const k = clamp((y - y0) / (y1 - y0)) ** 1.5, r = Math.sin((sudut * Math.PI) / 180), l = Math.abs(y1 - y0);
  return [x * (1 + 0.1 * kembang * k) + l * r * k, y - Math.sign(y1 - y0) * 0.4 * x * r * k - 0.16 * l * kembang * k];
};

// Menerapkan lenturan ke path SVG berkoordinat mutlak "x y" (M, L, C, Q, S). Garis tepi dan klip memakai path yang sama.
export const lentur = (d, geser) => d.replace(/(-?[\d.]+(?:e-?\d+)?) (-?[\d.]+(?:e-?\d+)?)/g, (_, x, y) => geser(+x, +y).join(' '));
