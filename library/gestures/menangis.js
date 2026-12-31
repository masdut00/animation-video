// Tangan mengusap pipi luar: wajah dan air matanya harus tetap terbaca.
export default {
  id: 'menangis',
  durasi: null,
  pose: (u, { t, badan: b }) => {
    // dua sentakan isak lalu tarikan napas panjang
    const f = (t * 0.8) % 1, isak = f < 0.6 ? Math.sin((Math.PI * f) / 0.3) ** 2 : 0, usap = 7 * Math.sin(t * 6);
    return {
      tanganL: [-0.78 * b.kepalaRX, b.kepalaY + 0.4 * b.kepalaRY + usap],
      tanganR: [0.8 * b.kepalaRX, b.kepalaY + 0.4 * b.kepalaRY - usap],
      tekan: 0.05 + 0.045 * isak,
      miring: 3,
      kepala: 4 - 3 * isak,
      angguk: 0.9 - 0.45 * isak,
      toleh: 0,
      mata: 0,
      alis: 8,
      alisMiring: -18,
      senyum: -1,
      mulut: 0.25 + 0.3 * isak,
      airmata: 1,
    };
  },
};
