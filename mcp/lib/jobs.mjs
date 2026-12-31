// Pekerjaan berat (suara, render, gambar contoh, aset) di proses terpisah, satu per satu per cerita: yang lain antre.
// Bagian atas dipakai server, bagian bawah adalah pekerjanya.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as jeda } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { bacaJson, folderEpisode, tulisJson } from './series.mjs';

export const PEKERJA = fileURLToPath(import.meta.url);
export const dijalankanLangsung = (url) => !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

const DENYUT = 2000, BASI = 60_000;
const ALAT_ULANG = { suara: 'buat_suara', preview: 'buka_preview', render: 'render_episode', aset: 'ajukan_aset', gambar: 'contoh_gambar', studio: 'buka_preview' };
const fileKunci = (folder) => join(folder, 'kerja.lock');
const folderTugas = (folder, ep) => join(folderEpisode(folder, ep), 'tugas');

// Denyut file ikut diperiksa karena nomor proses bisa dipakai ulang oleh program lain.
function hidup(pid, file) {
  try {
    if (Date.now() - statSync(file).mtimeMs > BASI) return false;
    process.kill(pid, 0);
    return true;
  } catch (e) { return e.code === 'EPERM'; }
}

// ---------- sisi server ----------
function luncurkan(pekerja, pesan, siap = () => {}) {
  // stdout pekerja masuk ke stderr: stdout server hanya untuk JSON-RPC
  const anak = spawn(process.execPath, [pekerja], { stdio: ['ignore', 2, 2, 'ipc'], windowsHide: true });
  const janji = new Promise((selesai, gagal) => {
    anak.on('error', gagal);
    anak.on('message', ({ hasil, galat }) => (galat ? gagal(new Error(galat)) : selesai(hasil)));
    anak.on('exit', () => gagal(new Error('Pekerjaan berhenti mendadak. Coba panggil lagi.')));
  });
  janji.catch(() => {});
  try { siap(anak.pid); } catch (e) {
    anak.kill();
    throw e;
  }
  anak.send(pesan, () => {});
  return { anak, janji };
}

// Dicatat di disk dan dipantau dengan bacaTugas. Mengembalikan id.
export function mulaiTugas(folder, pekerja, { jenis, ep, data }) {
  const id = `${jenis}-ep${ep}-${Date.now().toString(36)}`;
  luncurkan(pekerja, { folder, id, jenis, ep, data }, (pid) => tulisJson(join(folderTugas(folder, ep), `${id}.json`), {
    id, jenis, ep, ...(jenis === 'aset' && { aset: data }), pid, status: 'jalan', persen: 0, mulai: new Date().toISOString(),
  }));
  return id;
}

// Pekerjaan pendek: hasilnya langsung lewat janji, tanpa catatan di disk.
export function kerjakan(folder, pekerja, { jenis, data }) {
  mkdirSync(folder, { recursive: true });
  return luncurkan(pekerja, { folder, id: `${jenis}-${Date.now().toString(36)}`, jenis, data }).janji;
}

let studio;
// Satu halaman Studio per server, tanpa antre: ia hanya membaca dan tetap terbuka sampai server berhenti.
export function bukaStudio(folder, pekerja, data) {
  if (studio?.connected) studio.disconnect();
  const { anak, janji } = luncurkan(pekerja, { folder, jenis: 'studio', data });
  studio = anak;
  return janji;
}

export function bacaTugas(folder, id) {
  const ep = Number(id.match(/^(?:suara|preview|render|aset)-ep(\d{1,6})-[a-z0-9]+$/)?.[1]);
  if (!ep) return null;
  const file = join(folderTugas(folder, ep), `${id}.json`);
  const baca = () => {
    for (let coba = 1; ; coba++) {
      try { return bacaJson(file); } catch (e) {
        // Windows: file bisa tertutup sesaat selama pekerja menggantinya
        if (coba >= 4) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * coba);
      }
    }
  };
  let t = baca();
  if (t?.status !== 'jalan' || hidup(t.pid, file)) return t;
  // pekerja bisa selesai tepat di antara kedua pemeriksaan
  t = baca();
  return t.status !== 'jalan' ? t : { ...t, status: 'gagal', antre: undefined, pesan: `Tugas terputus di tengah jalan (server atau komputer berhenti). Panggil ${ALAT_ULANG[t.jenis]} lagi.` };
}

// Semua tugas satu episode, yang terakhir dimulai di urutan akhir.
export function semuaTugas(folder, ep) {
  let isi;
  try { isi = readdirSync(folderTugas(folder, ep)); } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  return isi.filter((f) => f.endsWith('.json')).map((f) => bacaTugas(folder, f.slice(0, -5))).filter(Boolean).sort((a, b) => (a.mulai < b.mulai ? -1 : 1));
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
  suara: async (mesin, { folder, ep, data }, { maju, signal }) => {
    const { planVoice } = await import('./voice.mjs');
    // naskah bisa berganti selama antre; pemilik hanya menyetujui biaya yang ia dengar
    if (planVoice(folder, ep).huruf > data.huruf) throw new Error('Naskah berubah selama menunggu giliran, jadi biayanya berbeda. Belum ada yang direkam. Panggil buat_suara lagi untuk melihat rencana baru.');
    const h = await mesin.makeVoice(folder, ep, { signal, onProgress: ({ selesai, total }) => maju(selesai / total) });
    if (h.kurang.length) throw Object.assign(new Error(h.sebab ?? 'Sebagian suara belum jadi. Panggil buat_suara lagi.'), { hasil: h });
    return h;
  },
  preview: async (mesin, { data: { disusun, ...data } }, { maju, signal }) => {
    const h = await mesin.renderEpisode({ ...data, mutu: 'preview', onProgress: maju, signal });
    // naskah atau gaya yang berubah selama render harus terlihat lebih baru daripada preview ini
    utimesSync(data.out, new Date(disusun), new Date(disusun));
    return h;
  },
  render: (mesin, { data }, { maju, signal }) => mesin.renderEpisode({ ...data, mutu: 'final', onProgress: maju, signal }),
  aset: async (mesin, { data }) => {
    const { ok, kesalahan, contoh } = await (await mesin.aset()).submitAsset(data);
    if (!ok) throw Object.assign(new Error('Aset ditolak. Perbaiki bagian di "hasil.kesalahan", lalu panggil ajukan_aset lagi.'), { hasil: { kesalahan } });
    return { file: contoh };
  },
  'aset-setuju': async (mesin, { data }) => (await mesin.aset()).approveAsset(data),
  gambar: (mesin, { data }) => mesin.renderStill(data),
  studio: (mesin, { data }, { signal }) => mesin.bukaStudio({ ...data, signal }),
};

const isiKunci = (folder) => { try { return JSON.parse(readFileSync(fileKunci(folder), 'utf8')); } catch { return null; } };
// Menunggu sampai tidak ada pekerjaan lain, juga milik server lain di cerita yang sama.
// shortcut: urutan antre tidak dijamin; pakai nomor urut bila lebih dari dua pekerjaan sering menunggu
async function ambilKunci(folder, id, signal, sedangAntre) {
  for (let aneh = 0; ; await jeda(300)) {
    signal.throwIfAborted();
    try {
      writeFileSync(fileKunci(folder), JSON.stringify({ pid: process.pid, id }), { flag: 'wx' });
      // dua penunggu yang bersamaan membuang kunci basi bisa saling menghapus, jadi kepemilikan dicek lagi
      await jeda(100);
      if (isiKunci(folder)?.id === id) return;
    } catch (e) {
      // Windows: EPERM sesaat selama kunci lama dihapus
      if (e.code !== 'EEXIST' && ++aneh > 20) throw e;
    }
    sedangAntre();
    const isi = isiKunci(folder);
    // isi kosong = pemiliknya sedang menulis, kecuali sudah lama
    if (!hidup(isi?.pid ?? process.pid, fileKunci(folder))) rmSync(fileKunci(folder), { force: true });
  }
}

// `ganti` hanya diisi pekerja tiruan di test
export async function pekerja(ganti = {}) {
  const batal = new AbortController();
  // server mati dengan cara apa pun memutus IPC; suara berbayar dan render harus ikut berhenti
  process.once('disconnect', () => {
    batal.abort();
    setTimeout(() => process.exit(1), 10_000).unref();
  });
  const [t] = await once(process, 'message');
  const { folder, id, jenis, ep } = t, { signal } = batal;
  const file = ep && join(folderTugas(folder, ep), `${id}.json`);
  let status = ep && bacaJson(file), punyaKunci = false;
  const catat = (isi) => { if (ep) tulisJson(file, status = { ...status, ...isi }); };
  // kemajuan yang gagal dicatat tidak menghentikan pekerjaan
  const coba = (f) => { try { f(); } catch { /* dicoba lagi pada denyut atau kemajuan berikutnya */ } };
  const maju = (p) => {
    const persen = Math.min(99, Math.floor(p * 100));
    if (ep && persen > status.persen) coba(() => catat({ persen }));
  };
  const denyut = setInterval(() => {
    for (const f of [file, punyaKunci && fileKunci(folder)].filter(Boolean)) coba(() => utimesSync(f, new Date(), new Date()));
  }, DENYUT);
  let balas;
  try {
    if (jenis !== 'studio') {
      await ambilKunci(folder, id, signal, () => { if (ep && !status.antre) coba(() => catat({ antre: true, pesan: 'Menunggu giliran: pekerjaan lain masih berjalan.' })); });
      punyaKunci = true;
      if (ep && status.antre) catat({ antre: undefined, pesan: undefined });
    }
    const hasil = await KERJA[jenis]({ ...MESIN, ...ganti }, t, { maju, signal });
    catat({ status: 'selesai', persen: 100, hasil });
    balas = { hasil: hasil ?? null };
  } catch (e) {
    console.error(e);
    const sebab = String(e.message || e);
    // pesan pustaka render berbahasa Inggris dan bisa sangat panjang; yang lain sudah punya pesan sendiri
    const jelas = e.hasil || ['suara', 'aset-setuju'].includes(jenis) ? sebab : `Pekerjaan gagal: ${sebab.split('\n')[0]} Panggil ${ALAT_ULANG[jenis]} sekali lagi; bila gagal lagi, sampaikan pesan ini ke pemilik.`;
    balas = { galat: signal.aborted ? `Tugas terputus karena server berhenti. Panggil ${ALAT_ULANG[jenis] ?? 'alat yang sama'} lagi.` : jelas };
    try { catat({ status: 'gagal', antre: undefined, pesan: balas.galat, ...(e.hasil && { hasil: e.hasil }) }); } catch (salah) { console.error(salah); }
  }
  clearInterval(denyut);
  if (punyaKunci && isiKunci(folder)?.id === id) coba(() => rmSync(fileKunci(folder), { force: true }));
  if (process.connected) await new Promise((r) => { process.send(balas, r); });
  if (jenis !== 'studio' || balas.galat) process.exit(0);
}

if (dijalankanLangsung(import.meta.url)) await pekerja();
