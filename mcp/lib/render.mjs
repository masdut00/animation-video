import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { availableParallelism } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, makeCancelSignal, renderFrames, renderMedia, renderStill as gambarDiam, selectComposition } from '@remotion/renderer';
import { tulisRegistri } from '../../library/registri.mjs';
import { LAJU, campurSuara } from './campur.mjs';
import { isiWav } from './wav.mjs';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const BUILD = join(AKAR, 'build');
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
// Dicampur sebelum jeda pertama: file yang hilang di tengah render tidak boleh menjatuhkan server.
async function sajikan(timeline, mediaDir) {
  const data = isiWav(campurSuara(timeline, mediaDir), LAJU, 2);
  const server = createServer((req, res) => { res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': data.length }).end(data); }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { timeline: { ...timeline, suara: `http://127.0.0.1:${server.address().port}/suara.wav` }, tutup: () => server.close() };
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
export async function ukurFrame({ timeline, frames, ...lain }) {
  const siap = await siapkan({ ...timeline, bunyi: [], musik: [], baris: [] }, () => {}, () => {});
  const ms = [];
  await renderFrames({
    ...siap, frames, outputDir: null, imageFormat: 'jpeg', concurrency: 1, muted: true, port: await portBebas(),
    onStart: () => {}, onFrameBuffer: () => {}, onFrameUpdate: (_n, _frame, lama) => ms.push(lama), ...lain,
  });
  return ms;
}

// Gambar satu saat, JPEG bila `out` berakhiran .jpg dan PNG untuk lainnya. Tidak memutar suara, jadi file di mediaDir boleh belum ada.
export async function renderStill({ timeline, detik, out, skala = 1 }) {
  const output = resolve(out);
  const siap = await siapkan(timeline, () => {}, () => {});
  mkdirSync(dirname(output), { recursive: true });
  await gambarDiam({ ...siap, output, frame: Math.min(timeline.frames - 1, Math.max(0, Math.round(detik * timeline.fps))), scale: skala, imageFormat: output.endsWith('.jpg') ? 'jpeg' : 'png', port: await portBebas() });
  return { file: output };
}
