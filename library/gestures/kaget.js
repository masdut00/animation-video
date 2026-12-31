import { ease, hentak, tr } from '../../engines/animation/src/motion.js';

const NAIK = 0.13, TURUN = 0.26; // melesat naik, lebih lambat turun

export default {
  id: 'kaget',
  durasi: 1,
  // terkejut itu cepat: hanya dua frame ancang-ancang, dan tangan melesat lebih dulu
  refleks: true,
  siap: 2 / 30,
  ancang: { tekan: -0.06, kepala: 5 },
  pose: (u, { t, badan: b }) => {
    const v = 1 - ((u - NAIK) / (u < NAIK ? NAIK : TURUN)) ** 2;
    const gemetar = 3 * Math.sin(t * 34) * ease(u / 0.3);
    return {
      tanganL: [-1.04 * b.kepalaRX + gemetar, b.kepalaY + 0.28 * b.kepalaRY],
      tanganR: [1.06 * b.kepalaRX + gemetar, b.kepalaY + 0.26 * b.kepalaRY],
      udara: 60 * Math.max(0, v),
      // memanjang saat naik, memendek saat mendarat
      tekan: tr(u, [[0, -0.06], [0.22, 0]], 17, 0.8) + 0.08 * hentak(u - NAIK - TURUN + 0.03),
      miring: -5,
      kepala: 6,
      toleh: 0.12,
      mata: 1.28,
      alis: 17,
      pupil: 0.4,
    };
  },
};
