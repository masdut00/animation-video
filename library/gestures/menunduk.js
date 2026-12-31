export default {
  id: 'menunduk',
  durasi: null,
  pose: (u, { t, badan: b }) => ({
    // kedua tangan bertaut lemas di depan
    tanganL: [-8 * b.lebar, -22 * b.tinggi],
    tanganR: [18 * b.lebar, -18 * b.tinggi],
    tekan: 0.05,
    miring: 7,
    kepala: 9,
    angguk: 1 + 0.12 * Math.sin(t * 1.4),
    toleh: 0.3,
    lihatX: 0.2,
    lihatY: 1,
    mata: 0.5,
  }),
};
