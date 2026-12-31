import { hentak, tr } from '../../engines/animation/src/motion.js';

export default {
  id: 'duduk',
  durasi: null,
  // bertahan sampai berdiri, jalan, lari, atau adegan baru; gerakan lain dimainkan sambil duduk
  postur: (b, dudukan = 1.4) => {
    // kaki anak tidak sampai ke lantai
    const y = Math.min(0, 0.85 * b.kaki - 100 * dudukan);
    return { kakiL: [-70 * b.lebar, y, -1, 0], kakiR: [70 * b.lebar, y, 1, 0] };
  },
  pose: (u, { badan: b }) => ({
    tanganL: [-78 * b.lebar, 0],
    tanganR: [78 * b.lebar, 0],
    // membungkuk saat turun, badan memendek saat menyentuh dudukan
    miring: tr(u, [[0, 9], [0.24, -1]], 13, 0.7),
    tekan: 0.07 * hentak(u - 0.2),
  }),
};
