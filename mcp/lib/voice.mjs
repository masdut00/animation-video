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
const sidik = (...isi) => isi.reduce((h, x) => h.update(x), createHash('sha256')).digest('hex');
const isiFolder = (dir) => (existsSync(dir) ? readdirSync(dir) : []);
// catatan hasil mesin sebagai teks, atau null bila WAV-nya tidak utuh
function bacaHasil(dasar) {
  try {
    const meta = JSON.parse(readFileSync(`${dasar}.meta.json`, 'utf8'));
    if (meta.audio_sha256 !== sidik(readFileSync(`${dasar}.wav`))) return null;
    readWav(`${dasar}.wav`);
    return JSON.stringify(meta.catatan);
  } catch { return null; }
}
// dipakai hanya bila dibuat untuk permintaan yang sama persis
const menunggu = (dirSuara, b) => bacaHasil(hasilMesin(dirSuara, b)) === b.kunci;

function salin(dari, ke) {
  try {
    copyFileSync(dari, `${ke}.tmp`);
    // salinan di Windows membawa waktu lama; preview lama harus terlihat basi
    utimesSync(`${ke}.tmp`, new Date(), new Date());
    ganti(`${ke}.tmp`, ke);
  } finally {
    rmSync(`${ke}.tmp`, { force: true });
  }
}
function pasang(dirSuara, rekaman, b, sumber, catat) {
  const lama = rekaman[b.id];
  // catatan lama dihapus sebelum WAV diganti: audio baru tidak boleh tercatat sebagai yang lama
  try {
    if (lama) {
      delete rekaman[b.id];
      catat();
    }
    salin(sumber, join(dirSuara, `${b.id}.wav`));
  } catch (e) {
    // WAV lama tidak tersentuh, jadi catatannya dikembalikan
    if (lama) {
      rekaman[b.id] = lama;
      try { catat(); } catch { /* galat pertama yang dilaporkan */ }
    }
    throw e;
  }
  rekaman[b.id] = b.rekam;
  catat();
  try {
    const mesin = folderMesin(dirSuara);
    for (const f of readdirSync(mesin).filter((n) => n.startsWith(`${b.id}_`))) rmSync(join(mesin, f), { force: true });
  } catch { /* sisanya tertimpa saat baris ini direkam lagi */ }
}

// ---------- rekaman yang sudah dibayar ----------
// rekaman.json: nama WAV -> isi yang dikirim ke mesin. Namanya id baris, "arsip-..." (pernah dipakai, tidak ada lagi di naskah),
// atau "baru-..." (sudah dibayar, belum pernah dipasang). pindah.json: id baris -> nama sumbernya, hanya ada selama pemindahan.
// shortcut: arsip tidak pernah dibuang (sekitar 200 KB per baris); beri batas bila folder cerita menjadi terlalu besar
const SIMPANAN = /^(arsip|baru)-[0-9a-f]{12}$/;
const filePindah = (dirSuara) => join(dirSuara, 'pindah.json');
const awalSidik = (kunci, file) => sidik(kunci, readFileSync(file)).slice(0, 12);

function semuaRekaman(dirSuara, rekaman, baris) {
  const hidup = bacaJson(filePindah(dirSuara)) ?? Object.fromEntries(Object.keys(rekaman).filter((n) => !SIMPANAN.test(n)).map((n) => [n, n]));
  const isi = (jenis, nama, id = nama) => ({ jenis, nama, id, adegan: id.replace(/-s\d+$/, ''), nomor: Number(id.match(/\d+$/)), file: join(dirSuara, `${nama}.wav`), kunci: JSON.stringify(rekaman[nama]) });
  const pakai = Object.entries(hidup).map(([id, nama]) => isi('pakai', nama, id)), adegan = [...new Set([...baris, ...pakai].map((t) => t.adegan))];
  // urut naskah: catatan versi lama tidak berurutan sesudah satu baris direkam ulang
  pakai.sort((a, b) => adegan.indexOf(a.adegan) - adegan.indexOf(b.adegan) || a.nomor - b.nomor);
  const sumber = new Set(Object.values(hidup));
  const lain = Object.keys(rekaman).filter((n) => !sumber.has(n) && !(n in hidup)).map((n) => isi(n.match(SIMPANAN)?.[1] ?? 'arsip', n));
  const sisa = isiFolder(folderMesin(dirSuara)).filter((n) => n.endsWith('.meta.json')).flatMap((n) => {
    const dasar = join(folderMesin(dirSuara), n.slice(0, -10)), kunci = bacaHasil(dasar);
    return kunci ? [{ jenis: 'baru', nama: null, id: n.slice(0, n.lastIndexOf('_')), file: `${dasar}.wav`, kunci }] : [];
  });
  return [...pakai, ...lain, ...sisa].filter((t) => t.kunci && existsSync(t.file));
}

// Mengisi b.ambil: rekaman yang isinya sama dengan yang akan dikirim untuk baris itu, di id mana pun ia sekarang.
function pilihRekaman(baris, semua) {
  const terpakai = new Set(), pakai = semua.filter((t) => t.jenis === 'pakai');
  const ambil = (b, t) => {
    b.ambil = t;
    terpakai.add(t);
  };
  // Baris yang sama persis bisa punya rekaman berbeda karena `ulang`. Yang tidak dipindah = rangkaian terpanjang yang urutannya
  // masih sama; bila ada beberapa, yang paling banyak mempertahankan id. Sisanya lewat id, tetangga, adegan, lalu urutan.
  // Yang tanpa pasangan dilewati supaya baris baru atau baris yang dibuang tidak menggeser tetangga.
  // shortcut: bila satu dari dua baris kembar yang bersebelahan dibuang, rekaman yang pertama dipertahankan; pakai id shot tetap bila ini mengganggu
  const x = baris.filter((b) => pakai.some((t) => t.kunci === b.kunci)), y = pakai.filter((t) => baris.some((b) => b.kunci === t.kunci));
  const rantai = [];
  let ujung;
  x.forEach((b, i) => y.forEach((t, j) => {
    if (b.kunci !== t.kunci) return;
    const lalu = rantai.reduce((p, m) => (m.i < i && m.j < j && m.nilai > (p?.nilai ?? 0) ? m : p), undefined);
    const mata = { b, t, i, j, lalu, nilai: (lalu?.nilai ?? 0) + 1000 + (b.id === t.id) };
    rantai.push(mata);
    if (!(ujung?.nilai >= mata.nilai)) ujung = mata;
  }));
  for (let m = ujung; m; m = m.lalu) ambil(m.b, m.t);
  const tetangga = (i, j) => [-1, 1].filter((d) => x[i + d]?.kunci === y[j + d]?.kunci).length;
  const calon = x.flatMap((b, i) => y.flatMap((t, j) => (b.kunci === t.kunci ? [{ b, t, nilai: 6 * (b.id === t.id) + 2 * tetangga(i, j) + (b.adegan === t.adegan) }] : [])));
  for (const { b, t } of calon.sort((p, q) => q.nilai - p.nilai)) {
    if (!b.ambil && !terpakai.has(t)) ambil(b, t);
  }
  for (const b of baris) {
    const cocok = semua.filter((t) => t.kunci === b.kunci), baru = cocok.filter((t) => t.jenis === 'baru').sort((p, q) => (q.id === b.id) - (p.id === b.id));
    const bebas = (t) => !terpakai.has(t);
    // hasil ulang yang belum terpasang untuk id ini lebih baru daripada rekaman baris kembarnya
    b.ambil ??= baru.find((t) => t.id === b.id && bebas(t)) ?? cocok.findLast((t) => t.jenis === 'arsip' && bebas(t)) ?? cocok.find((t) => t.jenis === 'pakai') ?? baru.find(bebas) ?? cocok[0];
    if (b.diulang) {
      const terdengar = cocok.filter((t) => t.jenis === 'pakai').map((t) => readFileSync(t.file));
      // sisa pemasangan sebelumnya bukan rekaman baru
      const segar = baru.find((t) => (t === b.ambil || bebas(t)) && !terdengar.some((w) => w.equals(readFileSync(t.file))));
      if (segar) [b.lama, b.ambil] = [b.ambil, segar];
      b.kirim = !segar;
    } else b.kirim = !b.ambil;
    if (b.ambil) terpakai.add(b.ambil);
  }
}

// Memindahkan rekaman ke id barunya. Semua yang akan tertimpa disalin dulu ke nama baru, lalu pindah.json menjadi titik pergantian:
// proses yang mati di mana pun meninggalkan rekaman lengkap dan pasangan yang sama.
function tata(dirSuara, rekaman, baris, semua, catat, terpasang) {
  const titip = (t) => {
    const nama = `${t.jenis === 'baru' ? 'baru' : 'arsip'}-${awalSidik(t.kunci, t.file)}`, file = join(dirSuara, `${nama}.wav`);
    if (!existsSync(file)) salin(t.file, file);
    rekaman[nama] = JSON.parse(t.kunci);
    return { ...t, nama, file };
  };
  const diTempat = (b) => b.ambil?.nama === b.id, awal = Object.keys(rekaman).length;
  for (const b of baris) if (b.ambil && !diTempat(b) && !SIMPANAN.test(b.ambil.nama)) b.ambil = titip(b.ambil);
  // b.lama sudah diganti atas permintaan pemilik, jadi tidak disimpan
  for (const t of semua) if (!SIMPANAN.test(t.nama) && !baris.some((b) => b.lama === t || (diTempat(b) && b.id === t.nama))) titip(t);
  // urutan lama dipertahankan sampai pindah.json ada
  if (Object.keys(rekaman).length > awal) tulisJson(join(dirSuara, 'rekaman.json'), rekaman);

  const ada = baris.filter((b) => b.ambil), pindah = ada.filter((b) => !diTempat(b));
  const catatPindah = (nama) => { if (pindah.length) tulisJson(filePindah(dirSuara), Object.fromEntries(ada.map((b) => [b.id, nama(b)]))); };
  catatPindah((b) => b.ambil.nama);
  for (const b of pindah) {
    pasang(dirSuara, rekaman, b, b.ambil.file, catat);
    terpasang(b);
  }
  // mesin tidak boleh menemukan hasil lama: bisa dikira rekaman baru
  for (const f of isiFolder(folderMesin(dirSuara))) rmSync(join(folderMesin(dirSuara), f), { force: true });

  // semua sudah di tempatnya: sumbernya boleh dibuang
  catatPindah((b) => b.id);
  const kembar = new Set(ada.map((b) => awalSidik(b.kunci, join(dirSuara, `${b.id}.wav`))));
  const buang = Object.keys(rekaman).filter((n) => {
    if (SIMPANAN.test(n)) return kembar.has(n.split('-')[1]);
    const b = baris.find((x) => x.id === n);
    return !b || (!b.ambil && ada.some((x) => x.kunci === JSON.stringify(rekaman[n])));
  });
  for (const n of buang) delete rekaman[n];
  if (buang.length || pindah.length) catat();
  rmSync(filePindah(dirSuara), { force: true });
  for (const f of [...buang.map((n) => `${n}.wav`), ...isiFolder(dirSuara).filter((n) => n.endsWith('.tmp'))]) {
    try { rmSync(join(dirSuara, f), { force: true }); } catch { /* tanpa catatan file ini tidak pernah dipakai */ }
  }
}

// sebab satu baris harus dibayar, dibandingkan dengan rekaman yang paling mirip
function alasan(b, rekaman) {
  if (b.diulang) return 'diminta direkam ulang';
  const beda = Object.values(rekaman).filter((r) => r.teks === b.rekam.teks)
    .map((r) => Object.keys({ ...r, ...b.rekam }).filter((k) => JSON.stringify(r[k]) !== JSON.stringify(b.rekam[k]))).sort((p, q) => p.length - q.length)[0];
  if (!beda) return 'baris baru atau teksnya berubah';
  if (!beda.length) return 'file rekamannya hilang';
  return [
    [['penyedia', 'suara'], 'suara tokohnya berbeda'], [['tanda', 'emosi', 'gaya'], 'emosi atau gaya suaranya berubah'], [['model', 'setelan'], 'model atau setelan suaranya berubah'],
  ].filter(([k]) => k.some((x) => beda.includes(x))).map(([, pesan]) => pesan).join(' dan ');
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
    return [{
      id, adegan: adegan.id, karakter, emosi, gaya, rekam, kunci: JSON.stringify(rekam),
      tekanan: dialog.tekanan ?? [],
      huruf: [...tanda, dialog.teks].join(' ').length,
      diulang: ulang.includes(id),
    }];
  }));
  const asing = ulang.find((id) => !baris.some((b) => b.id === id));
  if (asing !== undefined) throw Object.assign(new Error(`Baris "${asing}" tidak ada di naskah. Pilihan: ${baris.map((b) => b.id).join(', ')}.`), { ulang: true });
  const semua = semuaRekaman(dirSuara, rekaman, baris);
  pilihRekaman(baris, semua);
  for (const b of baris) {
    b.kirim &&= !tutup;
    b.perlu = !tutup && (b.kirim || b.ambil.nama !== b.id);
    if (b.perlu) b.sebab = b.kirim ? alasan(b, rekaman) : 'memakai rekaman yang sudah ada, tanpa biaya';
  }
  return { serial, tutup, dirSuara, rekaman, tokoh, baris, semua };
}

// modelEnv = ELEVENLABS_MODEL_ID dari file .env, yang tidak terlihat di process.env
export function planVoice(folder, ep, { modelEnv, ulang } = {}) {
  const { tokoh, baris } = susun(folder, ep, ulang);
  const perlu = baris.filter((b) => b.perlu);
  const perPenyedia = {};
  // yang rekamannya sudah ada tinggal dipasang, jadi tidak masuk hitungan biaya
  const kirim = perlu.filter((b) => b.kirim);
  for (const b of kirim) {
    const p = (perPenyedia[b.rekam.penyedia] ??= { baris: 0, huruf: 0 });
    p.baris += 1;
    p.huruf += b.huruf;
  }
  const env = (process.env.ELEVENLABS_MODEL_ID ?? modelEnv)?.trim();
  return {
    baris: baris.map((b) => ({ id: b.id, karakter: b.karakter, nama: tokoh.get(b.karakter).nama, penyedia: b.rekam.penyedia, teks: b.rekam.teks, tanda: b.rekam.tanda, huruf: b.huruf, perlu: b.perlu, ...(b.perlu && { gratis: !b.kirim, sebab: b.sebab }) })),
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
// teksnya ikut dicatat karena id yang sama bisa berisi kalimat lain sesudah shot berpindah
const isiRencana = ({ kurang, huruf, baris }) => ({ kurang, huruf, teks: baris.filter((b) => b.perlu).map((b) => b.teks) });
export const catatRencana = (folder, ep, rencana) => tulisJson(fileRencana(folder, ep), isiRencana(rencana));
export function rencanaAda(folder, ep, rencana) {
  try { return isDeepStrictEqual(bacaJson(fileRencana(folder, ep)), isiRencana(rencana)); } catch { return false; }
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
  const { serial, tutup, dirSuara, rekaman, tokoh, baris, semua } = susun(folder, ep, ulang);
  // pemeriksaan suara dilewati untuk episode tertutup, jadi tanpa ini rekamannya bisa ditimpa
  if (tutup) throw new Error(`Episode ${ep} sudah ditutup dan suaranya tidak dibuat ulang.`);
  const perlu = baris.filter((b) => b.perlu);
  const selesai = [];
  const peringatan = new Set();
  let sebab;

  // urut naskah: dari urutan ini baris kembar dikenali sesudah naskah bergeser
  const catat = () => tulisJson(join(dirSuara, 'rekaman.json'), Object.fromEntries([...new Set([...baris.map((b) => b.id).filter((id) => id in rekaman), ...Object.keys(rekaman)])].map((n) => [n, rekaman[n]])));
  const gagalSimpanan = (apa, e) => `${apa} tidak bisa disimpan (${e.code ?? e.message}). Tutup program yang membuka file suara atau periksa ruang disk, lalu jalankan buat_suara lagi.`;
  const terpasang = (b) => {
    selesai.push(b.id);
    try { onProgress?.({ id: b.id, selesai: selesai.length, total: perlu.length }); } catch { /* tampilan kemajuan tidak boleh mengganggu penyimpanan */ }
  };
  // memasang satu baris dari folder mesin; mengembalikan pesan bila gagal
  const simpan = (b) => {
    try {
      pasang(dirSuara, rekaman, b, `${hasilMesin(dirSuara, b)}.wav`, catat);
    } catch (e) {
      return gagalSimpanan(`Suara baris ${b.id}`, e);
    }
    terpasang(b);
  };
  const belum = (b) => !selesai.includes(b.id);
  if (perlu.length) mkdirSync(dirSuara, { recursive: true });
  try { tata(dirSuara, rekaman, baris, semua, catat, (b) => { if (!b.kirim) terpasang(b); }); } catch (e) { sebab = gagalSimpanan('Rekaman yang sudah ada', e); }

  // satu adegan dan satu penyedia per jalan, maksimal 10 baris
  const kelompok = sebab ? [] : Object.values(Object.groupBy(perlu.filter((b) => b.kirim), (b) => `${b.adegan} ${b.rekam.penyedia}`))
    .flatMap((g) => Array.from({ length: Math.ceil(g.length / MAKS_PER_JALAN) }, (_, i) => g.slice(i * MAKS_PER_JALAN, (i + 1) * MAKS_PER_JALAN)));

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
