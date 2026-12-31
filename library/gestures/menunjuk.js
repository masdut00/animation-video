import { tr } from '../../engines/animation/src/motion.js';

export default {
  id: 'menunjuk',
  durasi: 1.2,
  pose: (u, { badan: b }) => ({
    tanganL: [-98 * b.lebar, -34 * b.tinggi],
    // tarik dulu, lalu hentakkan
    tanganR: [
      b.bahuX + tr(u, [[0, 0.4], [0.12, 1.88]], 18, 0.85) * b.lengan,
      b.bahuY - 0.3 * b.lengan,
    ],
    miring: tr(u, [[0, -4], [0.12, 5]], 14, 0.6),
    pinggulX: 6,
    tunjuk: 1,
    toleh: 0.72,
    lihatX: 0.95,
    lihatY: -0.1,
  }),
};
