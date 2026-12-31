import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const rmsPer = (sampel, ukuran) => Array.from({ length: Math.ceil(sampel.length / ukuran) }, (_, k) => {
  const potong = sampel.subarray(Math.floor(k * ukuran), Math.floor((k + 1) * ukuran));
  return Math.sqrt(potong.reduce((s, v) => s + v * v, 0) / Math.max(1, potong.length));
});
const p95 = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length * 0.95)] || 0;

function baca(path) {
  const tolak = (sebab) => new Error(`File suara "${basename(path)}" ${sebab}`);
  let b;
  try { b = readFileSync(path); } catch (e) { throw tolak(`tidak bisa dibaca (${e.code}).`); }
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw tolak('bukan file WAV.');
  let fmt;
  let data;
  for (let i = 12; i + 8 <= b.length; i += 8 + b.readUInt32LE(i + 4) + (b.readUInt32LE(i + 4) % 2)) {
    const id = b.toString('latin1', i, i + 4);
    const isi = b.subarray(i + 8, i + 8 + b.readUInt32LE(i + 4));
    if (id === 'fmt ') fmt = isi;
    if (id === 'data') data = isi;
  }
  const format = fmt?.length >= 16 && fmt.readUInt16LE(0);
  const kanal = format && fmt.readUInt16LE(2);
  const rate = format && fmt.readUInt32LE(4);
  if (format !== 1 || fmt.readUInt16LE(14) !== 16 || ![1, 2].includes(kanal) || ![24000, 44100].includes(rate) || !data?.length) {
    throw tolak('harus WAV PCM 16-bit, mono atau stereo, 24000 atau 44100 Hz.');
  }
  const sampel = Float64Array.from({ length: Math.floor(data.length / (2 * kanal)) }, (_, i) => {
    let jumlah = 0;
    for (let k = 0; k < kanal; k++) jumlah += data.readInt16LE((i * kanal + k) * 2);
    return jumlah / kanal / 32768;
  });
  return { sampel, rate };
}

export function readWav(path) {
  const { sampel, rate } = baca(path);
  const durasi = sampel.length / rate;

  const kasar = rmsPer(sampel, rate / 30);
  const puncak = p95(kasar) || 1;
  const rms = kasar.map((v, k) => +Math.min(1, (0.25 * (kasar[k - 1] ?? 0) + 0.6 * v + 0.15 * (kasar[k + 1] ?? 0)) / puncak).toFixed(3));

  // jendela 10 ms: rms per frame terlalu kasar untuk jeda 0.18 detik
  const halus = rmsPer(sampel, rate / 100);
  const ambang = 0.05 * p95(halus);
  const hening = [];
  let mulai = null;
  for (let k = 0; k <= halus.length; k++) {
    if (k < halus.length && halus[k] <= ambang) mulai ??= k;
    else if (mulai !== null) {
      if (k - mulai >= 5) hening.push([mulai / 100, Math.min(durasi, k / 100)]);
      mulai = null;
    }
  }
  return { durasi, rms, hening };
}
