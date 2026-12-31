// Butuh properti "payung" pada aksi yang sama. Gagang digenggam di titik tangan depan dan lurus ke atas;
// bawah tudung harus paling sedikit 420 satuan rangka di atas tangan supaya melewati kepala semua tokoh.
export default {
  id: 'memegang-payung',
  durasi: null,
  pose: (u, { t, badan: b }) => ({
    tanganL: [-98 * b.lebar, -34 * b.tinggi],
    tanganR: [b.bahuX + 0.8 * b.lengan, b.bahuY + 0.36 * b.lengan + 3 * Math.sin(t * 1.6)],
    miring: 0.8 * Math.sin(t * 1.1),
    toleh: 0.15,
  }),
};
