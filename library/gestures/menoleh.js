import { ease } from '../../engines/animation/src/motion.js';

export default {
  id: 'menoleh',
  durasi: 1.5,
  pose: (u, { badan: b }) => ({
    tanganL: [-118 * b.lebar, -52 * b.tinggi],
    tanganR: [84 * b.lebar, -44 * b.tinggi],
    pinggulX: -10,
    miring: -8,
    kepala: -5,
    // kepala turun sedikit di tengah putaran
    angguk: 0.7 * Math.sin(Math.PI * ease(u / 0.35)),
    toleh: -1,
    lihatX: -0.75,
    lihatY: 0,
  }),
};
