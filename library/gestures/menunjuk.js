export default {
  id: 'menunjuk',
  durasi: 1.2,
  ancang: { miring: 5, pinggulX: 10 },
  pose: (u, { badan: b }) => ({
    tanganL: [-98 * b.lebar, -34 * b.tinggi],
    tanganR: [b.bahuX + 1.88 * b.lengan, b.bahuY - 0.3 * b.lengan],
    miring: 5,
    pinggulX: 8,
    tunjuk: 1,
    toleh: 0.72,
    lihatX: 0.95,
    lihatY: -0.1,
  }),
};
