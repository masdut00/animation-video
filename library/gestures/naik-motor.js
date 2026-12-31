// Motor digambar latar atau properti "motor" di titik tokoh, menyamping searah hadapnya: jok setinggi `dudukan` (bawaan 1.4
// satuan dunia). Setang dan pijakan kaki tetap letaknya untuk semua ukuran badan, dihitung dari pinggul di atas jok.
export default {
  id: 'naik-motor',
  durasi: null,
  postur: () => ({ kakiL: [22, -36, 1, 0], kakiR: [42, -36, 1, 0] }),
  pose: (u, { t }) => ({
    tanganL: [100, -78],
    tanganR: [118, -72],
    miring: 6 + 0.5 * Math.sin(t * 1.3),
    kepala: -3,
    // mesin bergetar halus
    tekan: 0.004 * Math.sin(t * 55),
    toleh: 0.8,
    lihatX: 0.7,
  }),
};
