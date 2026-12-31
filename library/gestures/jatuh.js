import { ease, hentak, lerp } from '../../engines/animation/src/motion.js';

const BENTUR = 0.26;

// Terpeleset ke belakang dan terduduk di lantai, lalu tetap di lantai sampai berdiri, jalan, lari, atau adegan baru.
export default {
  id: 'jatuh',
  durasi: null,
  ancang: { miring: -6, tekan: -0.05, pinggulX: -14 },
  postur: (b) => ({ dudukan: 0.36, kakiL: [-118 * b.lebar, 0, -1, -34], kakiR: [118 * b.lebar, 0, 1, -34] }),
  pose: (u, { badan: b }) => {
    // tangan terlempar ke atas selama melayang, lalu menopang di lantai di belakang badan
    const topang = ease((u - BENTUR + 0.08) / 0.34), sisi = (s) => [
      s * (b.bahuX + lerp(1.25, 0.62, topang) * b.lengan), lerp(b.bahuY - 0.6 * b.lengan, 10, topang)];
    return {
      tanganL: sisi(-1),
      tanganR: sisi(1),
      tekan: 0.1 * hentak(u - BENTUR),
      miring: lerp(-17, -7, ease((u - BENTUR) / 0.4)),
      kepala: lerp(10, 3, ease((u - BENTUR) / 0.4)),
      angguk: 0.6 * hentak(u - BENTUR - 0.03),
      toleh: 0.2,
    };
  },
};
