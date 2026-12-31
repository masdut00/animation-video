import * as THREE from 'three';

// Geometri, tekstur, dan bahan dibuat sekali lalu dipakai bersama; dibuat malas karena butuh browser.
const simpanan = new Map();
export const sekali = (kunci, buat) => {
  if (!simpanan.has(kunci)) simpanan.set(kunci, buat());
  return simpanan.get(kunci);
};
export const acak = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };

const kanvas = (w, h, gambar) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  gambar(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
};
const jadiTekstur = (c, ulang, warna) => {
  const t = new THREE.CanvasTexture(c);
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (ulang) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...ulang); }
  return t;
};
export const tekstur = (kunci, w, h, gambar, ulang) => sekali(`tekstur ${kunci}`, () => jadiTekstur(kanvas(w, h, gambar), ulang, true));
// henti = [[posisi 0..1 dari atas, warna], ...]
export const gradasi = (kunci, henti) => tekstur(kunci, 8, 512, (g) => {
  const r = g.createLinearGradient(0, 0, 0, 512);
  henti.forEach(([a, c]) => r.addColorStop(a, c));
  g.fillStyle = r;
  g.fillRect(0, 0, 8, 512);
});

// Tekstur warna beserta peta normal dan kekasaran yang dihitung dari terang gambarnya: gelap = cekung dan kasar.
export const berelief = (kunci, w, h, gambar, ulang, dalam = 2) => sekali(`relief ${kunci}`, () => {
  const c = kanvas(w, h, gambar), px = c.getContext('2d').getImageData(0, 0, w, h).data;
  const tinggi = (x, y) => { const i = (((y + h) % h) * w + ((x + w) % w)) * 4; return (px[i] + px[i + 1] + px[i + 2]) / 765; };
  const peta = (isi) => jadiTekstur(kanvas(w, h, (g) => {
    const d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; [d.data[i], d.data[i + 1], d.data[i + 2]] = isi(x, y); d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
  }), ulang);
  return {
    map: jadiTekstur(c, ulang, true),
    normalMap: peta((x, y) => {
      const a = (tinggi(x - 1, y) - tinggi(x + 1, y)) * dalam, b = (tinggi(x, y + 1) - tinggi(x, y - 1)) * dalam, n = 127.5 / Math.hypot(a, b, 1);
      return [127.5 + a * n, 127.5 + b * n, 127.5 + n];
    }),
    roughnessMap: peta((x, y) => { const v = 255 * Math.min(1, 1.25 - 0.4 * tinggi(x, y)); return [v, v, v]; }),
  };
});

// Serat bahan: gambar abu-abu hampir putih yang mengalikan warna bahan, bersambung di keempat tepi. [luas ubin dalam satuan dunia, relief, gambar]
const bercak = (g, n, gelap, rMin, rMaks, benih) => {
  for (let i = 0; i < n; i++) {
    const x = acak(benih + i) * 512, y = acak(benih + i + 0.31) * 512, r = rMin + (rMaks - rMin) * acak(benih + i + 0.67);
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      if (x + dx < -r || x + dx > 512 + r || y + dy < -r || y + dy > 512 + r) continue;
      const w = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r), c = i % 2 ? '255,255,255' : '70,58,66';
      w.addColorStop(0, `rgba(${c},${gelap})`);
      w.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = w;
      g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
};
const dasar = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); };
const kayu = (g, tegak) => {
  dasar(g, '#ececec');
  if (tegak) { g.translate(512, 0); g.rotate(Math.PI / 2); }
  bercak(g, 14, 0.08, 60, 150, 5);
  g.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const y = i * 17 + 6 * acak(i), a = 5 * acak(i + 40), f = 1 + Math.floor(2 * acak(i + 70)), p = 6.3 * acak(i + 90);
    g.strokeStyle = `rgba(66,46,40,${0.08 + 0.16 * acak(i + 20)})`;
    g.lineWidth = 1.5 + 2.5 * acak(i + 60);
    g.beginPath();
    for (let x = -8; x <= 520; x += 8) g.lineTo(x, y + a * Math.sin((x / 512) * Math.PI * 2 * f + p));
    g.stroke();
  }
};
const SERAT = {
  bata: [4.2, 1.6, (g) => {
    dasar(g, '#b9b2b2');
    for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
      const v = 214 + 38 * acak(r * 13 + ((c + 4) % 4) + 2);
      g.fillStyle = `rgb(${v},${v - 4},${v - 5})`;
      g.beginPath();
      g.roundRect(c * 128 + (r % 2) * 64 + 5, r * 64 + 5, 118, 54, 7);
      g.fill();
    }
    bercak(g, 40, 0.1, 14, 50, 11);
  }],
  semen: [9, 0.9, (g) => { dasar(g, '#ebe9e9'); bercak(g, 40, 0.05, 60, 170, 23); bercak(g, 40, 0.04, 6, 16, 47); }],
  kain: [1.6, 0.4, (g) => {
    dasar(g, '#f0f0f0');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      g.fillStyle = (i + j) % 2 ? 'rgba(52,44,62,.045)' : 'rgba(255,255,255,.2)';
      g.beginPath();
      g.roundRect(i * 32 + 3, j * 32 + 3, 26, 26, 9);
      g.fill();
    }
    bercak(g, 16, 0.06, 60, 140, 71);
  }],
  genteng: [2.6, 1.6, (g) => {
    dasar(g, '#efefef');
    for (let r = 0; r < 4; r++) {
      const w = g.createLinearGradient(0, r * 128, 0, r * 128 + 128);
      [[0, 0.42], [0.07, 0.3], [0.14, 0], [0.8, 0], [1, 0.1]].forEach(([a, o]) => w.addColorStop(a, `rgba(48,28,40,${o})`));
      g.fillStyle = w;
      g.fillRect(0, r * 128, 512, 128);
    }
    bercak(g, 40, 0.1, 20, 70, 83);
  }],
  kayu: [4.5, 1.1, (g) => kayu(g, false)],
  'kayu-tegak': [4.5, 1.1, (g) => kayu(g, true)],
};
export const serat = (nama) => {
  const [luas, dalam, gambar] = SERAT[nama];
  return berelief(`serat ${nama}`, 512, 512, gambar, [1 / luas, 1 / luas], dalam);
};
