import { ease } from '../../engines/animation/src/motion.js';

export default {
  id: 'mengintip',
  durasi: null,
  pose: (u, { badan: b }) => {
    // melongok, lalu sesekali menarik diri
    const k = ease(0.75 + 0.6 * Math.sin(u * 1.2 + 0.6));
    return {
      tanganL: [(20 + 14 * k) * b.lebar, -104 * b.tinggi],
      tanganR: [(74 + 14 * k) * b.lebar, -124 * b.tinggi],
      pinggulX: -14 + 12 * k,
      miring: 4 + 9 * k,
      kepala: 5 * k,
      tekan: 0.05,
      toleh: 0.7,
      lihatX: 0.9,
    };
  },
};
