export default {
  id: 'gemetar',
  durasi: null,
  pose: (u, { t, badan: b }) => {
    const g = Math.sin(t * 46), h = Math.sin(t * 39 + 1);
    return {
      // memeluk badan sendiri, lutut merapat
      tanganL: [40 * b.lebar, -112 * b.tinggi + 2.5 * h],
      tanganR: [-40 * b.lebar, -96 * b.tinggi - 2.5 * h],
      kakiL: [-24 * b.lebar, 0, -1],
      kakiR: [24 * b.lebar, 0, 1],
      pinggulX: 2.6 * g,
      tekan: 0.08 + 0.006 * h,
      miring: 2 + 0.7 * h,
      kepala: 1.8 * g,
      angguk: 0.35,
      toleh: 0.15,
    };
  },
};
