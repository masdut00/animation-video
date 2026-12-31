export default {
  id: 'bersandar',
  durasi: null,
  pose: (u, { badan: b }) => ({
    tanganL: [-112 * b.lebar, -52 * b.tinggi],
    tanganR: [66 * b.lebar, -14 * b.tinggi],
    pinggulX: 16,
    miring: -11,
    kepala: -4,
    toleh: 0.2,
    kakiL: [-34 * b.lebar, 0, -1],
    kakiR: [-4, 0, 1],
  }),
};
