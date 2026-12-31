export default {
  id: 'diam',
  durasi: null,
  pose: (u, { badan: b }) => {
    const [x, y] = b.tanganLepas ? [b.bahuX + 14, b.bahuY + 1.72 * b.lengan] : [98 * b.lebar, -34 * b.tinggi];
    return { tanganL: [-x, y], tanganR: [x, y] };
  },
};
