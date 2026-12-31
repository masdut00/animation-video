import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { getVideoMetadata } from '@remotion/renderer';
import { volumeMusik } from '../engines/animation/src/musik.js';
import { loadCatalog } from '../library/catalog.mjs';
import { isiRegistri } from '../library/registri.mjs';
import { gainSuara } from '../mcp/lib/campur.mjs';
import { renderEpisode, renderStill, ukurFrame } from '../mcp/lib/render.mjs';
import { buildTimeline } from '../mcp/lib/timeline.mjs';
import { readWav, tulisWav } from '../mcp/lib/wav.mjs';
import { buatSuara } from './fixtures/suara.mjs';

const akar = mkdtempSync(join(tmpdir(), 'render-'));
const cerita = join(akar, 'Video Saya', 'Kisah Éka'), mediaDir = join(cerita, 'suara'), hasil = join(cerita, 'hasil');
mkdirSync(mediaDir, { recursive: true });
after(() => rmSync(akar, { recursive: true }));

const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const katalog = loadCatalog();
const timeline = buildTimeline(contoh, buatSuara(contoh, mediaDir), katalog);

// PNG 8-bit tanpa interlace, seperti keluaran Chrome
function bacaPng(path) {
  const b = readFileSync(path), idat = [];
  const lebar = b.readUInt32BE(16), tinggi = b.readUInt32BE(20), bpp = { 2: 3, 6: 4 }[b[25]], baris = lebar * bpp;
  assert.ok(b[24] === 8 && bpp && b[28] === 0, 'format PNG tidak didukung test ini');
  for (let i = 8; i < b.length; i += 12 + b.readUInt32BE(i)) if (b.toString('latin1', i + 4, i + 8) === 'IDAT') idat.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
  const isi = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(baris * tinggi);
  for (let y = 0; y < tinggi; y++) {
    const jenis = isi[y * (baris + 1)];
    for (let x = 0; x < baris; x++) {
      const i = y * baris + x, a = x >= bpp ? px[i - bpp] : 0, u = y ? px[i - baris] : 0, c = x >= bpp && y ? px[i - baris - bpp] : 0;
      const p = a + u - c, [pa, pu, pc] = [a, u, c].map((v) => Math.abs(p - v));
      px[i] = isi[y * (baris + 1) + 1 + x] + [0, a, u, (a + u) >> 1, pa <= pu && pa <= pc ? a : pu <= pc ? u : c][jenis];
    }
  }
  return { lebar, tinggi, bpp, px };
}
// Kotak yang memuat semua piksel yang berbeda antara dua gambar
function kotakBeda(p, q) {
  const k = { kiri: Infinity, kanan: -1, atas: Infinity, bawah: -1 };
  for (let i = 0; i < p.px.length; i++) {
    if (Math.abs(p.px[i] - q.px[i]) < 3) continue;
    const n = Math.floor(i / p.bpp), x = n % p.lebar, y = Math.floor(n / p.lebar);
    k.kiri = Math.min(k.kiri, x); k.kanan = Math.max(k.kanan, x); k.atas = Math.min(k.atas, y); k.bawah = Math.max(k.bawah, y);
  }
  return k;
}

test('registri karakter mutakhir', () => {
  assert.equal(readFileSync(new URL('../library/characters/index.js', import.meta.url), 'utf8'), isiRegistri('characters/'));
});

test('enam belas bunyi 44.1 kHz, tanpa letupan di ujungnya, puncak paling tinggi -3 dBFS, dan musik menyambung saat diulang', () => {
  const semua = [...katalog.sfx.values(), ...katalog.musik.values()];
  assert.equal(semua.length, 16);
  for (const { id, file } of semua) {
    const path = new URL(`../library/${file}`, import.meta.url), b = readFileSync(path);
    assert.equal(b.readUInt32LE(24), 44100, id);
    const { puncak, durasi } = readWav(path);
    assert.ok(puncak > 0.05 && puncak <= 10 ** (-3 / 20), `${id}: puncak ${puncak}`);
    const s = Array.from({ length: (b.length - 44) / 2 }, (_, i) => b.readInt16LE(44 + i * 2));
    if (!katalog.musik.has(id) && !['hujan', 'angin'].includes(id)) {
      assert.ok(Math.max(Math.abs(s[0]), Math.abs(s.at(-1))) < 0.02 * puncak * 32767, `${id}: meletup di ujung`);
      const [paling, sampai] = { motor: [3, 4], 'bel-sepeda': [0.8, 1.3] }[id] ?? [0.2, 5];
      assert.ok(durasi >= paling && durasi <= sampai, `${id}: ${durasi} detik`);
      continue;
    }
    assert.ok(durasi >= (katalog.musik.has(id) ? 16 : 8) && durasi <= 24 && Number.isInteger(durasi * 30), `${id}: ${durasi} detik`);
    const langkah = s.slice(1).reduce((m, v, i) => Math.max(m, Math.abs(v - s[i])), 0);
    assert.ok(Math.abs(s[0] - s.at(-1)) <= langkah, `${id}: sambungan meloncat`);
  }
});

test('musik 22% saat dialog, 55% saat tidak, dan tidak naik turun di jeda pendek', () => {
  const tl = { baris: [{ dari: 5, sampai: 7 }, { dari: 7.35, sampai: 9 }, { dari: 12, sampai: 13 }] }, m = { dari: 0, sampai: 20 };
  const v = (t) => +volumeMusik(tl, m, t).toFixed(3);
  assert.deepEqual([v(3), v(4.7), v(5), v(6), v(7.2), v(9), v(9.3), v(10.5), v(12.5)], [0.55, 0.55, 0.22, 0.22, 0.22, 0.22, 0.55, 0.55, 0.22]);
  assert.ok(v(4.85) < 0.55 && v(4.85) > 0.22);
  assert.deepEqual([v(0), v(20)], [0, 0]);
});

test('suara pelan dan keras dibawa ke tingkat yang sama tanpa pecah', () => {
  const ukur = (kuat) => {
    const path = join(akar, 'nada.wav');
    tulisWav(path, Array.from({ length: 24000 }, (_, i) => (i > 12000 ? 0 : kuat * Math.sin(i / 9))), 24000);
    const w = readWav(path);
    return { hasil: w.tingkat * gainSuara(w), puncak: w.puncak * gainSuara(w) };
  };
  const [pelan, keras] = [ukur(0.06), ukur(0.9)];
  assert.ok(Math.abs(pelan.hasil / keras.hasil - 1) < 0.03);
  assert.ok(pelan.puncak <= 0.85 && keras.puncak <= 0.85);
  assert.equal(gainSuara({ tingkat: 0, puncak: 0 }), 1);
});

test('preview 2 detik menghasilkan mp4 540x960 dengan video h264 dan audio aac', async () => {
  const out = join(hasil, 'preview é.mp4'), maju = [];
  const kembali = await renderEpisode({ timeline: { ...timeline, frames: 60 }, mediaDir, out, mutu: 'preview', onProgress: (p) => maju.push(p) });
  assert.deepEqual(kembali, { file: out, detik: 2 });
  const m = await getVideoMetadata(out);
  assert.deepEqual([m.width, m.height, m.fps, m.codec, m.audioCodec], [540, 960, 30, 'h264', 'aac']);
  assert.ok(Math.abs(m.durationInSeconds - 2) < 0.1);
  assert.ok(maju.every((p, i) => p >= (maju[i - 1] ?? 0) && p <= 1) && maju.at(-1) === 1);
  assert.deepEqual(readdirSync(hasil), ['preview é.mp4']);
});

test('render yang dibatalkan tidak meninggalkan file dan tidak merusak hasil lama', async () => {
  const dir = join(akar, 'batal'), out = join(dir, 'e.mp4'), batal = new AbortController();
  mkdirSync(dir);
  writeFileSync(out, 'lama');
  await assert.rejects(renderEpisode({ timeline, mediaDir, out, mutu: 'preview', signal: batal.signal, onProgress: (p) => { if (p > 0.055) batal.abort(); } }), /^Error: Render dibatalkan\.$/);
  assert.deepEqual(readdirSync(dir), ['e.mp4']);
  assert.equal(readFileSync(out, 'utf8'), 'lama');
});

test('hasil yang tidak bisa ditimpa dilaporkan tanpa meninggalkan file sementara', async () => {
  const dir = join(akar, 'terkunci'), out = join(dir, 'e.mp4');
  mkdirSync(out, { recursive: true });
  await assert.rejects(renderEpisode({ timeline: { ...timeline, frames: 4 }, mediaDir, out, mutu: 'preview' }), /"e\.mp4" tidak bisa ditimpa/);
  assert.deepEqual(readdirSync(dir), ['e.mp4']);
});

test('suara yang dihapus di tengah render tidak mematikan server', async () => {
  const salinan = join(akar, 'hilang'), out = join(akar, 'hilang.mp4');
  cpSync(mediaDir, salinan, { recursive: true });
  const janji = renderEpisode({ timeline: { ...timeline, frames: 60 }, mediaDir: salinan, out, mutu: 'preview' });
  rmSync(salinan, { recursive: true }); // semua WAV sudah dibaca sebelum jeda pertama
  await janji;
  assert.ok(existsSync(out));
});

test('suara yang hilang disebut namanya', async () => {
  const out = join(akar, 'x.mp4');
  await assert.rejects(renderEpisode({ timeline, mediaDir: akar, out, mutu: 'final' }), /"a01-s01\.wav" tidak bisa dibaca/);
  assert.ok(!existsSync(out));
});

test('dua still pada detik yang sama identik', async () => {
  const [a, b] = [join(hasil, 'a.png'), join(hasil, 'b.png')];
  await renderStill({ timeline, mediaDir, detik: 2, out: a, skala: 0.5 });
  await renderStill({ timeline, mediaDir, detik: 2, out: b, skala: 0.5 });
  assert.ok(readFileSync(a).equals(readFileSync(b)));
  assert.deepEqual([bacaPng(a).lebar, bacaPng(a).tinggi], [540, 960]);
});

test('shot yang melompat di satu browser sama dengan render satu per satu, tanpa sisa tokoh dari shot sebelumnya', async () => {
  // tokoh yang baru saja keluar dari gambar paling sering tertinggal, jadi shot ramai dan shot satu wajah bergantian
  const kamera = Array.from({ length: 24 }, (_, i) => (i % 2 ? ['sangat-dekat:raka', 'dekat:bimo'][(i >> 1) % 2] : ['lebar', 'rendah', 'atas'][(i >> 1) % 3]));
  const pemain = [['bimo', 'kasur-kiri'], ['raka', 'kasur-kanan'], ['nek-ipah', 'kanan']].map(([karakter, posisi]) => ({ karakter, posisi }));
  const tl = buildTimeline({ episode: 1, judul: 'x', latar_default: 'kamar-keluarga', akhir: { jenis: 'tuntas' }, adegan: [{ id: 'a', suasana: 'mencekam', pemain, shot: kamera.map((k) => ({ kamera: k, durasi: 3 })) }] }, new Map(), katalog);
  const lompat = { ...tl, shots: tl.shots.map((s, i) => ({ ...s, dari: i / 30, sampai: (i + 1) / 30 })), frames: kamera.length }, bersama = new Map();
  const png = (isi) => { const path = join(akar, 'lompat.png'); writeFileSync(path, isi); return bacaPng(path); };
  const gambar = (frames, onFrameBuffer) => ukurFrame({ timeline: lompat, frames, imageFormat: 'png', scale: 0.25, onFrameBuffer });
  await gambar(kamera.map((_, i) => i), (isi, frame) => bersama.set(frame, png(isi)));
  assert.equal(bersama.size, kamera.length);
  // satu dua piksel di garis tepi bisa berbeda antar render; sisa tokoh menutupi ribuan piksel
  const beda = (p, q) => { let n = 0; for (let i = 0; i < p.px.length; i += p.bpp) if (Math.abs(p.px[i] - q.px[i]) > 24) n++; return n; };
  assert.ok(beda(bersama.get(0), bersama.get(1)) > 1000);
  for (const frame of [1, 5, 9, 13, 17, 21]) {
    let sendiri;
    await gambar([frame], (isi) => { sendiri = png(isi); });
    assert.ok(beda(sendiri, bersama.get(frame)) < 30, `frame ${frame} (${kamera[frame]}): ${beda(sendiri, bersama.get(frame))} piksel berbeda`);
  }
});

test('subtitle terpanjang yang diizinkan tidak keluar dari 90-990 px', async () => {
  // 0.145 detik setelah muncul = puncak lewatan pegas, saat teks paling besar
  const detik = 3 + 0.145;
  const gambar = async (nama, teks) => {
    const out = join(hasil, `${nama}.png`);
    const sub = teks ? [{ dari: 3, sampai: 6, bagian: teks.split(' ').map((t, i) => ({ teks: t, tekan: i % 2 > 0 })) }] : [];
    await renderStill({ timeline: { ...timeline, sub }, mediaDir, detik, out });
    return bacaPng(out);
  };
  const kosong = await gambar('kosong');
  for (const teks of [`${'W'.repeat(20)} ${'M'.repeat(21)}`, 'W'.repeat(42), 'Mengapa mereka menggembar-gemborkan hal itu']) {
    const k = kotakBeda(kosong, await gambar('teks', teks));
    assert.ok(k.kiri >= 90 && k.kanan < 990 && k.atas >= 1500 && k.bawah < 1800, `${teks}: ${JSON.stringify(k)}`);
    assert.ok(k.kanan - k.kiri > 600, `${teks}: ${JSON.stringify(k)}`);
  }
});

test('gambar contoh berakhiran .jpg disimpan sebagai JPEG', async () => {
  const { file } = await renderStill({ timeline, detik: 1, out: join(hasil, 'contoh.jpg'), skala: 0.4 });
  assert.equal(readFileSync(file).toString('hex', 0, 3), 'ffd8ff');
});
