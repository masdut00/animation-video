// Naskah yang disetujui -> satu WAV per baris dialog, lewat engines/audio/scripts/generate_voice.py.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { loadCatalog } from '../../library/catalog.mjs';
import { bacaJson, folderEpisode, namaTokoh, openSeries, requireApproved, suaraTokoh, tulisJson } from './series.mjs';
import { idBaris } from './timeline.mjs';
import { readWav } from './wav.mjs';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
export const PYTHON = join(AKAR, '.venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
const SKRIP = join(AKAR, 'engines/audio/scripts/generate_voice.py');
const MAKS_PER_JALAN = 10;
const PASANG = 'Jalankan di folder proyek: "py -m venv .venv" (selain Windows: "python3 -m venv .venv"), lalu "python -m pip install -r requirements.txt" memakai python di dalam .venv.';

const bacaTeks = (path) => readFileSync(join(AKAR, path), 'utf8');
const modelBawaan = (penyedia) => bacaTeks('config/voice_config.yaml').match(new RegExp(`^  ${penyedia}:[\\s\\S]*?^    default_model:\\s*([\\w.-]+)`, 'm'))[1];
// tabel tanda dibaca dari mesin suara supaya catatan rekaman sama dengan yang benar-benar dikirim
const tabelTanda = (nama) => {
  const blok = bacaTeks('engines/audio/voice_engine/voice_director.py').match(new RegExp(`^${nama} = \\{([\\s\\S]*?)^\\}`, 'm'))[1];
  return Object.fromEntries([...blok.matchAll(/"(\w+)":\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]));
};
const pesanModel = (model) => `ELEVENLABS_MODEL_ID di komputer ini berisi "${model}". Suara tetap dibuat dengan ${modelBawaan('elevenlabs')}. Ubah nilainya di file .env agar sama.`;

// ---------- folder mesin ----------
// Mesin suara menulis ke suara/.mesin, jadi audio yang sudah dibayar selamat walau proses ini mati.
const folderMesin = (dirSuara) => join(dirSuara, '.mesin');
const hasilMesin = (dirSuara, b) => join(folderMesin(dirSuara), `${b.id}_${b.karakter}`);
// dipakai hanya bila dibuat untuk permintaan yang sama persis dan WAV-nya utuh
function menunggu(dirSuara, b) {
  const dasar = hasilMesin(dirSuara, b);
  try {
    const meta = JSON.parse(readFileSync(`${dasar}.meta.json`, 'utf8'));
    if (JSON.stringify(meta.catatan) !== JSON.stringify(b.rekam)) return false;
    if (meta.audio_sha256 !== createHash('sha256').update(readFileSync(`${dasar}.wav`)).digest('hex')) return false;
    readWav(`${dasar}.wav`);
    return true;
  } catch { return false; }
}
// sisa pemasangan sebelumnya, bukan rekaman baru
function samaDenganTerpasang(dirSuara, b) {
  try { return readFileSync(`${hasilMesin(dirSuara, b)}.wav`).equals(readFileSync(join(dirSuara, `${b.id}.wav`))); } catch { return false; }
}
// buang berkas yang tidak akan pernah dipakai: sisa baris yang sudah hilang dari naskah dan file .tmp
function bersihkan(dirSuara, baris) {
  const isi = (dir) => (existsSync(dir) ? readdirSync(dir) : []);
  const buang = (path) => { try { rmSync(path, { force: true }); } catch { /* dicoba lagi lain kali */ } };
  for (const f of isi(dirSuara).filter((n) => n.endsWith('.tmp'))) buang(join(dirSuara, f));
  for (const f of isi(folderMesin(dirSuara)).filter((n) => !baris.some((b) => n.startsWith(`${b.id}_`)))) buang(join(folderMesin(dirSuara), f));
}
function pasang(dirSuara, rekaman, b) {
  const tujuan = join(dirSuara, `${b.id}.wav`), catatan = join(dirSuara, 'rekaman.json');
  const lama = rekaman[b.id];
  // catatan lama dihapus sebelum WAV diganti: audio baru tidak boleh tercatat sebagai yang lama
  try {
    if (lama) {
      delete rekaman[b.id];
      tulisJson(catatan, rekaman);
    }
    copyFileSync(`${hasilMesin(dirSuara, b)}.wav`, `${tujuan}.tmp`);
    // salinan di Windows membawa waktu lama; preview lama harus terlihat basi
    utimesSync(`${tujuan}.tmp`, new Date(), new Date());
    ganti(`${tujuan}.tmp`, tujuan);
  } catch (e) {
    // WAV lama tidak tersentuh, jadi catatannya dikembalikan
    if (lama) {
      rekaman[b.id] = lama;
      try { tulisJson(catatan, rekaman); } catch { /* galat pertama yang dilaporkan */ }
    }
    throw e;
  } finally {
    rmSync(`${tujuan}.tmp`, { force: true });
  }
  rekaman[b.id] = b.rekam;
  tulisJson(catatan, rekaman);
  try {
    const mesin = folderMesin(dirSuara);
    for (const f of readdirSync(mesin).filter((n) => n.startsWith(`${b.id}_`))) rmSync(join(mesin, f), { force: true });
  } catch { /* sisanya tertimpa saat baris ini direkam lagi */ }
}

// ---------- rencana ----------
// ulang = id baris yang direkam lagi walau tidak berubah
function susun(folder, ep, ulang = []) {
  const serial = openSeries(folder);
  const dirEp = folderEpisode(folder, ep);
  const sb = serial && bacaJson(join(dirEp, 'storyboard.json'));
  if (!sb) throw new Error(`Naskah episode ${ep} belum ada. Simpan dulu dengan simpan_naskah.`);
  const catalog = loadCatalog();
  const tandaGaya = tabelTanda('DELIVERY_TAGS'), tandaEmosi = tabelTanda('EMOTION_TAGS');
  const dirSuara = join(dirEp, 'suara');
  const rekaman = bacaJson(join(dirSuara, 'rekaman.json')) ?? {};
  const tutup = serial.episode.some((e) => e.ep === ep);

  const tokoh = new Map();
  const siapkan = (id) => {
    const suara = suaraTokoh(serial, id, catalog);
    const dasar = catalog.karakter.get(id) ?? catalog.karakter.get(serial.pemain_khusus.find((p) => p.id === id)?.dasar);
    const penyedia = suara?.penyedia ?? 'elevenlabs';
    const namaProfil = suara?.profil ?? dasar?.suara_bawaan?.profil;
    const nama = namaTokoh(serial, id, catalog);
    const tolak = (sebab) => new Error(`Suara ${nama} ${sebab} Perbaiki dengan atur_pemain.`);
    if (!suara || !['elevenlabs', 'gemini'].includes(penyedia)) throw tolak('belum diatur atau penyedianya tidak dikenal.');
    // profil berasal dari isian bebas dan dipakai sebagai nama file
    if (!/^[a-z0-9_-]+$/.test(namaProfil)) throw tolak(`memakai nama profil yang tidak sah ("${namaProfil}").`);
    let profil;
    try { profil = JSON.parse(bacaTeks(`engines/audio/voice_profiles/characters/${namaProfil}.json`)); } catch { throw tolak(`memakai profil "${namaProfil}" yang tidak ada atau rusak.`); }
    const setelan = profil.provider_overrides?.[penyedia] ?? {};
    const kunci = penyedia === 'gemini' ? 'voice_name' : 'voice_id';
    const voiceId = typeof suara === 'string' ? suara
      : setelan[kunci] ?? (penyedia === 'gemini' ? profil.voice_name : profil.provider === penyedia && profil.provider_voice_id);
    if (!voiceId) throw tolak(`belum punya ${kunci} ${penyedia} di profil "${namaProfil}".`);
    return {
      nama, penyedia, voiceId, dasar,
      model: modelBawaan(penyedia),
      // eleven_v4 hanya menerima dua setelan ini; nilai bawaannya sama dengan di penyedia Python
      setelan: penyedia === 'elevenlabs' ? { stability: setelan.stability ?? 0.5, similarity_boost: setelan.similarity_boost ?? 0.75 } : setelan,
      profil: {
        ...profil, character_id: id, display_name: nama, provider: penyedia, provider_voice_id: voiceId,
        ...(penyedia === 'gemini' && { voice_name: voiceId }),
        provider_overrides: { ...profil.provider_overrides, [penyedia]: { ...setelan, [kunci]: voiceId } },
      },
    };
  };

  const baris = sb.adegan.flatMap((adegan) => adegan.shot.flatMap(({ dialog }, i) => {
    if (!dialog) return [];
    const { karakter } = dialog;
    if (!tokoh.has(karakter)) tokoh.set(karakter, siapkan(karakter));
    const t = tokoh.get(karakter);
    const id = idBaris(adegan.id, i);
    const emosi = dialog.emosi ?? t.dasar.emosi;
    const gaya = dialog.gaya ?? t.profil.default_delivery;
    const tanda = t.penyedia === 'elevenlabs' ? [...new Set([tandaGaya[gaya], tandaEmosi[emosi]].filter(Boolean))] : [];
    const rekam = { penyedia: t.penyedia, suara: t.voiceId, model: t.model, setelan: t.setelan, teks: dialog.teks, tanda, ...(t.penyedia === 'gemini' && { emosi, gaya }) };
    const diulang = ulang.includes(id);
    const perlu = !tutup && (diulang || !existsSync(join(dirSuara, `${id}.wav`)) || JSON.stringify(rekaman[id]) !== JSON.stringify(rekam));
    const b = {
      perlu,
      id, adegan: adegan.id, karakter, emosi, gaya, rekam,
      tekanan: dialog.tekanan ?? [],
      huruf: [...tanda, dialog.teks].join(' ').length,
    };
    b.tunggu = perlu && menunggu(dirSuara, b) && !(diulang && samaDenganTerpasang(dirSuara, b));
    return [b];
  }));
  const asing = ulang.find((id) => !baris.some((b) => b.id === id));
  if (asing !== undefined) throw Object.assign(new Error(`Baris "${asing}" tidak ada di naskah. Pilihan: ${baris.map((b) => b.id).join(', ')}.`), { ulang: true });
  return { serial, tutup, dirSuara, rekaman, tokoh, baris };
}

// modelEnv = ELEVENLABS_MODEL_ID dari file .env, yang tidak terlihat di process.env
export function planVoice(folder, ep, { modelEnv, ulang } = {}) {
  const { tokoh, baris } = susun(folder, ep, ulang);
  const perlu = baris.filter((b) => b.perlu);
  const perPenyedia = {};
  // yang menunggu dipasang sudah dibayar, jadi tidak masuk hitungan biaya
  const kirim = perlu.filter((b) => !b.tunggu);
  for (const b of kirim) {
    const p = (perPenyedia[b.rekam.penyedia] ??= { baris: 0, huruf: 0 });
    p.baris += 1;
    p.huruf += b.huruf;
  }
  const env = (process.env.ELEVENLABS_MODEL_ID ?? modelEnv)?.trim();
  return {
    baris: baris.map((b) => ({ id: b.id, karakter: b.karakter, nama: tokoh.get(b.karakter).nama, penyedia: b.rekam.penyedia, teks: b.rekam.teks, tanda: b.rekam.tanda, huruf: b.huruf, perlu: b.perlu })),
    perPenyedia,
    kurang: perlu.map((b) => b.id),
    huruf: kirim.reduce((n, b) => n + b.huruf, 0),
    peringatan: env && env !== modelBawaan('elevenlabs') ? [pesanModel(env)] : [],
  };
}

// ---------- konfirmasi rekam ulang ----------
// Baris di `ulang` selalu dihitung perlu, jadi jumlah huruf saja tidak membuktikan persetujuan baru:
// rencana dicatat saat ditunjukkan ke pemilik dan dihapus sebelum kredit dipakai.
const fileRencana = (folder, ep) => join(folderEpisode(folder, ep), 'rencana-ulang.json');
export const catatRencana = (folder, ep, { kurang, huruf }) => tulisJson(fileRencana(folder, ep), { kurang, huruf });
export function rencanaAda(folder, ep, { kurang, huruf }) {
  try { return isDeepStrictEqual(bacaJson(fileRencana(folder, ep)), { kurang, huruf }); } catch { return false; }
}
// gagal menghapus berarti melempar galat, jadi tidak ada yang direkam
export const pakaiRencana = (folder, ep) => rmSync(fileRencana(folder, ep));

// ---------- menjalankan Python ----------
export function spawnPython(args, { signal, onLine = () => {}, python = PYTHON, skrip = SKRIP } = {}) {
  return new Promise((selesai, gagal) => {
    if (!existsSync(python)) return gagal(new Error(`Python untuk mesin suara belum terpasang. ${PASANG}`));
    const anak = spawn(python, skrip ? [skrip, ...args] : args, { cwd: AKAR, signal, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    let galat = '';
    anak.stderr.setEncoding('utf8').on('data', (d) => { galat = (galat + d).slice(-20000); });
    createInterface({ input: anak.stdout }).on('line', onLine);
    // pembatalan bukan kegagalan: ditunggu sampai proses benar-benar berhenti
    anak.on('error', (e) => { if (e.name !== 'AbortError') gagal(new Error(`Python tidak bisa dijalankan (${e.code}). ${PASANG}`)); });
    anak.on('close', (kode) => selesai({ kode, galat }));
  });
}

// Pesan asli tidak pernah diteruskan: bisa memuat potongan kunci API.
function pesanGalat(galat) {
  const mulai = [...galat.matchAll(/^[\w.]*(?:Error|Exception)\b/gm)].at(-1);
  // header HTTP berisi angka acak yang bisa terbaca sebagai kode status
  const isi = (mulai ? galat.slice(mulai.index) : galat).replace(/headers: \{[^}]*\}/g, '');
  const kenal = [
    [/missing_permissions|missing the permission/i, 'Kunci API ElevenLabs tidak punya izin untuk membuat suara. Aktifkan izin "Text to Speech" pada kunci itu di situs ElevenLabs, lalu jalankan buat_suara lagi.'],
    [/quota|credit|429|rate.?limit/i, 'Kuota atau kredit ElevenLabs habis. Tambah kredit atau tunggu kuota diperbarui, lalu jalankan buat_suara lagi (hanya sisanya yang dibuat).'],
    [/invalid_api_key|AuthenticationError|unauthorized|status_code: 40[13]/i, 'Kunci API ditolak atau belum diisi. Isi kunci yang benar di file .env (jangan kirim lewat chat), lalu jalankan buat_suara lagi.'],
    [/voice_not_found|voice.{0,40}not.found|ModelUnavailableError|belum punya voice_id/i, 'Suara atau model tidak tersedia di akun ini. Pilih suara yang ada di akun dengan atur_pemain, lalu jalankan buat_suara lagi.'],
    [/getaddrinfo|ConnectError|ConnectionError|Connection refused|timed? ?out|network|SSL/i, 'Tidak bisa terhubung ke layanan suara. Periksa sambungan internet, lalu jalankan buat_suara lagi.'],
    [/ModuleNotFoundError|SDK is not installed/i, `Paket Python untuk mesin suara belum lengkap. ${PASANG}`],
  ].find(([pola]) => pola.test(isi));
  if (kenal) return kenal[1];
  const jenis = mulai?.[0].split('.').at(-1);
  return `Pembuatan suara gagal${jenis ? ` (${jenis})` : ''}. Untuk memeriksa sebabnya: "python engines/audio/scripts/inspect_provider.py" di folder proyek.`;
}

// Windows: antivirus atau pemutar memegang file sebentar
function ganti(dari, ke) {
  for (let coba = 1; ; coba++) {
    try { renameSync(dari, ke); return; } catch (e) {
      if (coba >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * coba);
    }
  }
}

// ---------- membuat suara ----------
export async function makeVoice(folder, ep, { jalankan = spawnPython, onProgress, signal, ulang } = {}) {
  requireApproved(folder, 'naskah', ep);
  const { serial, tutup, dirSuara, rekaman, tokoh, baris } = susun(folder, ep, ulang);
  // pemeriksaan suara dilewati untuk episode tertutup, jadi tanpa ini rekamannya bisa ditimpa
  if (tutup) throw new Error(`Episode ${ep} sudah ditutup dan suaranya tidak dibuat ulang.`);
  const perlu = baris.filter((b) => b.perlu);
  const selesai = [];
  const peringatan = new Set();
  let sebab;

  // memasang satu baris dari folder mesin; mengembalikan pesan bila gagal
  const simpan = (b) => {
    try {
      pasang(dirSuara, rekaman, b);
    } catch (e) {
      return `Suara baris ${b.id} tidak bisa disimpan (${e.code ?? e.message}). Tutup program yang membuka file suara atau periksa ruang disk, lalu jalankan buat_suara lagi.`;
    }
    selesai.push(b.id);
    try { onProgress?.({ id: b.id, selesai: selesai.length, total: perlu.length }); } catch { /* tampilan kemajuan tidak boleh mengganggu penyimpanan */ }
  };
  const belum = (b) => !selesai.includes(b.id);
  for (const b of perlu.filter((x) => x.tunggu)) sebab = simpan(b) ?? sebab;

  // satu adegan dan satu penyedia per jalan, maksimal 10 baris
  const kelompok = sebab ? [] : Object.values(Object.groupBy(perlu.filter((b) => !b.tunggu), (b) => `${b.adegan} ${b.rekam.penyedia}`))
    .flatMap((g) => Array.from({ length: Math.ceil(g.length / MAKS_PER_JALAN) }, (_, i) => g.slice(i * MAKS_PER_JALAN, (i + 1) * MAKS_PER_JALAN)));

  bersihkan(dirSuara, baris);
  // tanpa ini sisa lama bisa dipasang sebagai hasil rekaman yang gagal
  if (ulang) for (const b of perlu.filter((x) => !x.tunggu)) rmSync(`${hasilMesin(dirSuara, b)}.meta.json`, { force: true });
  if (perlu.length) mkdirSync(dirSuara, { recursive: true });
  const sementara = perlu.length ? mkdtempSync(join(tmpdir(), 'suara-')) : null;
  try {
    for (const [nomor, grup] of kelompok.entries()) {
      if (signal?.aborted) break;
      const { penyedia, model } = grup[0].rekam;
      const scene = `${serial.id}-ep${String(ep).padStart(3, '0')}-${grup[0].adegan}`;
      const dir = join(sementara, String(nomor));
      const dirProfil = join(dir, 'profil'), keluar = folderMesin(dirSuara);
      mkdirSync(dirProfil, { recursive: true });
      mkdirSync(keluar, { recursive: true });
      // Windows membatasi 260 huruf; gagal menulis sesudah dikirim berarti kredit hangus
      if (process.platform === 'win32' && grup.some((b) => Math.max(`${hasilMesin(dirSuara, b)}.meta.json`.length, join(dirSuara, 'rekaman.json').length + 42) >= 260)) {
        throw new Error('Path file suara terlalu panjang untuk Windows. Pindahkan folder cerita ke lokasi yang lebih pendek.');
      }
      for (const id of new Set(grup.map((b) => b.karakter))) {
        writeFileSync(join(dirProfil, `${serial.id}__${id}.json`), JSON.stringify(tokoh.get(id).profil));
      }
      const input = join(dir, 'dialog.json');
      writeFileSync(input, JSON.stringify({
        scene_id: scene,
        episode_id: `${serial.id}-ep${String(ep).padStart(3, '0')}`,
        language: 'id-ID',
        dialogues: grup.map((b) => ({ turn_id: b.id, character_id: b.karakter, text: b.rekam.teks, emotion: b.emosi, delivery: b.gaya, emphasis_words: b.tekanan, catatan: b.rekam })),
      }));

      let gagalSimpan;
      // baris yang tidak bisa disimpan tetap dibayar, jadi mesin langsung dihentikan
      const henti = new AbortController();
      const terima = (teks) => {
        const env = teks.match(/^@@MODEL_ENV ([\w.-]+)$/)?.[1];
        if (env) peringatan.add(pesanModel(env));
        const b = grup.find((x) => teks === `@@SELESAI ${x.id}`);
        if (!b || !belum(b) || !menunggu(dirSuara, b)) return;
        const pesan = simpan(b);
        if (pesan) {
          gagalSimpan ??= pesan;
          henti.abort();
        }
      };
      const { kode, galat } = await jalankan([
        '--provider', penyedia, ...(penyedia === 'elevenlabs' ? ['--model', model] : []),
        '--input', input, '--profiles-dir', dirProfil, '--output-dir', keluar, '--no-qc', '--no-cache',
      ], { signal: signal ? AbortSignal.any([signal, henti.signal]) : henti.signal, onLine: terima });

      // yang sudah jadi tetapi belum diumumkan juga sudah dibayar
      for (const b of grup.filter(belum)) {
        if (menunggu(dirSuara, b)) gagalSimpan = simpan(b) ?? gagalSimpan;
      }
      if (grup.some(belum)) sebab = gagalSimpan ?? (signal?.aborted ? undefined : pesanGalat(galat));
      if (sebab) break;
    }
  } finally {
    if (sementara) rmSync(sementara, { recursive: true, force: true });
    // hanya terhapus bila tidak ada lagi audio yang menunggu dipasang
    try { rmdirSync(folderMesin(dirSuara)); } catch { /* masih terisi atau tidak pernah dibuat */ }
  }

  const kurang = perlu.map((b) => b.id).filter((id) => !selesai.includes(id));
  if (signal?.aborted && kurang.length) sebab ??= 'Pembuatan suara dibatalkan. Jalankan buat_suara lagi untuk melanjutkan.';
  return { selesai, kurang, ...(sebab && { sebab }), peringatan: [...peringatan] };
}
