export default {
  id: 'gemetar',
  durasi: null,
  pose: (u, { t, badan: b }) => {
    const g = Math.sin(t * 46), h = Math.sin(t * 39 + 1);
    return {
      // meringkuk: lengan rapat setinggi bahu, kepala terbenam, lutut merapat dan menekuk
      tanganL: [46 * b.lebar, -158 * b.tinggi + 2.5 * h],
      tanganR: [-46 * b.lebar, -142 * b.tinggi - 2.5 * h],
      kakiL: [-24 * b.lebar, 0, -1],
      kakiR: [24 * b.lebar, 0, 1],
      pinggulX: 2.6 * g,
      tekan: 0.07 + 0.006 * h,
      duduk: 0.35,
      miring: 2 + 0.7 * h,
      kepala: 1.8 * g,
      angguk: 1,
      toleh: 0.15,
    };
  },
};
