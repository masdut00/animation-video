// Pekerjaan berat (suara, render, gambar contoh, aset) di proses terpisah: satu pekerjaan sekaligus per cerita.
// Bagian atas dipakai server, bagian bawah adalah pekerjanya.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bacaJson, folderEpisode, tulisJson } from './series.mjs';

export const PEKERJA = fileURLToPath(import.meta.url);
export const dijalankanLangsung = (url) => !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

const DENYUT = 2000, BASI = 60_000;
const ALAT_ULANG = { suara: 'buat_suara', preview: 'buka_preview', render: 'render_episode' };
const fileKunci = (folder) => join(folder, 'kerja.lock');
const folderTugas = (folder, ep) => join(folderEpisode(folder, ep), 'tugas');

// ---------- kunci ----------
// Isi kunci bila pemegangnya masih hidup, selain itu null. Denyut ikut diperiksa karena nomor proses bisa dipakai ulang.
export function sedangJalan(folder) {
  let isi;
  try {
    if (Date.now() - statSync(fileKunci(folder)).mtimeMs > BASI) return null;
    isi = JSON.parse(readFileSync(fileKunci(folder), 'utf8'));
  } catch (e) {
    return e.code === 'ENOENT' ? null : {}; // sedang ditulis
  }
  try { process.kill(isi.pid, 0); } catch (e) { if (e.code !== 'EPERM') return null; }
  return isi;
}
function lepas(folder, id) {
  try { if (JSON.parse(readFileSync(fileKunci(folder), 'utf8')).id === id) rmSync(fileKunci(folder), { force: true }); } catch { /* sudah dilepas */ }
}

// ---------- sisi server ----------
function luncurkan(pekerja, pesan) {
  // stdout pekerja masuk ke stderr: stdout server hanya untuk JSON-RPC
  const anak = spawn(process.execPath, [pekerja], { stdio: ['ignore', 2, 2, 'ipc'], windowsHide: true });
  const janji = new Promise((selesai, gagal) => {
    anak.on('error', gagal);
    anak.on('message', ({ hasil, galat }) => (galat ? gagal(new Error(galat)) : selesai(hasil)));
    anak.on('exit', () => gagal(new Error('Pekerjaan berhenti mendadak. Coba panggil lagi.')));
  });
  janji.catch(() => {});
  anak.send(pesan, () => {});
  return { anak, janji };
}

let studio;
// Satu halaman Studio per server, tanpa kunci: ia hanya membaca dan tetap terbuka sampai server berhenti.
export function bukaStudio(folder, pekerja, data) {
  if (studio?.connected) studio.disconnect();
  const { anak, janji } = luncurkan(pekerja, { folder, jenis: 'studio', data });
  studio = anak;
  return janji;
}

// `tugas` = { id, jenis, ep } dicatat di disk; tanpa `ep` hasilnya hanya dikembalikan lewat janji.
export function kerjakan(folder, pekerja, { jenis, ep, data }) {
  if (sedangJalan(folder)) throw Object.assign(new Error('Pekerjaan lain masih berjalan. Tunggu sampai selesai.'), { sibuk: true });
  const id = `${jenis}${ep ? `-ep${ep}` : ''}-${Date.now().toString(36)}`;
  mkdirSync(folder, { recursive: true });
  // shortcut: dua server yang mulai pada milidetik yang sama bisa lolos berdua; ganti dengan kunci sistem bila satu cerita dipakai banyak agent
  rmSync(fileKunci(folder), { force: true });
  writeFileSync(fileKunci(folder), JSON.stringify({ pid: process.pid, id, jenis, ep }), { flag: 'wx' });
  let mulai;
  try {
    if (ep) tulisJson(join(folderTugas(folder, ep), `${id}.json`), { id, jenis, ep, status: 'jalan', persen: 0, mulai: new Date().toISOString() });
    mulai = luncurkan(pekerja, { folder, id, jenis, ep, data });
    tulisJson(fileKunci(folder), { pid: mulai.anak.pid ?? process.pid, id, jenis, ep });
  } catch (e) {
    mulai?.anak.kill();
    lepas(folder, id);
    throw e;
  }
  const janji = mulai.janji.finally(() => lepas(folder, id));
  janji.catch(() => {});
  return { id, janji };
}

// Status satu tugas; tanpa id, tugas yang terakhir dimulai pada episode itu.
export function bacaTugas(folder, id, ep) {
  const nomor = id === undefined ? ep : Number(id.match(/^(?:suara|preview|render)-ep(\d{1,6})-[a-z0-9]+$/)?.[1]);
  if (!nomor) return null;
  const dir = folderTugas(folder, nomor);
  const baca = (nama) => {
    for (let coba = 1; ; coba++) {
      try { return bacaJson(join(dir, nama)); } catch (e) {
        // Windows: file bisa tertutup sesaat selama pekerja menggantinya
        if (coba >= 4) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * coba);
      }
    }
  };
  let nama = `${id}.json`;
  if (id === undefined) {
    let semua = [];
    try { semua = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [baca(f)?.mulai ?? '', f]); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (!semua.length) return null;
    nama = semua.sort().at(-1)[1];
  }
  let t = baca(nama);
  if (t?.status !== 'jalan' || sedangJalan(folder)?.id === t.id) return t;
  // pekerja menulis status akhir sebelum melepas kunci, jadi dibaca sekali lagi
  t = baca(nama);
  return t.status !== 'jalan' ? t : { ...t, status: 'gagal', pesan: `Tugas terputus di tengah jalan (server atau komputer berhenti). Panggil ${ALAT_ULANG[t.jenis]} lagi.` };
}

// ---------- sisi pekerja ----------
const MESIN = {
  makeVoice: async (...a) => (await import('./voice.mjs')).makeVoice(...a),
  renderEpisode: async (a) => (await import('./render.mjs')).renderEpisode(a),
  renderStill: async (a) => (await import('./render.mjs')).renderStill(a),
  bukaStudio: async (a) => (await import('./render.mjs')).bukaStudio(a),
  aset: () => import('./assets.mjs'),
};

const KERJA = {
  suara: async (mesin, { folder, ep }, { maju, signal }) => {
    const h = await mesin.makeVoice(folder, ep, { signal, onProgress: ({ selesai, total }) => maju(selesai / total) });
    if (h.kurang.length) throw Object.assign(new Error(h.sebab ?? 'Sebagian suara belum jadi. Panggil buat_suara lagi.'), { hasil: h });
    return h;
  },
  preview: async (mesin, { data }, { maju, signal }) => {
    const h = await mesin.renderEpisode({ ...data, mutu: 'preview', onProgress: maju, signal });
    // naskah atau gaya yang berubah selama render harus terlihat lebih baru daripada preview ini
    utimesSync(data.out, new Date(data.disusun), new Date(data.disusun));
    return h;
  },
  render: (mesin, { data }, { maju, signal }) => mesin.renderEpisode({ ...data, mutu: 'final', onProgress: maju, signal }),
  gambar: (mesin, { data }) => mesin.renderStill(data),
  studio: (mesin, { data }, { signal }) => mesin.bukaStudio({ ...data, signal }),
  'aset-ajukan': async (mesin, { data }) => (await mesin.aset()).submitAsset(data),
  'aset-setuju': async (mesin, { data }) => (await mesin.aset()).approveAsset(data),
};

// `ganti` hanya diisi pekerja tiruan di test
export async function pekerja(ganti = {}) {
  const batal = new AbortController();
  // server mati dengan cara apa pun memutus IPC; suara berbayar dan render harus ikut berhenti
  process.once('disconnect', () => {
    batal.abort();
    setTimeout(() => process.exit(1), 10_000).unref();
  });
  const [t] = await once(process, 'message');
  const { folder, id, jenis, ep } = t;
  const denyut = jenis !== 'studio' && setInterval(() => { try { utimesSync(fileKunci(folder), new Date(), new Date()); } catch { /* dicoba lagi pada denyut berikutnya */ } }, DENYUT);
  const file = ep && join(folderTugas(folder, ep), `${id}.json`);
  let status = ep && bacaJson(file);
  const catat = (isi) => { if (ep) tulisJson(file, status = { ...status, ...isi }); };
  const maju = (p) => {
    const persen = Math.min(99, Math.floor(p * 100));
    if (ep && persen > status.persen) try { catat({ persen }); } catch { /* kemajuan yang gagal dicatat tidak menghentikan pekerjaan */ }
  };
  let balas;
  try {
    const hasil = await KERJA[jenis]({ ...MESIN, ...ganti }, t, { maju, signal: batal.signal });
    catat({ status: 'selesai', persen: 100, hasil });
    balas = { hasil: hasil ?? null };
  } catch (e) {
    console.error(e);
    const terputus = batal.signal.aborted && `Tugas terputus karena server berhenti. Panggil ${ALAT_ULANG[jenis]} lagi.`;
    balas = { galat: terputus || (e.message || String(e)) };
    try { catat({ status: 'gagal', pesan: balas.galat, ...(e.hasil && { hasil: e.hasil }) }); } catch (salah) { console.error(salah); }
  }
  clearInterval(denyut);
  lepas(folder, id);
  if (process.connected) await new Promise((r) => { process.send(balas, r); });
  if (jenis !== 'studio' || balas.galat) process.exit(0);
}

if (dijalankanLangsung(import.meta.url)) await pekerja();
