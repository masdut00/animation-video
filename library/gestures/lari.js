import { ayunTangan, langkahKaki } from './jalan.js';

const TUMPU = 0.34;

export default {
  id: 'lari',
  durasi: null,
  pindah: { laju: 4.4, maks: 7, langkah: 125, tempo: 0.28 },
  ancang: { miring: 9, tekan: -0.08, pinggulX: 16 },
  pose: (u, { badan: b, tempuh = 0, langkah = 125, samping = 0 }) => {
    const fase = TUMPU + tempuh / (2 * langkah), kaki = langkahKaki(fase, { badan: b, langkah, samping, tumpu: TUMPU, angkat: 74 });
    const ayun = Math.cos(2 * Math.PI * (fase - 0.02));
    // melayang = bagian setengah siklus saat kedua kaki lepas dari lantai
    const f = 2 * fase - Math.floor(2 * fase), melayang = Math.max(0, (f - 2 * TUMPU) / (1 - 2 * TUMPU));
    const tangan = (sisi, a) => ayunTangan(b, sisi, 0.25 + 0.95 * a * (0.35 + 0.65 * samping), 0.9);
    return {
      ...kaki,
      tanganL: tangan(-1, -ayun),
      tanganR: tangan(1, ayun),
      udara: 20 * Math.sin(Math.PI * melayang),
      // memendek di tengah tumpuan, memanjang saat menolak
      tekan: 0.025 - 0.05 * Math.cos(2 * Math.PI * Math.min(1, f / (2 * TUMPU))),
      miring: 13 * samping + 3,
      kepala: -7 * samping,
      toleh: 0.2 + 0.65 * samping,
      lihatX: 0.8 * samping,
    };
  },
};
