export default {
  id: 'diam',
  durasi: null,
  pose: (u, { badan: b }) => ({
    tanganL: [-98 * b.lebar, -34 * b.tinggi],
    tanganR: [98 * b.lebar, -34 * b.tinggi],
  }),
};
