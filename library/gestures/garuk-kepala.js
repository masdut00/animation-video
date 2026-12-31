import { ease } from '../../engines/animation/src/motion.js';

export default {
  id: 'garuk-kepala',
  durasi: 1.5,
  pose: (u, { t, badan: b }) => ({
    tanganL: [-0.88 * b.kepalaRX + 10 * Math.sin(t * 24) * ease(u / 0.4), b.kepalaY - 0.2 * b.kepalaRY],
    tanganR: [98 * b.lebar, -34 * b.tinggi],
    miring: -3,
    kepala: 8,
    toleh: 0.35,
    lihatX: 0.3,
    lihatY: -0.55,
  }),
};
