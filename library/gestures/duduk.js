export default {
  id: 'duduk',
  durasi: null,
  pose: (u, { badan: b }) => ({
    tanganL: [-78 * b.lebar, 0],
    tanganR: [78 * b.lebar, 0],
    miring: -1,
  }),
};
