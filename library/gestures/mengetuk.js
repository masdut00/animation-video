// Pintu atau dinding yang diketuk berada sekitar 2 satuan di depan tokoh; pasangkan dengan sfx "ketuk-pintu".
export default {
  id: 'mengetuk',
  durasi: 1.5,
  pose: (u, { badan: b }) => {
    // tiga ketukan, 0.25 detik sekali
    const v = (u - 0.3) / 0.25, ketuk = v > 0 && v < 3 ? Math.sin(Math.PI * v) ** 2 : 0;
    return {
      tanganL: [-98 * b.lebar, -34 * b.tinggi],
      tanganR: [b.bahuX + (1.12 + 0.42 * ketuk) * b.lengan, b.bahuY - (0.62 - 0.2 * ketuk) * b.lengan],
      pinggulX: 6 + 4 * ketuk,
      miring: 3 + 3 * ketuk,
      kepala: 3 - 2 * ketuk,
      toleh: 0.8,
      lihatX: 0.9,
      lihatY: -0.1,
    };
  },
};
