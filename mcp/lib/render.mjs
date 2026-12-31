import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as jeda } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, makeCancelSignal, renderFrames, renderMedia, renderStill as gambarDiam, selectComposition } from '@remotion/renderer';
import { tulisRegistri } from '../../library/registri.mjs';
import { readWav } from './wav.mjs';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const PUSTAKA = join(AKAR, 'library'), BUILD = join(AKAR, 'build');
const MUTU = {
  preview: { scale: 0.5, crf: 26, jpegQuality: 75, x264Preset: 'veryfast' },
  final: { scale: 1, crf: 18, jpegQuality: 92 },
};
// GPU adalah pembatasnya: 4 halaman tidak lebih cepat daripada 2, tetapi memakai 1,6 GB lebih banyak
const PARALEL = Math.min(2, availableParallelism());
// logLevel error: server MCP memakai stdout untuk protokolnya
const DASAR = { logLevel: 'error', chromiumOptions: { gl: 'angle' }, timeoutInMilliseconds: 120000 };
const SEHARI = 24 * 3600 * 1000;

// ---------- bundel webpack ----------
function sidikSumber() {
  const isi = ['engines/animation', 'library'].flatMap((dir) =>
    readdirSync(join(AKAR, dir), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)));
  const h = createHash('sha256');
  // WAV tidak masuk bundel; package-lock ikut karena versi Remotion di bundel harus sama dengan yang merender
  for (const f of [...isi.filter((f) => !f.endsWith('.wav')).sort(), join(AKAR, 'package-lock.json')]) h.update(`${f.slice(AKAR.length)}\0`).update(readFileSync(f)).update('\0');
  return h.digest('hex').slice(0, 16);
}

const berjalan = new Map();
async function siapkanBundel(onProgress) {
  tulisRegistri();
  const nama = `bundel-${sidikSumber()}`, dir = join(BUILD, nama), tanda = join(dir, 'selesai');
  if (berjalan.has(nama)) return berjalan.get(nama);
  if (existsSync(tanda)) {
    utimesSync(tanda, new Date(), new Date());
    return dir;
  }
  const cwd = process.cwd();
  const janji = bundle({ entryPoint: join(AKAR, 'engines/animation/src/index.jsx'), rootDir: AKAR, outDir: dir, onProgress: (p) => onProgress(p / 100) }).then(() => {
    writeFileSync(tanda, '');
    for (const lain of readdirSync(BUILD).filter((n) => n.startsWith('bundel-') && n !== nama)) {
      const { mtimeMs } = statSync(join(BUILD, lain, 'selesai'), { throwIfNoEntry: false }) ?? statSync(join(BUILD, lain));
      if (Date.now() - mtimeMs > SEHARI) try { rmSync(join(BUILD, lain), { recursive: true }); } catch { /* masih dipakai, dibersihkan lain kali */ }
    }
    return dir;
  }).finally(() => {
    process.chdir(cwd); // bundle() yang gagal tidak mengembalikannya sendiri
    berjalan.delete(nama);
  });
  berjalan.set(nama, janji);
  return janji;
}

// ---------- suara ----------
const KERAS = 0.12, PUNCAK = 0.85, NAIK_MAKS = 4;
// Menyamakan keras suara antar baris tanpa membuatnya pecah.
export const gainSuara = ({ tingkat, puncak }) => (puncak ? Math.min(KERAS / tingkat, PUNCAK / puncak, NAIK_MAKS) : 1);

// Remotion menurunkan file mono 3 dB saat menjadikannya stereo
const imbang = ({ kanal }) => (kanal === 1 ? Math.SQRT2 : 1);

// Alamat berupa nomor, jadi spasi dan huruf beraksen di nama folder tidak pernah masuk ke URL.
async function sajikan(timeline, mediaDir) {
  // Dibaca sekali di awal: file yang hilang di tengah render tidak boleh menjatuhkan server, dan isinya sama dengan yang diukur.
  const file = [], isi = [];
  const alamat = (path) => { if (!file.includes(path)) { isi.push(readFileSync(path)); file.push(path); } return `${file.indexOf(path)}.wav`; };
  const baris = timeline.baris.map((b) => { const path = resolve(mediaDir, b.file), w = readWav(path); return { ...b, file: alamat(path), gain: gainSuara(w) * imbang(w) }; });
  const pustaka = (b) => { const path = join(PUSTAKA, b.file), w = readWav(path); return { ...b, file: alamat(path), detik: w.durasi, gain: imbang(w) }; };
  const [bunyi, musik] = [timeline.bunyi.map(pustaka), timeline.musik.map(pustaka)];

  const server = createServer((req, res) => {
    const data = isi[parseInt(req.url.slice(1), 10)];
    if (!data) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': data.length }).end(data);
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const lengkap = (b) => ({ ...b, file: `http://127.0.0.1:${server.address().port}/${b.file}` });
  return { timeline: { ...timeline, baris: baris.map(lengkap), bunyi: bunyi.map(lengkap), musik: musik.map(lengkap) }, tutup: () => server.close() };
}

// ---------- render ----------
// Remotion mulai mencari dari 3000, port yang sering dipakai program lain.
async function portBebas() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address();
  s.close();
  await once(s, 'close');
  return port;
}

async function siapkan(timeline, onProgress, cekBatal) {
  const serveUrl = await siapkanBundel(onProgress);
  cekBatal();
  await ensureBrowser({ logLevel: 'error' });
  cekBatal();
  const umum = { ...DASAR, serveUrl, inputProps: { timeline } };
  return { ...umum, composition: await selectComposition({ ...umum, id: 'episode', port: await portBebas() }) };
}

// signal: AbortSignal untuk membatalkan. File `out` hanya muncul bila render selesai.
export async function renderEpisode({ timeline, mediaDir, out, mutu, onProgress = () => {}, signal }) {
  if (!MUTU[mutu]) throw new Error(`Mutu "${mutu}" tidak dikenal. Pilihan: ${Object.keys(MUTU).join(', ')}.`);
  const tujuan = resolve(out), sementara = join(dirname(tujuan), `.render-${randomUUID()}.mp4`);
  const { cancelSignal, cancel } = makeCancelSignal();
  const cekBatal = () => { if (signal?.aborted) throw new Error('Render dibatalkan.'); };
  const maju = (dari, lebar) => (p) => onProgress(dari + lebar * p);
  signal?.addEventListener('abort', cancel, { once: true });
  let media;
  try {
    cekBatal();
    media = await sajikan(timeline, resolve(mediaDir));
    const siap = await siapkan(media.timeline, maju(0, 0.05), cekBatal);
    cekBatal();
    mkdirSync(dirname(tujuan), { recursive: true });
    const lanjut = maju(0.05, 0.94);
    await renderMedia({
      ...siap, ...MUTU[mutu], outputLocation: sementara, port: await portBebas(), concurrency: PARALEL, cancelSignal,
      codec: 'h264', pixelFormat: 'yuv420p', colorSpace: 'bt709', audioCodec: 'aac', audioBitrate: '192k', enforceAudioTrack: true,
      onProgress: ({ progress }) => lanjut(progress),
    });
    cekBatal();
    try { renameSync(sementara, tujuan); } catch (e) {
      throw new Error(`"${basename(tujuan)}" tidak bisa ditimpa. Tutup dulu pemutar video yang membukanya, lalu render lagi.`, { cause: e });
    }
  } catch (e) {
    throw signal?.aborted ? new Error('Render dibatalkan.', { cause: e }) : e;
  } finally {
    signal?.removeEventListener('abort', cancel);
    media?.tutup();
    rmSync(sementara, { force: true });
  }
  onProgress(1);
  return { file: tujuan, detik: timeline.frames / timeline.fps };
}

// Milidetik tiap frame yang diminta; bundel, browser, dan halaman sudah siap saat diukur.
export async function ukurFrame({ timeline, frames }) {
  const siap = await siapkan({ ...timeline, bunyi: [], musik: [], baris: [] }, () => {}, () => {});
  const ms = [];
  await renderFrames({
    ...siap, frames, outputDir: null, imageFormat: 'jpeg', concurrency: 1, muted: true, port: await portBebas(),
    onStart: () => {}, onFrameBuffer: () => {}, onFrameUpdate: (_n, _frame, lama) => ms.push(lama),
  });
  return ms;
}

// Gambar satu saat, JPEG bila `out` berakhiran .jpg dan PNG untuk lainnya. Tidak memutar suara, jadi file di mediaDir boleh belum ada.
export async function renderStill({ timeline, detik, out, skala = 1 }) {
  const output = resolve(out);
  const siap = await siapkan({ ...timeline, bunyi: [], musik: [], baris: timeline.baris.map(({ file, ...b }) => b) }, () => {}, () => {});
  mkdirSync(dirname(output), { recursive: true });
  await gambarDiam({ ...siap, output, frame: Math.min(timeline.frames - 1, Math.max(0, Math.round(detik * timeline.fps))), scale: skala, imageFormat: output.endsWith('.jpg') ? 'jpeg' : 'png', port: await portBebas() });
  return { file: output };
}

// Halaman Remotion Studio di browser pemilik, hidup sampai `signal` dibatalkan.
export async function bukaStudio({ timeline, mediaDir, signal }) {
  tulisRegistri();
  const media = await sajikan(timeline, resolve(mediaDir)), port = await portBebas(), url = `http://localhost:${port}`;
  const props = join(BUILD, `studio-${process.pid}.json`), cli = join(dirname(createRequire(import.meta.url).resolve('@remotion/cli/package.json')), 'remotion-cli.js');
  mkdirSync(BUILD, { recursive: true });
  writeFileSync(props, JSON.stringify({ timeline: media.timeline }));
  let galat;
  const anak = spawn(process.execPath, [cli, 'studio', join(AKAR, 'engines/animation/src/index.jsx'), `--props=${props}`, `--port=${port}`], { cwd: AKAR, stdio: ['ignore', 2, 2], signal, windowsHide: true });
  anak.on('error', (e) => { galat = e; });
  anak.on('close', () => { galat ??= new Error('Remotion Studio berhenti.'); media.tutup(); rmSync(props, { force: true }); });
  for (let i = 0; i < 80 && !galat; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return { url };
    await jeda(500);
  }
  anak.kill();
  throw new Error('Remotion Studio tidak bisa dibuka. Pakai video preview dari buka_preview saja.', { cause: galat });
}
