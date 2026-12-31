// Butuh properti "hp" pada aksi yang sama. Ponsel digambar dari titik tangan depan, tegak di samping kepala.
export default {
  id: 'menelepon',
  durasi: null,
  pose: (u, { t, badan: b, energi }) => ({
    // tangan belakang menyangga siku
    tanganL: [34 * b.lebar, -88 * b.tinggi],
    tanganR: [1.06 * b.kepalaRX, b.kepalaY + 0.42 * b.kepalaRY],
    miring: 2 + 1.5 * Math.sin(t * 1.1),
    kepala: 7 + 2 * Math.sin(t * 1.7),
    angguk: 0.3 * energi,
    toleh: 0.25 + 0.15 * Math.sin(t * 0.9),
  }),
};
