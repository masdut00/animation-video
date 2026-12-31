export default {
  id: 'lipat-tangan',
  durasi: null,
  pose: (u, { badan: b }) => ({
    tanganL: [44 * b.lebar, -92 * b.tinggi],
    tanganR: [-44 * b.lebar, -78 * b.tinggi],
    miring: -2,
    kepala: -2,
    toleh: 0.5,
  }),
};
