// Naskah yang disetujui -> satu WAV per baris dialog, lewat engines/audio/scripts/generate_voice.py.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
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

// ---------- rencana ----------
function susun(folder, ep) {
  const serial = openSeries(folder);
  const dirEp = folderEpisode(folder, ep);
  const sb = serial && bacaJson(join(dirEp, 'storyboard.json'));
  if (!sb) throw new Error(`Naskah episode ${ep} belum ada. Simpan dulu dengan simpan_naskah.`);
  const catalog = loadCatalog();
  const tandaGaya = tabelTanda('DELIVERY_TAGS'), tandaEmosi = tabelTanda('EMOTION_TAGS');
  const dirSuara = join(dirEp, 'suara');
  const rekaman = bacaJson(join(dirSuara, 'rekaman.json')) ?? {};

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
    return [{
      id, adegan: adegan.id, karakter, emosi, gaya, rekam,
      tekanan: dialog.tekanan ?? [],
      huruf: [...tanda, dialog.teks].join(' ').length,
      perlu: !existsSync(join(dirSuara, `${id}.wav`)) || JSON.stringify(rekaman[id]) !== JSON.stringify(rekam),
    }];
  }));
  return { serial, dirSuara, rekaman, tokoh, baris };
}

// modelEnv = ELEVENLABS_MODEL_ID dari file .env, yang tidak terlihat di process.env
export function planVoice(folder, ep, modelEnv) {
  const { tokoh, baris } = susun(folder, ep);
  const perlu = baris.filter((b) => b.perlu);
  const perPenyedia = {};
  for (const b of perlu) {
    const p = (perPenyedia[b.rekam.penyedia] ??= { baris: 0, huruf: 0 });
    p.baris += 1;
    p.huruf += b.huruf;
  }
  const env = (process.env.ELEVENLABS_MODEL_ID ?? modelEnv)?.trim();
  return {
    baris: baris.map((b) => ({ id: b.id, karakter: b.karakter, nama: tokoh.get(b.karakter).nama, penyedia: b.rekam.penyedia, teks: b.rekam.teks, tanda: b.rekam.tanda, huruf: b.huruf, perlu: b.perlu })),
    perPenyedia,
    kurang: perlu.map((b) => b.id),
    huruf: perlu.reduce((n, b) => n + b.huruf, 0),
    peringatan: env && env !== modelBawaan('elevenlabs') ? [pesanModel(env)] : [],
  };
}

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
  return `Pembuatan suara gagal${jenis ? ` (${jenis})` : ''}. Jalankan buat_suara lagi; bila tetap gagal, coba "python engines/audio/scripts/inspect_provider.py" di folder proyek.`;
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
export async function makeVoice(folder, ep, { jalankan = spawnPython, onProgress, signal } = {}) {
  requireApproved(folder, 'naskah', ep);
  const { serial, dirSuara, rekaman, tokoh, baris } = susun(folder, ep);
  // pemeriksaan suara dilewati untuk episode tertutup, jadi tanpa ini rekamannya bisa ditimpa
  if (serial.episode.some((e) => e.ep === ep)) throw new Error(`Episode ${ep} sudah ditutup dan suaranya tidak dibuat ulang.`);
  const perlu = baris.filter((b) => b.perlu);
  const selesai = [];
  const peringatan = new Set();
  let sebab;

  // satu adegan dan satu penyedia per jalan, maksimal 10 baris
  const kelompok = Object.values(Object.groupBy(perlu, (b) => `${b.adegan} ${b.rekam.penyedia}`))
    .flatMap((g) => Array.from({ length: Math.ceil(g.length / MAKS_PER_JALAN) }, (_, i) => g.slice(i * MAKS_PER_JALAN, (i + 1) * MAKS_PER_JALAN)));

  if (perlu.length) mkdirSync(dirSuara, { recursive: true });
  const sementara = perlu.length ? mkdtempSync(join(tmpdir(), 'suara-')) : null;
  try {
    for (const [nomor, grup] of kelompok.entries()) {
      if (signal?.aborted) break;
      const { penyedia, model } = grup[0].rekam;
      const scene = `${serial.id}-ep${String(ep).padStart(3, '0')}-${grup[0].adegan}`;
      const dir = join(sementara, String(nomor));
      const dirProfil = join(dir, 'profil'), keluar = join(dir, 'wav');
      mkdirSync(dirProfil, { recursive: true });
      mkdirSync(keluar);
      const hasil = (b) => join(keluar, `${scene}_${b.id}_${b.karakter}.wav`);
      // Windows membatasi 260 huruf; gagal menulis sesudah dikirim berarti kredit hangus
      if (process.platform === 'win32' && grup.some((b) => Math.max(hasil(b).length + 6, join(dirSuara, `${b.id}.wav.tmp`).length) >= 260)) {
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
        dialogues: grup.map((b) => ({ turn_id: b.id, character_id: b.karakter, text: b.rekam.teks, emotion: b.emosi, delivery: b.gaya, emphasis_words: b.tekanan })),
      }));

      let gagalSimpan;
      // baris yang tidak bisa disimpan tetap dibayar, jadi mesin langsung dihentikan
      const henti = new AbortController();
      const terima = (teks) => {
        const env = teks.match(/^@@MODEL_ENV ([\w.-]+)$/)?.[1];
        if (env) peringatan.add(pesanModel(env));
        const b = grup.find((x) => teks === `@@SELESAI ${x.id}`);
        if (!b || gagalSimpan) return;
        try {
          readWav(hasil(b));
          const tujuan = join(dirSuara, `${b.id}.wav`);
          copyFileSync(hasil(b), `${tujuan}.tmp`);
          // salinan di Windows membawa waktu lama; preview lama harus terlihat basi
          utimesSync(`${tujuan}.tmp`, new Date(), new Date());
          ganti(`${tujuan}.tmp`, tujuan);
          // WAV dulu, catatan sesudahnya: putus di tengah hanya berarti baris itu dibuat ulang
          rekaman[b.id] = b.rekam;
          tulisJson(join(dirSuara, 'rekaman.json'), rekaman);
          selesai.push(b.id);
          onProgress?.({ id: b.id, selesai: selesai.length, total: perlu.length });
        } catch (e) {
          gagalSimpan = `Suara baris ${b.id} tidak bisa disimpan (${e.code ?? e.message}). Tutup program yang membuka file suara atau periksa ruang disk, lalu jalankan buat_suara lagi.`;
          henti.abort();
        }
      };
      const { kode, galat } = await jalankan([
        '--provider', penyedia, ...(penyedia === 'elevenlabs' ? ['--model', model] : []),
        '--input', input, '--profiles-dir', dirProfil, '--output-dir', keluar, '--no-qc',
      ], { signal: signal ? AbortSignal.any([signal, henti.signal]) : henti.signal, onLine: terima });

      if (gagalSimpan) sebab = gagalSimpan;
      else if (!signal?.aborted && (kode !== 0 || grup.some((b) => !selesai.includes(b.id)))) sebab = pesanGalat(galat);
      if (sebab) break;
    }
  } finally {
    if (sementara) rmSync(sementara, { recursive: true, force: true });
  }

  const kurang = perlu.map((b) => b.id).filter((id) => !selesai.includes(id));
  if (signal?.aborted && kurang.length) sebab ??= 'Pembuatan suara dibatalkan. Jalankan buat_suara lagi untuk melanjutkan.';
  return { selesai, kurang, ...(sebab && { sebab }), peringatan: [...peringatan] };
}
