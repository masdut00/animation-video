export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

// Pegas teredam bentuk tertutup: ada lewatan dan redaman tanpa menyimpan keadaan simulasi.
export const spr = (dt, w = 15, z = 0.55) => {
  if (dt <= 0) return 0;
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * dt) * (Math.cos(d * dt) + ((z * w) / d) * Math.sin(d * dt));
};

export const tr = (t, keys, w, z) => {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) v += (keys[i][1] - keys[i - 1][1]) * spr(t - keys[i][0], w, z);
  return v;
};

export const blink = (t, seed) => {
  const k = Math.floor(t / 2.3), c = k * 2.3 + 0.5 + hash(k + seed) * 1.5, d = Math.abs(t - c);
  return d < 0.1 ? 1 - ease(d / 0.1) : 0;
};
