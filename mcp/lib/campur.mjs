// Mencampur semua suara episode menjadi satu jalur, lalu membawanya ke keras suara media sosial.
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { volumeMusik } from '../../engines/animation/src/musik.js';
import { baca, readWav } from './wav.mjs';

const PUSTAKA = fileURLToPath(new URL('../../library/', import.meta.url));
export const LAJU = 48000;
const SASARAN = -14, NAIK = 10 ** (24 / 20);
// AAC bisa melewati puncak aslinya sedikit, jadi batasnya di bawah -1 dBFS
const BATAS = 10 ** (-1.6 / 20);

const KERAS = 0.12, PUNCAK = 0.85, NAIK_MAKS = 4;
// Menyamakan keras suara antar baris tanpa membuatnya pecah.
export const gainSuara = ({ tingkat, puncak }) => (puncak ? Math.min(KERAS / tingkat, PUNCAK / puncak, NAIK_MAKS) : 1);

// Mengubah laju ke 48 kHz dengan sinc berjendela; `putar`: ujungnya menyambung ke awal.
const fpb = (a, b) => (b ? fpb(b, a % b) : a);
function ubahLaju({ sampel: x, rate }, putar) {
  const f = fpb(LAJU, rate), L = LAJU / f, M = rate / f, SISI = 12;
  const inti = Array.from({ length: L }, (_, fase) => Float64Array.from({ length: 2 * SISI }, (__, k) => {
    const d = k - SISI + 1 - fase / L;
    return d ? (Math.sin(Math.PI * d) / (Math.PI * d)) * Math.cos((Math.PI * d) / (2 * SISI)) ** 2 : 1;
  }));
  // pinggirnya diisi dulu, supaya putaran dalam tidak perlu memeriksa batas
  const lapang = new Float64Array(x.length + 2 * SISI), y = new Float64Array(Math.round((x.length * L) / M));
  lapang.set(x, SISI);
  if (putar) { lapang.set(x.subarray(-SISI)); lapang.set(x.subarray(0, SISI), x.length + SISI); }
  for (let n = 0; n < y.length; n++) {
    const i = Math.floor((n * M) / L) + 1, c = inti[(n * M) % L];
    for (let k = 0; k < 2 * SISI; k++) y[n] += c[k] * lapang[i + k];
  }
  return y;
}

// Keras terpadu BS.1770-4 dalam LUFS untuk sampel 48 kHz yang diputar sama di kiri dan kanan
export function keras(x) {
  const langkah = LAJU / 10, potong = new Float64Array(Math.floor(x.length / langkah));
  let p = 0, q = 0, r = 0, s = 0;
  for (let i = 0; i < potong.length * langkah; i++) {
    // penapis K: rak nada tinggi, lalu pembuang nada rendah
    const v = 1.53512485958697 * x[i] + p, y = v + r;
    p = -2.69169618940638 * x[i] + 1.69065929318241 * v + q;
    q = 1.19839281085285 * x[i] - 0.73248077421585 * v;
    r = -2 * v + 1.99004745483398 * y + s;
    s = v - 0.99007225036621 * y;
    potong[Math.floor(i / langkah)] += (y * y) / langkah;
  }
  // blok 0.4 detik yang bertumpuk 75%
  const blok = Array.from({ length: Math.max(0, potong.length - 3) }, (_, i) => (potong[i] + potong[i + 1] + potong[i + 2] + potong[i + 3]) / 2);
  const lufs = (list) => (list.length ? 10 * Math.log10(list.reduce((s, v) => s + v, 0) / list.length) - 0.691 : -Infinity);
  const nyaring = blok.filter((v) => lufs([v]) > -70), ambang = lufs(nyaring) - 10;
  return lufs(nyaring.filter((v) => lufs([v]) > ambang));
}

// Pembatas puncak yang melihat 5 ms ke depan: turun sebelum puncaknya tiba, lalu pulih pelan supaya tidak memompa.
function batasi(x, gain) {
  const W = LAJU / 200, pulih = 1 - Math.exp(-1 / (0.12 * LAJU)), n = x.length;
  const izin = new Float64Array(n).fill(1), hasil = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const perlu = BATAS / Math.abs(x[i] * gain);
    if (perlu < 1) for (let j = Math.max(0, i - W + 1); j <= i; j++) if (izin[j] > perlu) izin[j] = perlu;
  }
  for (let i = 1; i < n; i++) izin[i] = Math.min(izin[i], izin[i - 1] + (1 - izin[i - 1]) * pulih);
  let jumlah = W * izin[0];
  for (let i = 0; i < n; i++) {
    jumlah += izin[i] - izin[Math.max(0, i - W)];
    hasil[i] = (x[i] * gain * jumlah) / W;
  }
  return hasil;
}

// Hasil: sampel 48 kHz sepanjang episode, sekitar -14 LUFS dengan puncak di bawah -1 dBFS.
export function campurSuara(timeline, mediaDir) {
  const { fps, frames, baris, bunyi, musik, alam } = timeline;
  const x = new Float64Array(Math.round((frames / fps) * LAJU)), simpanan = new Map();
  const pustaka = (file, putar) => {
    if (!simpanan.has(file)) simpanan.set(file, ubahLaju(baca(join(PUSTAKA, file)), putar));
    return simpanan.get(file);
  };
  const tambah = (y, dari, kuat) => {
    const awal = Math.round(dari * LAJU), n = Math.min(y.length, x.length - awal);
    for (let i = 0; i < n; i++) x[awal + i] += y[i] * kuat;
  };
  for (const b of baris) {
    const path = resolve(mediaDir, b.file);
    tambah(ubahLaju(baca(path)), b.dari, gainSuara(readWav(path)));
  }
  for (const b of bunyi) tambah(pustaka(b.file), b.t, b.volume);
  for (const m of [...musik, ...alam]) {
    const y = pustaka(m.file, true), awal = Math.round(m.dari * LAJU), akhir = Math.min(x.length, Math.round(m.sampai * LAJU)), langkah = LAJU / 100;
    const volume = Array.from({ length: Math.ceil((akhir - awal) / langkah) + 1 }, (_, k) => (m.volume ?? 1) * volumeMusik({ baris }, m, m.dari + k / 100));
    for (let i = awal; i < akhir; i++) {
      const k = (i - awal) / langkah, j = Math.floor(k);
      // hujan dan angin diputar menurut waktu episode, jadi dua bagian yang bertumpuk tetap sefase
      x[i] += y[(m.volume ? i : i - awal) % y.length] * (volume[j] + (volume[j + 1] - volume[j]) * (k - j));
    }
  }
  let gain = 1, hasil = x;
  // pembatas mengurangi sedikit keras suaranya, jadi gain dicari berulang
  for (let i = 0, k = keras(x); i < 3 && Number.isFinite(k) && Math.abs(k - SASARAN) > 0.1; i++, k = keras(hasil)) {
    gain = Math.min(NAIK, gain * 10 ** ((SASARAN - k) / 20));
    hasil = batasi(x, gain);
  }
  // bunyi yang masih berjalan di akhir video, misalnya guntur, tidak terpotong mendadak
  const pudar = Math.min(hasil.length, LAJU / 2);
  for (let i = 1; i <= pudar; i++) hasil[hasil.length - i] *= (i - 1) / pudar;
  return hasil;
}
