// Penambahan aset: periksa draf, render gambar contoh, lalu pasang ke pustaka setelah pemilik setuju.
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { parse } from '@babel/parser';
import { z } from 'zod';
import { blink } from '../../engines/animation/src/motion.js';
import { benih } from '../../engines/animation/src/rig/pose.js';
import { tulisRegistri } from '../../library/registri.mjs';
import { EMOSI } from './storyboard.mjs';

const AKAR = fileURLToPath(new URL('../../', import.meta.url));
const JENIS = {
  latar: { dir: 'sets', kode: 'index.jsx', ekspor: ['Belakang', 'Cahaya', 'Depan', 'SUASANA'] },
  properti: { dir: 'props', kode: 'index.jsx', ekspor: ['Benda', 'Tangan'] },
  gerakan: { dir: 'gestures', kode: 'index.js', ekspor: ['default'] },
  karakter: { dir: 'characters', kode: null },
};
// rangka (pose.js) mengenali id ini secara khusus, jadi versi barunya tidak akan berjalan atau duduk
const GERAKAN_TETAP = ['diam', 'duduk', 'jalan'];
const BATAS_DETIK = 2;

const folderDraf = (jenis, id) => join(AKAR, 'library', 'drafts', JENIS[jenis].dir, id);
const fileContoh = (jenis, id, akhiran) => join(AKAR, 'build', 'contoh', `${jenis}-${id}.${akhiran}`);
const bacaJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const hapus = (path) => rmSync(path, { recursive: true, force: true });

function cekNama(jenis, id) {
  if (!Object.hasOwn(JENIS, jenis)) return `Jenis "${jenis}" tidak dikenal. Pilihan: ${Object.keys(JENIS).join(', ')}.`;
  if (typeof id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id === 'index') {
    return `Id "${id}" tidak sah. Pakai huruf kecil, angka, dan "-" saja, misalnya "warung-kopi" (tanpa "@", nomor versi diberikan otomatis; "index" tidak boleh).`;
  }
  return null;
}

const namaFile = (jenis) => (JENIS[jenis].kode ? [JENIS[jenis].kode, 'meta.json'] : ['meta.json']);
const sidik = (jenis, id) => namaFile(jenis).reduce((h, f) => h.update(f).update(readFileSync(join(folderDraf(jenis, id), f))), createHash('sha256')).digest('hex');

// ---------- kode ----------
// Ini penjaga terhadap kekeliruan penulis draf, bukan sandbox keamanan.
const GLOBAL_TERLARANG = ['Date', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'performance', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'eval', 'Function', 'require', 'process', 'globalThis', 'window', 'document', 'navigator', 'crypto', 'self'];
const ANGGOTA_TERLARANG = /^(Clock|\w*Loader|random|randInt|randFloat|randFloatSpread|useFrame)$/;
const AKAR_SEMU = 'file:///r/';
const PARTS = 'engines/animation/src/stage/parts.jsx', MOTION = 'engines/animation/src/motion.js';

const urai = (teks) => parse(teks, { sourceType: 'module', plugins: ['jsx'] });

// `tujuan` = letak file setelah disetujui; import dihitung dari sana, bukan dari folder draf.
function cekKode(teks, file, jenis, tujuan) {
  const kesalahan = [];
  const salah = (n, pesan) => kesalahan.push({ lokasi: `${file}:${n.loc.start.line}`, pesan });
  let ast;
  try { ast = urai(teks); } catch (e) {
    return [{ lokasi: `${file}:${e.loc?.line ?? 1}`, pesan: `Kode tidak bisa dibaca: ${e.message}. Perbaiki sintaksnya.` }];
  }
  const cekImport = (n) => {
    const s = n.source.value;
    // gerakan juga dijalankan Node, yang tidak bisa memuat .jsx
    const boleh = jenis === 'gerakan' ? [MOTION] : [PARTS, MOTION];
    if (s === 'react' || s === 'three' || (s.startsWith('.') && boleh.some((p) => new URL(s, AKAR_SEMU + tujuan).href === AKAR_SEMU + p))) return;
    const naik = '../'.repeat(tujuan.split('/').length - 1);
    salah(n, `Import "${s}" tidak boleh. Hanya "react", "three", ${boleh.map((p) => `"${naik}${p}"`).join(', dan ')} (path dihitung dari ${tujuan}, bukan dari folder draf).`);
  };
  const nama = (n, kata) => {
    if (ANGGOTA_TERLARANG.test(kata)) salah(n, `"${kata}" tidak boleh: gambar harus sama setiap kali dirender dan tanpa jaringan. Hitung dari t${jenis === 'gerakan' ? '' : ', untuk angka acak pakai acak(n) dari parts.jsx'}.`);
  };
  const jalan = (n, induk, kunci) => {
    if (Array.isArray(n)) return n.forEach((x) => jalan(x, induk, kunci));
    if (typeof n?.type !== 'string') return;
    if (n.source && /^(ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration)$/.test(n.type)) cekImport(n);
    if (n.type === 'ImportExpression' || n.type === 'Import') salah(n, 'import() tidak boleh. Pakai "import" biasa di bagian atas file.');
    if (n.type === 'ImportSpecifier') nama(n, n.imported.name ?? n.imported.value);
    if (/MemberExpression$/.test(n.type)) nama(n, n.computed ? n.property.value : n.property.name);
    if (n.type === 'Identifier') {
      const sekadarNama = ((kunci === 'key' || kunci === 'property') && !induk.computed) || kunci === 'imported' || kunci === 'exported';
      if (!sekadarNama && GLOBAL_TERLARANG.includes(n.name)) salah(n, `"${n.name}" tidak boleh: tidak ada tanggal, jaringan, pewaktu, atau akses browser di aset. Semua gerak dihitung dari t.`);
      if (!sekadarNama && n.name === 'Math' && !(kunci === 'object' && !induk.computed)) salah(n, 'Math hanya boleh ditulis langsung sebagai Math.sin, Math.PI, dan seterusnya (bukan disalin atau diurai).');
    }
    const isiTeks = n.type === 'StringLiteral' ? n.value : n.type === 'TemplateElement' ? n.value.raw : '';
    if (/https?:\/\/(?!www\.w3\.org)/.test(isiTeks)) salah(n, 'Alamat http tidak boleh: aset tidak memakai jaringan. Buat bentuk dan warnanya langsung di kode.');
    if (/@keyframes/.test(isiTeks)
      || (n.type === 'ObjectProperty' && /^(animation\w*|transition\w*)$/.test(n.key.name ?? n.key.value))
      || (n.type === 'JSXOpeningElement' && /^animate/.test(n.name.name))) salah(n, 'Animasi CSS atau SVG tidak boleh. Hitung geraknya dari t.');
    for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object' && !/comments$/i.test(k)) jalan(v, n, k);
  };
  jalan(ast.program);

  const ekspor = ast.program.body.flatMap((n) => {
    if (n.type === 'ExportDefaultDeclaration') return ['default'];
    if (n.type !== 'ExportNamedDeclaration') return [];
    return [...(n.declaration?.declarations ?? [n.declaration]).map((d) => d?.id?.name), ...n.specifiers.map((s) => s.exported.name)];
  });
  const kurang = JENIS[jenis].ekspor.filter((e) => !ekspor.includes(e));
  if (kurang.length) kesalahan.push({ lokasi: `${file}:1`, pesan: `Belum ada export: ${kurang.join(', ')}. Jenis "${jenis}" wajib mengekspor ${JENIS[jenis].ekspor.join(', ')}.` });
  return kesalahan;
}

// Kunci objek SUASANA, atau null bila tidak ditulis langsung sebagai objek.
function kunciSuasana(teks) {
  const semua = urai(teks).program.body.flatMap((n) => (n.declaration ?? n).declarations ?? []);
  const isi = semua.find((d) => d.id.name === 'SUASANA')?.init;
  if (isi?.type !== 'ObjectExpression' || isi.properties.some((p) => p.type === 'SpreadElement' || p.computed)) return null;
  return isi.properties.map((p) => p.key.name ?? String(p.key.value));
}

// ---------- meta.json ----------
const teks = z.string().trim().min(1);
const XZ = { x: z.number(), z: z.number() };

const LATAR = z.looseObject({
  keterangan: teks,
  suasana: z.array(teks).min(1),
  titik: z.record(z.string(), z.looseObject({ ...XZ, lapisan: z.enum(['tengah', 'belakang-benda']), menutupi: z.array(teks).optional(), lewat: z.looseObject(XZ).optional() })),
  permukaan: z.looseObject({ ...XZ, y: z.number() }),
  luar: z.boolean().optional(),
}).superRefine(({ titik }, ctx) => {
  const salah = (message) => ctx.addIssue({ code: 'custom', path: ['titik'], message });
  const kurang = ['kiri', 'kanan', 'tengah'].filter((n) => !titik[n]);
  if (kurang.length) salah(`Titik wajib belum ada: ${kurang.join(', ')}. Tambahkan, misalnya "kiri": {"x":-3,"z":0.1,"lapisan":"tengah"}.`);
  if (!Object.values(titik).some((t) => t.lapisan === 'belakang-benda')) salah('Butuh minimal satu titik dengan "lapisan": "belakang-benda" (tempat bersembunyi di balik benda Depan).');
  for (const [n, t] of Object.entries(titik)) for (const m of t.menutupi ?? []) if (!titik[m]) salah(`"${n}.menutupi" menyebut titik "${m}" yang tidak ada.`);
});

// daftar rambut, baju, dan aksesori yang bisa digambar, dibaca dari Character.jsx
function pilihanRig() {
  const semua = urai(readFileSync(join(AKAR, 'engines/animation/src/rig/Character.jsx'), 'utf8')).program.body.flatMap((n) => n.declarations ?? []);
  return Object.fromEntries(['RAMBUT', 'BAJU', 'AKSESORI'].map((nama) => [nama, semua.find((d) => d.id.name === nama).init.properties.map((p) => p.key.name ?? p.key.value)]));
}

const TINGGI = z.number().min(0.45).max(1.4);
const WARNA = z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: 'Warna ditulis "#rrggbb", misalnya "#ffb52e"' });
const WARNA_TOKOH = ['kulit', 'kulit2', 'rambut', 'baju', 'baju2', 'celana', 'sepatu', 'motif', 'penutup', 'kerudung', 'celemek', 'alis'];

// yang boleh diganti pada tokoh khusus sebuah cerita (pemain_khusus.ubah)
export function bentukUbah() {
  const { RAMBUT, BAJU, AKSESORI } = pilihanRig();
  const isian = (bentuk) => z.looseObject(bentuk).partial().superRefine((isi, ctx) => {
    for (const k of Object.keys(isi)) if (!bentuk[k]) ctx.addIssue({ code: 'custom', message: `"${k}" tidak dikenal. Pilihan: ${Object.keys(bentuk).join(', ')}` });
  });
  return isian({ baju: z.enum(BAJU), rambut: z.enum(RAMBUT), tinggi: TINGGI, aksesori: z.array(z.enum(AKSESORI)), warna: isian(Object.fromEntries(WARNA_TOKOH.map((k) => [k, WARNA]))) });
}

export function bentukKarakter(data) {
  const umum = {
    nama: teks, sifat: teks, keterangan: teks, peran: teks.optional(), gaya_bicara: teks.optional(), contoh_dialog: z.array(teks).optional(), emosi: z.enum(EMOSI), hanyaSuara: z.boolean().optional(),
    suara_bawaan: z.strictObject({ penyedia: z.literal('elevenlabs'), profil: z.string().regex(/^[a-z0-9-]+$/) }),
  };
  if (data?.hanyaSuara) return z.looseObject(umum);
  const { RAMBUT, BAJU, AKSESORI } = pilihanRig();
  const ukuran = z.number().min(0.6).max(1.4);
  const wajib = ['kulit', 'kulit2', 'rambut', 'baju', 'baju2', 'celana', 'sepatu', ...(String(data?.rambut).startsWith('kerudung') ? ['kerudung'] : [])];
  return z.looseObject({
    ...umum,
    badan: z.strictObject({ tinggi: TINGGI, lebar: ukuran, kepala: ukuran, muka: z.number().min(0.85).max(1.15).optional() }),
    warna: z.record(z.string(), WARNA).refine((w) => wajib.every((k) => w[k]), { error: `Warna wajib: ${wajib.join(', ')}` }),
    rambut: z.enum(RAMBUT), baju: z.enum(BAJU), aksesori: z.array(z.enum(AKSESORI)),
  });
}

const BENTUK = {
  latar: () => LATAR,
  properti: () => z.looseObject({ keterangan: teks }),
  gerakan: () => z.looseObject({ keterangan: teks, durasi: z.number().min(0.3).max(10).nullable(), butuhPosisi: z.never({ error: 'Gerakan berpindah hanya "jalan". Hapus "butuhPosisi".' }).optional() }),
  karakter: bentukKarakter,
};

function cekDraf(jenis, id) {
  if (jenis === 'gerakan' && GERAKAN_TETAP.includes(id)) return [{ lokasi: 'id', pesan: `Gerakan "${id}" bagian dari rangka dan tidak bisa diganti. Pakai id lain.` }];
  const dir = folderDraf(jenis, id), perlu = namaFile(jenis), { kode } = JENIS[jenis];
  const letak = `library/drafts/${JENIS[jenis].dir}/${id}/`;
  const ada = existsSync(dir) ? readdirSync(dir) : [];
  const salahFile = [
    ...perlu.filter((f) => !ada.includes(f)).map((f) => ({ lokasi: letak + f, pesan: `File belum ada. Draf "${jenis}" berisi tepat: ${perlu.join(' dan ')} di ${letak}.` })),
    ...ada.filter((f) => !perlu.includes(f)).map((f) => ({ lokasi: letak + f, pesan: `File ini tidak dipakai. Hapus; isi draf hanya ${perlu.join(' dan ')}.` })),
  ];
  if (salahFile.length) return salahFile;

  const tujuan = jenis === 'gerakan' ? `library/gestures/${id}.js` : `library/${JENIS[jenis].dir}/${id}/${kode}`;
  const kesalahan = kode ? cekKode(readFileSync(join(dir, kode), 'utf8'), kode, jenis, tujuan) : [];
  let meta;
  try { meta = bacaJson(join(dir, 'meta.json')); } catch (e) {
    return [...kesalahan, { lokasi: 'meta.json', pesan: `Bukan JSON yang benar (${e.message}). Periksa koma, tanda kutip, dan kurung.` }];
  }
  const hasil = BENTUK[jenis](meta).safeParse(meta, { error: z.locales.id().localeError });
  for (const i of hasil.error?.issues ?? []) kesalahan.push({ lokasi: `meta.json: ${i.path.join('.') || '(seluruh isi)'}`, pesan: i.message });
  // hanya bila kode dan meta sudah benar, supaya daftar kuncinya bisa dipercaya
  if (jenis === 'latar' && !kesalahan.length) {
    const kunci = kunciSuasana(readFileSync(join(dir, kode), 'utf8'));
    const kurang = meta.suasana.filter((n) => !kunci?.includes(n));
    if (!kunci) kesalahan.push({ lokasi: kode, pesan: 'SUASANA harus ditulis langsung sebagai objek: export const SUASANA = { siang: { cahaya, kabut, tebal } };' });
    else if (kurang.length) kesalahan.push({ lokasi: kode, pesan: `SUASANA belum punya: ${kurang.join(', ')}. Tambahkan kunci itu di SUASANA, atau hapus dari "suasana" di meta.json.` });
  }
  return kesalahan;
}

// ---------- memasang ----------
function sudahAda(jenis, id) {
  const dir = join(AKAR, 'library', JENIS[jenis].dir);
  if (jenis === 'karakter') return existsSync(join(dir, `${id}.json`));
  if (jenis === 'gerakan') return existsSync(join(dir, `${id}.js`)) || bacaJson(join(dir, 'gerakan.json')).some((g) => g.id === id);
  return existsSync(join(dir, id));
}
function idBaru(jenis, id) {
  if (!sudahAda(jenis, id)) return id;
  let n = 2;
  while (sudahAda(jenis, `${id}@${n}`)) n++;
  return `${id}@${n}`;
}

// Menaruh draf ke pustaka milik `akar` sebagai `id`. Tiap file muncul utuh lewat rename. Mengembalikan pembatalnya.
function pasang(akar, jenis, draf, id) {
  const lib = join(akar, 'library'), dir = join(lib, JENIS[jenis].dir);
  // disusun di drafts/ dulu, karena folder di sets/ dan props/ langsung dibaca katalog
  const sementara = join(lib, 'drafts', `.pasang-${randomUUID()}`);
  const dibuat = [];
  let daftarLama;
  const batal = () => {
    dibuat.forEach(hapus);
    if (daftarLama !== undefined) writeFileSync(join(dir, 'gerakan.json'), daftarLama);
  };
  const pindah = (tujuan) => { renameSync(sementara, tujuan); dibuat.push(tujuan); };
  try {
    const meta = bacaJson(join(draf, 'meta.json'));
    mkdirSync(join(lib, 'drafts'), { recursive: true });
    if (jenis === 'karakter') {
      writeFileSync(sementara, `${JSON.stringify({ ...meta, id }, null, 2)}\n`);
      pindah(join(dir, `${id}.json`));
    } else if (jenis === 'gerakan') {
      cpSync(join(draf, 'index.js'), sementara);
      pindah(join(dir, `${id}.js`));
      const daftar = join(dir, 'gerakan.json'), isi = readFileSync(daftar, 'utf8');
      // satu entri per baris seperti aslinya; ditulis terakhir, jadi inilah saat gerakan itu "ada"
      writeFileSync(sementara, isi.replace(/\s*\]\s*$/, () => `,\n  ${JSON.stringify({ id, durasi: meta.durasi, keterangan: meta.keterangan })}\n]\n`));
      renameSync(sementara, daftar);
      daftarLama = isi;
    } else {
      mkdirSync(sementara);
      cpSync(join(draf, 'index.jsx'), join(sementara, 'index.jsx'));
      writeFileSync(join(sementara, 'meta.json'), `${JSON.stringify({ ...meta, id }, null, 2)}\n`);
      pindah(join(dir, id));
    }
  } catch (e) {
    batal();
    throw e;
  } finally {
    hapus(sementara);
  }
  return batal;
}

// ---------- contoh ----------
// Salinan repo di build/, supaya draf bisa dirender tanpa menyentuh pustaka asli.
function buatPanggung() {
  const akar = join(AKAR, 'build', `uji-${randomUUID().slice(0, 8)}`);
  for (const f of ['package.json', 'package-lock.json', 'engines/animation', 'library', 'mcp/lib/render.mjs', 'mcp/lib/campur.mjs', 'mcp/lib/wav.mjs']) {
    cpSync(join(AKAR, f), join(akar, f), { recursive: true, filter: (dari) => basename(dari) !== 'drafts' && !dari.endsWith('.wav') });
  }
  return akar;
}

// Dijalankan di proses terpisah, supaya loop tanpa akhir di draf tidak menggantung server.
const UJI_GERAKAN = `
import { readFileSync, readdirSync } from 'node:fs';
const [akar, id, durasi] = process.argv.slice(1);
// registri panggung dibuat dulu, supaya poseAt mengenal gerakan baru ini
(await import(akar + 'library/registri.mjs')).tulisRegistri();
const { RENTANG, rangka, poseAt } = await import(akar + 'engines/animation/src/rig/pose.js');
// panjang tiap kunci pose; 0 = satu angka
const BENTUK = { tanganL: 2, tanganR: 2 };
for (const [k, r] of Object.entries(RENTANG)) BENTUK[k] = Array.isArray(r[0]) ? r.length : 0;
// gerakan memberi x, y, arah; putaran telapak diisi rangka
BENTUK.kakiL = BENTUK.kakiR = 3;
const angka = (v, n) => (n ? Array.isArray(v) && v.length === n && v.every(Number.isFinite) : Number.isFinite(v));
const { default: g } = await import(akar + 'library/gestures/' + id + '.js');
const salah = new Set();
if (typeof g?.pose !== 'function') salah.add('export default harus { id, durasi, pose(u, ctx) }.');
else {
  if (JSON.stringify(g.durasi) !== durasi) salah.add('"durasi" di index.js (' + g.durasi + ') harus sama dengan di meta.json (' + durasi + ').');
  const dir = new URL('library/characters/', akar);
  const looks = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    const look = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    if (look.hanyaSuara) continue;
    looks.push(look);
    const b = rangka(look);
    for (let i = 0; i <= Math.ceil(30 * Math.max(3, g.durasi ?? 3)); i++) {
      const u = i / 30, p = g.pose(u, { t: u, badan: b, posisi: { x: 0, z: 0 }, posisiBerikut: { x: 2, z: 0 }, energi: 1 });
      for (const [k, v] of Object.entries(p)) {
        if (!Object.hasOwn(BENTUK, k)) salah.add('Kunci pose "' + k + '" tidak dikenal. Pilihan: ' + Object.keys(BENTUK).join(', ') + '.');
        else if (!angka(v, BENTUK[k])) salah.add('Kunci pose "' + k + '" harus ' + (BENTUK[k] ? BENTUK[k] + ' angka dalam kurung siku, misalnya [' + Array(BENTUK[k]).fill(0).join(', ') + ']' : 'satu angka, bukan teks atau daftar') + '.');
      }
      for (const [k, sx] of [['tanganL', -b.bahuX], ['tanganR', b.bahuX]]) {
        if (p[k] && Math.hypot(p[k][0] - sx, p[k][1] - b.bahuY) > 2 * b.lengan) salah.add(k + ' di luar jangkauan lengan ' + look.id + '. Dekatkan ke bahu: paling jauh 2 x badan.lengan dari [' + (k === 'tanganL' ? '-' : '') + 'badan.bahuX, badan.bahuY].');
      }
    }
  }
  // hadap kiri mencerminkan pose di rangka, jadi kedua arah dijalankan lewat poseAt
  if (!salah.size) for (const look of looks) for (const hadap of [1, -1]) {
    const orang = { karakter: look.id, posisi: 'kiri', x: 0, z: 0, lapisan: 'tengah', hadap };
    const tl = { shots: [{ dari: 0, sampai: 12, adegan: 'a', pemain: [orang] }], baris: [], aksi: [{ t: 0.5, karakter: look.id, gerakan: id }] };
    for (let t = 0.5; t <= 0.5 + Math.max(3, g.durasi ?? 3); t += 0.1) {
      const nilai = Object.values(poseAt(tl, look.id, t, look)).flat(2).filter((v) => typeof v !== 'string');
      if (!nilai.every(Number.isFinite)) salah.add('Pose menghasilkan bukan angka saat menghadap ' + (hadap > 0 ? 'kanan' : 'kiri') + '.');
    }
  }
}
console.log(JSON.stringify([...salah]));
`;
async function cekGerakan(akar, id, durasi) {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '-e', UJI_GERAKAN, pathToFileURL(join(akar, '/')).href, id, JSON.stringify(durasi)], { timeout: 20000, maxBuffer: 16 * 1024 * 1024 });
    // draf boleh console.log; hasil pemeriksaan selalu baris terakhir
    return JSON.parse(stdout.trim().split('\n').at(-1)).map((pesan) => ({ lokasi: 'index.js', pesan }));
  } catch (e) {
    const sebab = e.killed ? 'pose() tidak selesai dalam 20 detik, mungkin ada loop tanpa akhir' : String(e.stderr || e.message).match(/^\w*Error.*$/m)?.[0] ?? e.message;
    return [{ lokasi: 'index.js', pesan: `Gerakan tidak bisa dijalankan: ${sebab}. Perbaiki index.js.` }];
  }
}

// Susunan adegan contoh: satu panel = satu adegan, `momen` = detik yang digambar.
function susunContoh(jenis, id, meta, latarMeta) {
  const panel = [];
  const tambah = ({ latar = 'gang-siang', suasana, kamera = 'lebar', sasaran = null, orang = [['bimo', 'tengah']], aksi = [], momen = [1] }) =>
    panel.push({ latar, suasana: suasana ?? latarMeta(latar).suasana[0], kamera, sasaran, orang, aksi, momen });

  if (jenis === 'latar') {
    for (const suasana of meta.suasana) tambah({ latar: id, suasana });
    tambah({ latar: id, kamera: 'dekat', sasaran: 'bimo', orang: [['bimo', 'kiri']] });
    tambah({ latar: id, orang: [['bimo', Object.keys(meta.titik).find((n) => meta.titik[n].lapisan === 'belakang-benda')]] });
  } else if (jenis === 'properti') {
    const pegang = [{ t: 0, karakter: 'bimo', properti: id }];
    tambah({ aksi: pegang });
    tambah({ kamera: 'detail', sasaran: id, aksi: pegang });
    tambah({ kamera: 'detail', sasaran: id });
  } else if (jenis === 'gerakan') {
    const d = meta.durasi ?? 2;
    tambah({ aksi: [{ t: 0.5, karakter: 'bimo', gerakan: id }], momen: [0.15, 0.35, 0.65, 1].map((k) => 0.5 + k * d) });
  } else {
    const orang = [['bimo', 'kiri'], [id, 'kanan']];
    tambah({ orang });
    tambah({ kamera: 'dekat', sasaran: id, orang });
  }

  const LAMA = 12;
  const shots = panel.map(({ latar, suasana, kamera, sasaran, orang }, i) => ({
    dari: i * LAMA, sampai: (i + 1) * LAMA, adegan: `c${i}`, indeks: 0, latar, suasana, kamera, sasaran, gerakKamera: 'tetap', pembicara: null, efek: [],
    pemain: orang.map(([karakter, posisi]) => {
      const { x, z: dalam, lapisan } = latarMeta(latar).titik[posisi];
      return { karakter, posisi, x, z: dalam, lapisan, hadap: x > 0 ? -1 : 1 };
    }),
  }));
  const total = panel.length * LAMA;
  return {
    timeline: {
      fps: 30, frames: total * 30, judul: 'Contoh aset', episode: 1, shots, baris: [], sub: [], bunyi: [], musik: [],
      aksi: panel.flatMap((p, i) => p.aksi.map((a) => ({ ...a, t: shots[i].dari + a.t }))),
      akhir: { dari: total + 1, sampai: total + 2, teks: '', jenis: 'tuntas' },
    },
    saat: panel.flatMap((p, i) => p.momen.map((momen) => {
      // digeser sampai tidak ada yang sedang berkedip, supaya pemilik tidak menilai wajah bermata tertutup
      let t = shots[i].dari + momen;
      while (p.orang.some(([k]) => blink(t, benih(k)) > 0)) t += 1 / 30;
      return t;
    })),
  };
}

// PNG 8-bit tanpa interlace (keluaran Chrome) -> piksel RGB
function bacaPng(path) {
  const b = readFileSync(path), idat = [];
  const lebar = b.readUInt32BE(16), tinggi = b.readUInt32BE(20), bpp = { 2: 3, 6: 4 }[b[25]], baris = lebar * bpp;
  if (b[24] !== 8 || !bpp || b[28] !== 0) throw new Error('Format PNG tidak didukung.');
  for (let i = 8; i < b.length; i += 12 + b.readUInt32BE(i)) if (b.toString('latin1', i + 4, i + 8) === 'IDAT') idat.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
  const mentah = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(baris * tinggi);
  for (let y = 0; y < tinggi; y++) {
    const saring = mentah[y * (baris + 1)];
    for (let x = 0; x < baris; x++) {
      const i = y * baris + x, a = x < bpp ? 0 : px[i - bpp], atas = y ? px[i - baris] : 0, c = y && x >= bpp ? px[i - baris - bpp] : 0;
      const p = a + atas - c, pa = Math.abs(p - a), pb = Math.abs(p - atas), pc = Math.abs(p - c);
      const tebak = saring === 1 ? a : saring === 2 ? atas : saring === 3 ? (a + atas) >> 1 : saring === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? atas : c) : 0;
      px[i] = mentah[y * (baris + 1) + x + 1] + tebak;
    }
  }
  return { lebar, tinggi, rgb: bpp === 3 ? px : Buffer.from(px.filter((_, i) => i % 4 !== 3)) };
}

// Menjejerkan gambar berukuran sama, paling banyak 4 per baris.
function tulisLembar(files, out) {
  const gambar = files.map(bacaPng), { lebar, tinggi } = gambar[0];
  const kolom = Math.min(4, gambar.length), L = lebar * kolom, T = tinggi * Math.ceil(gambar.length / kolom);
  const data = Buffer.alloc((L * 3 + 1) * T);
  gambar.forEach((g, i) => {
    for (let y = 0; y < tinggi; y++) g.rgb.copy(data, (Math.floor(i / kolom) * tinggi + y) * (L * 3 + 1) + 1 + (i % kolom) * lebar * 3, y * lebar * 3, (y + 1) * lebar * 3);
  });
  const potong = (nama, isi) => {
    const b = Buffer.concat([Buffer.alloc(4), Buffer.from(nama), isi, Buffer.alloc(4)]);
    b.writeUInt32BE(isi.length, 0);
    b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
    return b;
  };
  // 8 bit per kanal, RGB
  const ihdr = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
  ihdr.writeUInt32BE(L, 0);
  ihdr.writeUInt32BE(T, 4);
  writeFileSync(out, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), potong('IHDR', ihdr), potong('IDAT', deflateSync(data)), potong('IEND', Buffer.alloc(0))]));
}

async function renderContoh(akar, jenis, idJadi, meta, out) {
  const latarMeta = (latar) => bacaJson(join(akar, 'library', 'sets', latar, 'meta.json'));
  const { timeline, saat } = susunContoh(jenis, idJadi, meta, latarMeta);
  const { renderStill, ukurFrame } = await import(pathToFileURL(join(akar, 'mcp/lib/render.mjs')).href);

  // frame pertama pemanasan; lalu dua frame per saat, diambil yang tercepat supaya beban sesaat komputer tidak dihitung
  const ms = await ukurFrame({ timeline, frames: [0, ...saat.flatMap((t) => [Math.round(t * 30), Math.round(t * 30) + 1])] });
  const detik = Math.max(...saat.map((_, i) => Math.min(ms[2 * i + 1], ms[2 * i + 2]))) / 1000;
  if (detik > BATAS_DETIK) {
    return [{ lokasi: 'render', pesan: `Gambar contoh butuh ${detik.toFixed(1)} detik per frame, batasnya ${BATAS_DETIK}. Ringankan: kurangi jumlah benda dan lampu, bungkus bagian diam dengan memo, pakai sekali() dan bahan() dari parts.jsx, hapus loop besar.` }];
  }
  const files = [];
  for (const [i, t] of saat.entries()) files.push((await renderStill({ timeline, detik: t, out: join(akar, 'build', `panel-${i}.png`), skala: 0.5 })).file);
  mkdirSync(join(AKAR, 'build', 'contoh'), { recursive: true });
  tulisLembar(files, out);
  return [];
}

// ---------- alat ----------
export async function submitAsset({ jenis, id }) {
  const gagal = (kesalahan) => ({ ok: false, kesalahan, contoh: null });
  const nama = cekNama(jenis, id);
  if (nama) return gagal([{ lokasi: 'id', pesan: nama }]);
  const cap = fileContoh(jenis, id, 'json'), png = fileContoh(jenis, id, 'png');
  // persetujuan lama gugur begitu draf diajukan lagi
  hapus(cap);
  hapus(png);
  const kesalahan = cekDraf(jenis, id);
  if (kesalahan.length) return gagal(kesalahan);

  const diajukan = sidik(jenis, id), meta = bacaJson(join(folderDraf(jenis, id), 'meta.json'));
  let contoh = null, akar;
  try {
    // karakter yang hanya suara tidak punya gambar
    if (!(jenis === 'karakter' && meta.hanyaSuara)) {
      akar = buatPanggung();
      const idJadi = idBaru(jenis, id);
      pasang(akar, jenis, folderDraf(jenis, id), idJadi);
      const salah = jenis === 'gerakan' ? await cekGerakan(akar, idJadi, meta.durasi) : [];
      if (!salah.length) salah.push(...await renderContoh(akar, jenis, idJadi, meta, png));
      if (salah.length) return gagal(salah);
      contoh = png;
    }
  } catch (e) {
    return gagal([{ lokasi: 'render', pesan: `Gambar contoh gagal dibuat: ${e.message.split('\n')[0]}.${/timeout/i.test(e.message) ? ' Mungkin ada loop tanpa akhir di draf (misalnya while tanpa syarat berhenti).' : ''} Perbaiki draf menurut pesan itu, lalu ajukan lagi.` }]);
  } finally {
    if (akar) try { hapus(akar); } catch { /* masih dipegang antivirus; folder build/ aman dihapus kapan saja */ }
  }
  mkdirSync(join(AKAR, 'build', 'contoh'), { recursive: true });
  writeFileSync(cap, JSON.stringify({ sidik: diajukan }));
  return { ok: true, kesalahan: [], contoh };
}

// Dipanggil hanya sesudah pemilik melihat contoh dan setuju. Mengembalikan id jadi.
export function approveAsset({ jenis, id }) {
  const nama = cekNama(jenis, id);
  if (nama) throw new Error(nama);
  const cap = fileContoh(jenis, id, 'json'), draf = folderDraf(jenis, id);
  if (!existsSync(cap) || !namaFile(jenis).every((f) => existsSync(join(draf, f))) || bacaJson(cap).sidik !== sidik(jenis, id)) {
    throw new Error(`Aset ${jenis} "${id}" belum bisa disetujui: belum lolos ajukan_aset, atau draf berubah sesudah contohnya dibuat. Panggil ajukan_aset lagi, tunjukkan contohnya ke pemilik, lalu setujui.`);
  }
  const idJadi = idBaru(jenis, id);
  let batal;
  try {
    batal = pasang(AKAR, jenis, draf, idJadi);
    tulisRegistri();
  } catch (e) {
    batal?.();
    try { tulisRegistri(); } catch { /* sebab aslinya dilaporkan di bawah */ }
    throw new Error(`Gagal memasang "${idJadi}" (${e.code ?? e.message}). Pustaka lama tidak berubah dan draf masih ada. Tutup program yang membuka folder library, lalu setujui lagi.`, { cause: e });
  }
  try {
    hapus(draf);
    hapus(cap);
  } catch { /* aset sudah terpasang; sisa draf tidak mengganggu */ }
  return idJadi;
}
