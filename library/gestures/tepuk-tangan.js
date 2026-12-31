import { ease } from '../../engines/animation/src/motion.js';

export default {
  id: 'tepuk-tangan',
  durasi: 1.5,
  pose: (u, { badan: b }) => {
    const buka = Math.abs(Math.sin((Math.PI * u) / 0.36)) * ease(u / 0.4);
    const y = (-126 - 8 * buka) * b.tinggi;
    return {
      tanganL: [-13 - 52 * buka * b.lebar, y],
      tanganR: [13 + 52 * buka * b.lebar, y],
      tekan: 0.025 * (1 - buka),
      kepala: 4 - 4 * buka,
      toleh: 0.42,
    };
  },
};
