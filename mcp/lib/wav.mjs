import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const rmsPer = (sampel, ukuran) => Array.from({ length: Math.ceil(sampel.length / ukuran) }, (_, k) => {
  const potong = sampel.subarray(Math.floor(k * ukuran), Math.floor((k + 1) * ukuran));
  return Math.sqrt(potong.reduce((s, v) => s + v * v, 0) / Math.max(1, potong.length));
});
const p95 = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length * 0.95)] || 0;

export function baca(path) {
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
  const sampel = new Float64Array(Math.floor(data.length / (2 * kanal)));
  for (let i = 0; i < sampel.length; i++) {
    for (let k = 0; k < kanal; k++) sampel[i] += data.readInt16LE((i * kanal + k) * 2) / kanal / 32768;
  }
  return { sampel, rate, kanal };
}

// WAV PCM 16-bit; sampel berisi -1..1 dan diulang sama di setiap kanal
export function isiWav(sampel, rate, kanal = 1) {
  const b = Buffer.alloc(44 + sampel.length * 2 * kanal);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(kanal, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2 * kanal, 28);
  b.writeUInt16LE(2 * kanal, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(sampel.length * 2 * kanal, 40);
  sampel.forEach((v, i) => { for (let k = 0; k < kanal; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + (i * kanal + k) * 2); });
  return b;
}
export const tulisWav = (path, sampel, rate) => writeFileSync(path, isiWav(sampel, rate));

export function readWav(path) {
  const { sampel, rate, kanal } = baca(path);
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
  // tingkat = rms bagian yang berbunyi saja, supaya jeda tidak membuat suara terhitung pelan
  const bunyi = halus.filter((v) => v > ambang);
  const tingkat = Math.sqrt(bunyi.reduce((s, v) => s + v * v, 0) / Math.max(1, bunyi.length));
  return { durasi, rms, hening, kanal, tingkat, puncak: sampel.reduce((m, v) => Math.max(m, Math.abs(v)), 0) };
}
