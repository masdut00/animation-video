import { ease } from './motion.js';

const DIALOG = 0.22, TENANG = 0.55;
export const TRANSISI = 0.3;

// Volume musik `m` (isi timeline.musik) pada detik t.
export function volumeMusik({ baris }, m, t) {
  let bicara = 0, mulai = -Infinity, selesai = -Infinity;
  const hitung = () => { bicara = Math.max(bicara, Math.min(ease((t - mulai + TRANSISI) / TRANSISI), ease((selesai + TRANSISI - t) / TRANSISI))); };
  for (const b of baris) {
    // jeda yang lebih pendek dari dua transisi dianggap masih dialog, supaya musik tidak naik turun di antara kalimat
    if (b.dari - selesai > 2 * TRANSISI) { hitung(); mulai = b.dari; }
    selesai = Math.max(selesai, b.sampai);
  }
  hitung();
  return (TENANG + (DIALOG - TENANG) * bicara) * ease((t - m.dari) / TRANSISI) * ease((m.sampai - t) / TRANSISI);
}
