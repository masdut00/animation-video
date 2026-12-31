// Membuat semua WAV di library/audio dari kode. Jalankan: node scripts/make-audio.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tulisWav } from '../mcp/lib/wav.mjs';

const SR = 44100;
const TAU = Math.PI * 2;
const { sin, exp, PI } = Math;

// derau berbenih, supaya hasilnya sama setiap kali dijalankan
const derau = (benih) => () => {
  benih = (benih + 0x6d2b79f5) | 0;
  let t = Math.imul(benih ^ (benih >>> 15), 1 | benih);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
};
const kosong = (detik) => new Float64Array(Math.round(detik * SR));
const isi = (detik, f) => kosong(detik).map((_, i) => f(i / SR));
const halus = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
// serangan lembut lalu meluruh
const petik = (t, serang, luruh) => (t < 0 ? 0 : Math.min(1, t / serang) * exp(-Math.max(0, t - serang) / luruh));

// Filter dua kutub (RBJ). `f` boleh fungsi waktu. `putar`: dijalankan dua kali supaya ujung musik menyambung ke awalnya.
function saring(x, jenis, f, q = 0.707, putar = false) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
  for (let n = putar ? -x.length : 0; n < x.length; n++) {
    const i = (n + x.length) % x.length;
    if (n % 64 === 0 || b0 === undefined) {
      const w = (TAU * (typeof f === 'function' ? f(i / SR) : f)) / SR, c = Math.cos(w), al = sin(w) / (2 * q), a0 = 1 + al;
      [b0, b1, b2] = { rendah: [(1 - c) / 2, 1 - c, (1 - c) / 2], tinggi: [(1 + c) / 2, -1 - c, (1 + c) / 2], pita: [al, 0, -al] }[jenis].map((v) => v / a0);
      [a1, a2] = [(-2 * c) / a0, (1 - al) / a0];
    }
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x[i], y1, v];
    y[i] = v;
  }
  return y;
}

// ---------- efek suara ----------
const deg = () => {
  // nada kelima (sekitar 300 Hz) membuat detaknya tetap terdengar di pengeras suara ponsel
  const pukul = (t, f, d) => petik(t, 0.006, d) * (sin(TAU * (f * t + 1.6 * (1 - exp(-t / 0.03)))) + 0.45 * sin(TAU * (2.6 * f * t + 1.2 * (1 - exp(-t / 0.02)))) * exp(-t / 0.05) + 0.55 * sin(TAU * 5.2 * f * t) * exp(-t / 0.04));
  const detak = (t) => pukul(t, 52, 0.12) + 0.7 * pukul(t - 0.24, 62, 0.09);
  return saring(isi(1.7, (t) => detak(t - 0.01) + 0.6 * detak(t - 0.86)), 'rendah', 700);
};
const wus = () => {
  const r = derau(11), n = isi(0.55, () => r()), f = (t) => 350 + 2100 * sin(PI * Math.min(1, t / 0.5)) ** 2;
  return saring(saring(n, 'pita', f, 1.3), 'rendah', 5200).map((v, i) => v * sin(PI * Math.min(1, i / SR / 0.55)) ** 2.2);
};
const plop = () => {
  let fasa = 0;
  return isi(0.28, (t) => { fasa += (330 + 760 * halus(t / 0.075)) / SR; return petik(t, 0.004, 0.045) * (sin(TAU * fasa) + 0.18 * sin(2 * TAU * fasa)); });
};
const tepuk = () => {
  // waktunya sama dengan gerakan tepuk-tangan: telapak bertemu setiap 0.36 detik
  const r = derau(23), n = isi(1.8, () => r()), hasil = kosong(1.8);
  [0, 0.36, 0.72, 1.08, 1.44].forEach((mulai, k) => {
    const badan = saring(n, 'pita', 1050 + 130 * ((k * 2) % 3), 1.1), terang = saring(n, 'pita', 2600, 0.9);
    hasil.forEach((_, i) => {
      const t = i / SR - mulai;
      if (t < 0) return;
      const e = petik(t, 0.001, 0.007) + 0.8 * petik(t - 0.011, 0.001, 0.008) + petik(t - 0.021, 0.001, 0.035);
      hasil[i] += e * (badan[i] + 0.45 * terang[i]) * (k % 2 ? 0.85 : 1);
    });
  });
  return hasil;
};
const listrik = () => {
  const r = derau(37), hidup = Array.from({ length: 40 }, () => (r() > -0.35 ? 0.65 + 0.35 * r() : 0.04));
  const dengung = saring(isi(1.2, (t) => {
    const u = t / 0.034, k = Math.floor(u), g = hidup[k] + (hidup[k + 1] - hidup[k]) * halus((u - k) * 6 - 5);
    return g * (Math.tanh(5 * sin(TAU * 100 * t)) + 0.6 * Math.tanh(6 * sin(TAU * 200 * t + 1))) * 0.5;
  }), 'pita', 1300, 0.5);
  let letik = 0;
  const percik = saring(isi(1.2, () => { if (r() > 0.9986) letik = 1; letik *= 0.985; return letik * r(); }), 'tinggi', 2500);
  return dengung.map((v, i) => (v + 0.9 * percik[i]) * Math.min(1, i / 200) * halus((1.2 - i / SR) / 0.25));
};
const ketukPintu = () => {
  const r = derau(41), klik = saring(isi(1.3, () => r()), 'rendah', 1500);
  const kayu = [[142, 1, 0.075], [231, 0.75, 0.055], [388, 0.45, 0.035], [655, 0.22, 0.02]];
  return isi(1.3, (t) => [0.01, 0.27, 0.53].reduce((s, mulai, k) => {
    const d = t - mulai;
    return d < 0 ? s : s + [1, 0.85, 1.05][k] * (kayu.reduce((a, [f, g, l]) => a + g * petik(d, 0.002, l) * sin(TAU * f * d), 0) + 1.6 * klik[Math.floor(t * SR)] * exp(-d / 0.008));
  }, 0));
};
const jangkrik = () => {
  const ekor = (f, fase, jarak) => (t) => {
    const u = (t + fase) % jarak, k = Math.floor(u / 0.034), d = u - k * 0.034;
    return k < 4 ? sin(PI * Math.min(1, d / 0.024)) ** 2 * (0.7 + 0.1 * k) * sin(TAU * f * t) : 0;
  };
  const satu = ekor(4350, 0, 0.56), dua = ekor(4720, 0.31, 0.71);
  return isi(4, (t) => (satu(t) + 0.4 * dua(t)) * halus(t / 0.3) * halus((4 - t) / 0.8));
};

// Hujan dan angin diulang selama adegan, jadi derau dan ayunannya menyambung di ujung.
const hujan = () => {
  const L = 8, r = derau(83), n = isi(L, () => r());
  const jauh = saring(saring(n, 'rendah', 1500, 0.6, true), 'tinggi', 180, 0.7, true), desis = saring(saring(n, 'pita', 4200, 0.5, true), 'rendah', 6500, 0.6, true);
  // butir tetes yang dekat: letupan pendek di waktu acak
  const butir = kosong(L);
  for (let i = 0; i < 900; i++) {
    const awal = Math.floor((r() + 1) * 0.5 * butir.length), f = 1400 + 1500 * (r() + 1), kuat = 0.1 + 0.35 * ((r() + 1) / 2) ** 3;
    for (let j = 0; j < 500; j++) butir[(awal + j) % butir.length] += kuat * exp(-j / 70) * sin((TAU * f * j) / SR);
  }
  return jauh.map((v, i) => (1.5 * v + 0.55 * desis[i]) * (0.9 + 0.1 * sin((TAU * 3 * i) / SR / L)) + 0.35 * butir[i]);
};
const guntur = () => {
  const L = 4.5, r = derau(97), n = isi(L, () => r());
  const gemuruh = saring(saring(n, 'rendah', (t) => 90 + 420 * exp(-t / 0.7), 0.8), 'tinggi', 35), retak = saring(n, 'pita', 900, 0.6);
  const gulung = [[0, 1, 0.5], [0.55, 0.75, 0.6], [1.25, 0.6, 0.7], [2.1, 0.35, 0.9]];
  return gemuruh.map((v, i) => {
    const t = i / SR, e = gulung.reduce((s, [mulai, kuat, luruh]) => s + kuat * petik(t - mulai, 0.05, luruh), 0);
    return (Math.tanh(5 * v * e) + 0.5 * retak[i] * petik(t, 0.015, 0.13)) * halus((L - t) / 1.2);
  });
};
const angin = () => {
  const L = 8, r = derau(101), n = isi(L, () => r()), ayun = (t, k, p) => 0.5 + 0.5 * sin((TAU * k * t) / L + p);
  const siul = saring(n, 'pita', (t) => 380 + 420 * ayun(t, 1, 0) + 160 * ayun(t, 3, 2), 2.6, true), desau = saring(n, 'rendah', 420, 0.6, true);
  return siul.map((v, i) => { const t = i / SR; return (1.3 * v + 1.2 * desau[i]) * (0.3 + 0.45 * ayun(t, 1, 0.6) + 0.25 * ayun(t, 3, 1.4)); });
};

// Motor bebek satu silinder: satu ledakan tiap dua putaran mesin, lewat knalpot kecil. Distarter, digas dua kali, lalu pergi.
const motor = () => {
  const L = 3.8, r = derau(113);
  // ledakan per detik; 23 = 2800 rpm, 75 = 9000 rpm. Turun di 2.75 = pindah gigi
  const laju = [[0.45, 14], [0.6, 25], [0.8, 24], [0.98, 62], [1.22, 27], [1.34, 27], [1.52, 70], [1.78, 30], [1.95, 34], [2.7, 75], [2.82, 50], [3.8, 66]];
  const lintas = (titik, t) => { const k = titik.findIndex(([u]) => u > t); if (k < 1) return titik.at(k)[1]; const [[a, x], [b, y]] = titik.slice(k - 1, k + 1); return x + (y - x) * halus((t - a) / (b - a)); };
  const gas = [[0.45, 0.7], [0.6, 0.45], [0.8, 0.4], [0.92, 1], [1.1, 0.4], [1.34, 0.4], [1.46, 1], [1.66, 0.4], [1.8, 0.6], [2, 1], [2.68, 1], [2.76, 0.35], [2.9, 0.95], [3.8, 0.9]];
  const jauh = (t) => halus((t - 1.85) / 1.95), hidup = (t) => halus((t - 0.45) / 0.04);
  let fasa = 0, kuat = 1;
  const ledak = isi(L, (t) => {
    if (t < 0.45) return 0;
    fasa += lintas(laju, t) / SR;
    if (fasa >= 1) { fasa -= 1; kuat = 1 + 0.16 * r(); }
    const d = fasa / lintas(laju, t); // detik sejak ledakan
    return hidup(t) * kuat * lintas(gas, t) * (Math.min(1, d / 0.0006) * exp(-d / 0.0035) + 0.5 * r() * exp(-d / 0.006));
  });
  // pita atas dikuatkan: cempreng seperti motor kecil, dan tetap terdengar di pengeras suara ponsel
  const pipa = [[150, 1.4, 0.35], [330, 1.8, 0.8], [720, 1.6, 1.7], [1500, 1.2, 1.8]].map(([f, q, g]) => saring(ledak, 'pita', f, q).map((v) => v * g));
  const mesin = saring(isi(L, (t) => hidup(t) * r() * (0.05 + 0.05 * lintas(gas, t))), 'pita', 2800, 0.8);
  // dinamo starter: dengung gigi yang tersendat di tiap kompresi
  const starter = saring(isi(L, (t) => halus(t / 0.03) * halus((0.52 - t) / 0.06) * (0.55 + 0.45 * sin(TAU * 11 * t)) * (0.5 * Math.tanh(3 * sin(TAU * (410 * t + 1.4 * sin(TAU * 11 * t)))) + 0.35 * r())), 'pita', 1100, 0.6);
  const suara = isi(L, (t) => { const i = Math.round(t * SR); return Math.tanh(1.6 * pipa.reduce((s, p) => s + p[i], 0) + mesin[i]) + 0.3 * starter[i]; });
  return saring(saring(suara, 'tinggi', 60), 'rendah', (t) => 6500 - 4700 * jauh(t)).map((v, i) => { const t = i / SR; return (v * halus((L - t) / 0.9)) / (1 + 2.2 * jauh(t)); });
};
const belSepeda = () => {
  // palu kecil memukul mangkuk bel beberapa kali di tiap dorongan jempol; dua nada yang hampir sama membuatnya bergetar
  const mangkuk = [[2210, 1, 0.13], [2233, 0.7, 0.14], [4630, 0.5, 0.09], [6980, 0.25, 0.06]];
  const pukulan = [0.005, 0.46].flatMap((mulai) => [0, 1, 2, 3, 4].map((k) => [mulai + k * 0.047, 0.75 + 0.25 * ((k + 1) % 2)]));
  return isi(1.15, (t) => halus((1.15 - t) / 0.2) * pukulan.reduce((s, [mulai, g]) => {
    const d = t - mulai;
    return d < 0 ? s : s + g * mangkuk.reduce((a, [f, k, l]) => a + k * petik(d, 0.0008, l) * sin(TAU * f * d), 0);
  }, 0));
};

// ---------- musik ----------
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// Semua nada ditulis melingkar: ekor yang melewati akhir putaran masuk ke awalnya.
function nada(b, mulai, midi, lama, kuat, { serang = 0.008, luruh = 0.5, parsial = [1, 0.4, 0.15, 0.06], nyala = 0 } = {}) {
  const f = hz(midi), awal = Math.round(mulai * SR), n = Math.round(lama * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, tutup = halus((lama - t) / Math.min(0.25, lama / 3));
    let v = 0;
    parsial.forEach((g, k) => {
      const kali = Array.isArray(g) ? g[0] : k + 1, besar = Array.isArray(g) ? g[1] : g;
      v += besar * sin(TAU * f * kali * t) * (nyala ? 1 : exp((-t * (kali - 1) * 0.6) / luruh));
    });
    b[(awal + i + b.length) % b.length] += kuat * tutup * v * (nyala ? halus(t / nyala) : petik(t, serang, luruh));
  }
}
const LONCENG = [[1, 1], [2.76, 0.32], [5.4, 0.1]];
const gema = (b, kuat, luruh = 0.72) => {
  const y = Float64Array.from(b);
  for (const d of [1487, 1931, 2473, 3109]) for (let k = 1, g = kuat; k <= 12; k++, g *= luruh) for (let i = 0; i < b.length; i++) y[(i + k * d) % b.length] += (k % 2 ? 0.25 : -0.25) * g * b[i];
  return y;
};
const campur = (...lapis) => lapis[0].map((_, i) => lapis.reduce((s, l) => s + l[i], 0));
const musik = (detik, tulis) => { const b = kosong(detik); tulis(b); return b; };

const santai = () => {
  const ketuk = 60 / 96, L = 32 * ketuk; // 8 birama = 20 detik
  const akor = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71], [48, 64, 67, 76], [45, 64, 69, 72], [50, 65, 69, 74], [43, 65, 67, 71]];
  const lagu = [[0, 76], [1.5, 79], [2, 76], [4, 72], [5.5, 74], [6, 76], [8, 77], [9.5, 76], [10, 72], [12, 74], [14, 71], [16, 76], [17.5, 79], [18, 84], [20, 81], [21.5, 79], [22, 76], [24, 77], [25.5, 81], [26, 77], [28, 79], [30, 74]];
  const petikan = musik(L, (b) => akor.forEach(([, ...n], i) => [0, 1, 2, 1, 2, 1, 2, 1].forEach((k, j) => nada(b, (i * 4 + j / 2 + (j % 2) * 0.06) * ketuk, n[k], 0.9, j % 2 ? 0.16 : 0.22, { luruh: 0.22 }))));
  const bas = musik(L, (b) => akor.forEach(([n], i) => [[0, n], [1.5, n], [2, n + 7], [3.5, n + 7]].forEach(([d, m], j) => nada(b, (i * 4 + d) * ketuk, m, 0.6, j % 2 ? 0.22 : 0.42, { serang: 0.012, luruh: 0.28 }))));
  const melodi = musik(L, (b) => lagu.forEach(([d, m]) => nada(b, d * ketuk, m, 1.6, 0.3, { serang: 0.006, luruh: 0.42, parsial: [[1, 1], [3.93, 0.16]] })));
  const r = derau(5), krincing = saring(isi(L, (t) => { const u = (t / ketuk) % 1; return r() * petik((u - 0.5) * ketuk, 0.012, 0.03) * 0.16; }), 'tinggi', 5000, 0.7, true);
  return campur(saring(gema(campur(petikan, melodi), 0.28), 'rendah', 3800, 0.6, true), saring(bas, 'rendah', 700, 0.6, true), krincing);
};
const tegang = () => {
  const L = 16, ketuk = 0.5; // 8 birama 120 bpm
  const pola = [38, 38, 41, 38, 38, 38, 39, 38], tinggi = [0, 0, -2, 1];
  const denyut = musik(L, (b) => { for (let i = 0; i < 64; i++) nada(b, i * ketuk / 2, pola[i % 8] + 12 + tinggi[Math.floor(i / 16)], 0.24, i % 4 ? 0.2 : 0.34, { serang: 0.01, luruh: 0.09, parsial: [1, 0.6, 0.35, 0.2, 0.1] }); });
  const detak = musik(L, (b) => { for (let i = 0; i < 16; i++) { nada(b, i, 33, 0.4, 0.75, { luruh: 0.12, parsial: [1, 0.5, 0.25] }); nada(b, i + 0.22, 33, 0.35, 0.45, { luruh: 0.1, parsial: [1, 0.5, 0.25] }); } });
  const alas = musik(L, (b) => [[0, [50, 57, 62]], [4, [50, 57, 63]], [8, [48, 55, 60]], [12, [51, 57, 61]]].forEach(([t, n]) => n.forEach((m) => nada(b, t, m, 4.6, 0.085, { nyala: 1.4, parsial: [1, 0.5, 0.33, 0.2, 0.12] }))));
  const lonceng = musik(L, (b) => [[2, 74], [6, 75], [10, 72], [14, 73]].forEach(([t, m]) => nada(b, t, m, 2, 0.11, { luruh: 0.6, parsial: LONCENG })));
  return campur(saring(denyut, 'rendah', (t) => 700 + 450 * sin((TAU * t) / 8), 0.8, true), detak, saring(gema(campur(alas, lonceng), 0.4), 'rendah', 2200, 0.6, true));
};
const sedih = () => {
  const birama = 3, L = 24; // 8 birama 80 bpm
  const akor = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]];
  const lagu = [[0, 76], [1.5, 74], [2.25, 72], [3, 69], [6, 72], [7.5, 76], [9, 74], [12, 76], [13.5, 79], [14.25, 76], [15, 77], [16.5, 72], [18, 74], [19.5, 77], [21, 76], [22.5, 71]];
  const piano = { serang: 0.015, luruh: 0.9, parsial: [1, 0.35, 0.12, 0.05] };
  const iringan = musik(L, (b) => akor.forEach(([d, ...n], i) => { nada(b, i * birama, d, 2.9, 0.3, piano); [0, 1, 2, 1].forEach((k, j) => nada(b, i * birama + 0.375 + j * 0.65, n[k], 2, 0.13, piano)); }));
  const melodi = musik(L, (b) => lagu.forEach(([t, m]) => nada(b, t, m, 2.6, 0.24, { ...piano, luruh: 1.1 })));
  const alas = musik(L, (b) => akor.forEach(([, ...n], i) => n.forEach((m) => nada(b, i * birama - 0.3, m, 3.6, 0.05, { nyala: 1.1, parsial: [1, 0.4, 0.2, 0.1] }))));
  return saring(gema(campur(iringan, melodi, alas), 0.5, 0.78), 'rendah', 2600, 0.6, true);
};
const horor = () => {
  const L = 24, r = derau(71);
  // frekuensi dibulatkan ke kelipatan 1/L supaya dengungnya menyambung sempurna
  const pas = (f) => Math.round(f * L) / L;
  const ayun = (t, kali, fase = 0) => 0.5 + 0.5 * sin((TAU * kali * t) / L + fase);
  const dengung = isi(L, (t) => [[55, 0.5, 2, 0], [58.3, 0.3, 3, 1], [82.4, 0.32, 1, 2], [110, 0.26, 2, 4], [116.5, 0.2, 3, 5], [155.6, 0.13, 5, 3], [233, 0.07, 4, 1]]
    .reduce((s, [f, g, k, p]) => s + g * (0.35 + 0.65 * ayun(t, k, p)) * (sin(TAU * pas(f) * t) + 0.3 * sin(TAU * pas(2 * f) * t)), 0));
  const angin = saring(isi(L, () => r()), 'pita', (t) => 420 + 260 * sin((TAU * 2 * t) / L) + 120 * sin((TAU * 5 * t) / L), 3.5, true).map((v, i) => v * 0.42 * (0.25 + 0.75 * ayun(i / SR, 3, 2)));
  const lonceng = musik(L, (b) => [[2.5, 81, 0.2], [3.1, 87, 0.1], [9, 80, 0.17], [14.5, 86, 0.14], [15.4, 81, 0.1], [20, 75, 0.2]].forEach(([t, m, k]) => nada(b, t, m, 5, k, { serang: 0.03, luruh: 1.5, parsial: LONCENG })));
  const bisik = musik(L, (b) => [[6, 74], [6, 75], [17.5, 77], [17.5, 78]].forEach(([t, m]) => nada(b, t, m, 4.5, 0.05, { nyala: 2.4, parsial: [1, 0.2] })));
  return saring(campur(dengung, angin, gema(campur(lonceng, bisik), 0.6, 0.82)), 'rendah', 3000, 0.6, true);
};

const PEMBUAT = { deg, wus, plop, tepuk, listrik, 'ketuk-pintu': ketukPintu, jangkrik, hujan, guntur, angin, motor, 'bel-sepeda': belSepeda, santai, tegang, sedih, horor };
// Puncak efek suara; -6 dBFS atau lebih rendah memberi ruang untuk dialog yang berbunyi bersamaan.
const PUNCAK = { deg: 0.5, wus: 0.36, plop: 0.42, tepuk: 0.42, listrik: 0.28, 'ketuk-pintu': 0.5, jangkrik: 0.13, hujan: 0.42, guntur: 0.5, angin: 0.4, motor: 0.5, 'bel-sepeda': 0.25 };
const PUNCAK_MUSIK = 0.7, RMS_MUSIK = 0.13;

const katalog = JSON.parse(readFileSync(new URL('../library/audio/catalog.json', import.meta.url), 'utf8'));
for (const [jenis, daftar] of Object.entries(katalog)) {
  for (const { id, file } of daftar) {
    let b = PEMBUAT[id]();
    const rata = b.reduce((s, v) => s + v, 0) / b.length;
    b = b.map((v) => v - rata);
    const puncak = b.reduce((m, v) => Math.max(m, Math.abs(v)), 0), rms = Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length);
    const kali = jenis === 'musik' ? Math.min(PUNCAK_MUSIK / puncak, RMS_MUSIK / rms) : PUNCAK[id] / puncak;
    const path = fileURLToPath(new URL(`../library/${file}`, import.meta.url));
    mkdirSync(dirname(path), { recursive: true });
    tulisWav(path, b.map((v) => v * kali), SR);
    console.log(`${id}: ${(b.length / SR).toFixed(2)} detik, puncak ${(20 * Math.log10(puncak * kali)).toFixed(1)} dBFS, rms ${(20 * Math.log10(rms * kali)).toFixed(1)} dBFS`);
  }
}
