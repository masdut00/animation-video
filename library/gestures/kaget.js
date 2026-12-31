import { ease, hentak, tr } from '../../engines/animation/src/motion.js';

const LOMPAT = 0.5;

export default {
  id: 'kaget',
  durasi: 1,
  ancang: { tekan: -0.07, kepala: 5 },
  pose: (u, { t, badan: b }) => {
    const v = u / LOMPAT;
    const gemetar = 3 * Math.sin(t * 34) * ease(u / 0.3);
    return {
      tanganL: [-1.04 * b.kepalaRX + gemetar, b.kepalaY + 0.28 * b.kepalaRY],
      tanganR: [1.06 * b.kepalaRX + gemetar, b.kepalaY + 0.26 * b.kepalaRY],
      udara: v > 0 && v < 1 ? 240 * v * (1 - v) : 0,
      // memanjang saat naik, memendek saat mendarat
      tekan: tr(u, [[0, -0.06], [0.22, 0]], 17, 0.8) + 0.08 * hentak(u - LOMPAT + 0.03),
      miring: -5,
      kepala: 6,
      toleh: 0.12,
      mata: 1.28,
      alis: 17,
      pupil: 0.4,
    };
  },
};
