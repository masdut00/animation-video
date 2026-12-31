// Pintu atau dinding yang diketuk berada sekitar 2 satuan di depan tokoh; pasangkan dengan sfx "ketuk-pintu".
export default {
  id: 'mengetuk',
  durasi: 1.5,
  pose: (u, { badan: b, ruang = 480 }) => {
    // tiga ketukan, 0.25 detik sekali
    const v = (u - 0.3) / 0.25, ketuk = v > 0 && v < 3 ? Math.sin(Math.PI * v) ** 2 : 0;
    // orang di depannya lebih dekat daripada pintu: ketukannya lebih pendek, supaya tidak mengenai wajah
    const dekat = Math.max(0, Math.min(1, (ruang - 75 - b.bahuX) / (1.54 * b.lengan)));
    return {
      tanganL: [-98 * b.lebar, -34 * b.tinggi],
      tanganR: [b.bahuX + (1.12 + 0.42 * ketuk) * dekat * b.lengan, b.bahuY - (0.62 - 0.2 * ketuk) * b.lengan],
      pinggulX: 6 + 4 * ketuk,
      miring: 3 + 3 * ketuk,
      kepala: 3 - 2 * ketuk,
      toleh: 0.8,
      lihatX: 0.9,
      lihatY: -0.1,
    };
  },
};
