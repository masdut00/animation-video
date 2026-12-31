export default {
  id: 'menunjuk',
  durasi: 1.2,
  ancang: { miring: 5, pinggulX: 10 },
  // orang yang ditunjuk dekat: siku menekuk dan tangan turun ke depan dada, supaya jari berhenti di depan wajahnya
  pose: (u, { badan: b, ruang = 480 }) => {
    const penuh = 1.88 * b.lengan, x = Math.max(0.6 * b.bahuX, Math.min(b.bahuX + penuh, ruang - 108));
    return {
      tanganL: [-98 * b.lebar, -34 * b.tinggi],
      tanganR: [x, b.bahuY + (0.7 * (1 - (x - b.bahuX) / penuh) - 0.3) * b.lengan],
      miring: 5,
      pinggulX: 8,
      tunjuk: 1,
      toleh: 0.72,
      lihatX: 0.95,
      lihatY: -0.1,
    };
  },
};
