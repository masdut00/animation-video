import { tr } from '../../engines/animation/src/motion.js';

// Bangkit dari duduk, motor, atau lantai. Kalau sudah berdiri: menegakkan badan.
export default {
  id: 'berdiri',
  durasi: 1,
  // membungkuk ke depan dulu, baru naik
  ancang: { tekan: -0.08, miring: -9 },
  pose: (u, { badan: b }) => ({
    tanganL: [-90 * b.lebar, -22 * b.tinggi],
    tanganR: [90 * b.lebar, -22 * b.tinggi],
    tekan: tr(u, [[0, -0.05], [0.28, 0]], 15, 0.55),
    miring: tr(u, [[0, 3], [0.2, 0]], 12, 0.6),
  }),
};
