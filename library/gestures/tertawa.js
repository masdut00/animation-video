import { ease } from '../../engines/animation/src/motion.js';

export default {
  id: 'tertawa',
  durasi: 1.5,
  pose: (u, { t, badan: b }) => {
    const guncang = Math.sin(t * 21) * ease(u / 0.2);
    return {
      tanganL: [-28 * b.lebar, (-66 + 5 * guncang) * b.tinggi],
      tanganR: [28 * b.lebar, (-58 + 5 * guncang) * b.tinggi],
      tekan: 0.05 + 0.028 * guncang,
      miring: -5,
      kepala: -8 + 2.5 * guncang,
      toleh: 0.2,
      mata: 0,
      alis: 12,
      alisMiring: -4,
      senyum: 1,
      mulut: 0.55 + 0.12 * guncang,
      keringat: 0,
    };
  },
};
