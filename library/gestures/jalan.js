import { ease, lerp } from '../../engines/animation/src/motion.js';

// s = panjang langkah: telapak yang menapak mundur secepat badan maju, jadi tidak bergeser di lantai.
const kaki = (fase, b, s) => {
  const f = fase - Math.floor(fase);
  const x = f < 0.5 ? s / 2 - 2 * s * f : -s / 2 + s * ease(2 * f - 1);
  const y = f < 0.5 ? 0 : -40 * b.tinggi * Math.sin(2 * Math.PI * (f - 0.5));
  return [x, y];
};

export default {
  id: 'jalan',
  durasi: null,
  // tempuh dan langkah: jarak yang sudah dijalani dan panjang langkah (satuan rangka)
  // samping: 1 = menyamping penuh, 0 = lurus ke kamera
  pose: (u, { badan: b, tempuh = 0, langkah = 96, samping = 0 }) => {
    const fase = tempuh / (2 * langkah), ayun = Math.sin(2 * Math.PI * fase);
    const telapak = (sisi, f) => {
      const [x, y] = kaki(f, b, langkah * samping);
      return [x + sisi * lerp(42 * b.lebar, 12, samping), y, lerp(sisi, 1, samping)];
    };
    return {
      tanganL: [(-84 - 64 * ayun * samping) * b.lebar, (-30 - 34 * Math.abs(ayun)) * b.tinggi],
      tanganR: [(84 - 64 * ayun * samping) * b.lebar, (-30 - 34 * Math.abs(ayun)) * b.tinggi],
      kakiL: telapak(-1, fase),
      kakiR: telapak(1, fase + 0.5),
      tekan: 0.02 + 0.02 * Math.cos(4 * Math.PI * fase),
      miring: 5 * samping,
      kepala: -2 + 2 * ayun,
      toleh: lerp(0.15, 0.85, samping),
      lihatX: 0.7 * samping,
    };
  },
};
