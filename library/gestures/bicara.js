export default {
  id: 'bicara',
  durasi: null,
  pose: (u, { t, badan: b, energi }) => ({
    tanganL: [(-106 - 10 * Math.sin(t * 2.3)) * b.lebar, (-58 - 24 * Math.sin(t * 1.9)) * b.tinggi],
    tanganR: [(132 + 16 * Math.sin(t * 2.9)) * b.lebar, (-128 - 26 * Math.sin(t * 3.7 + 1) - 34 * energi) * b.tinggi],
    miring: 1.8 * Math.sin(t * 1.9),
    kepala: 3 * Math.sin(t * 2.7 + 0.5),
    toleh: 0.42 + 0.14 * Math.sin(t * 1.3),
  }),
};
