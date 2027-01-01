// Ingatan serial di disk: satu folder = satu cerita.
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import { loadCatalog } from '../../library/catalog.mjs';
import { bentukUbah } from './assets.mjs';
import { validateStoryboard } from './storyboard.mjs';
import { idBaris } from './timeline.mjs';

const JENIS = ['konsep', 'gaya', 'pemain', 'naskah', 'preview'];

// ---------- file ----------
const sha = (...isi) => isi.reduce((h, x) => h.update(x).update('\0'), createHash('sha256')).digest('hex');
const waktu = (path) => statSync(path, { throwIfNoEntry: false })?.mtimeMs;
const slug = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '');

export function bacaJson(path) {
  let teks;
  try { teks = readFileSync(path, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw new Error(`File "${path}" tidak bisa dibaca: ${e.message}`, { cause: e });
  }
  try {
    const isi = JSON.parse(teks.replace(/^\uFEFF/, ''));
    if (isi && typeof isi === 'object') return isi;
  } catch { /* dilaporkan di bawah */ }
  throw new Error(`File "${path}" rusak (bukan JSON yang benar). Perbaiki atau pulihkan dari cadangan, file ini tidak akan ditimpa.`);
}

export function tulisJson(path, data) {
  const sementara = `${path}.${randomUUID()}.tmp`;
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(sementara, `${JSON.stringify(data, null, 2)}\n`, { flush: true });
    for (let coba = 1; ; coba++) {
      try { renameSync(sementara, path); return; } catch (e) {
        // Windows: antivirus atau pembaca lain memegang file sebentar
        if (coba >= 8 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * coba);
      }
    }
  } catch (e) {
    throw new Error(`Gagal menyimpan "${path}" (${e.code ?? e.message}). Isi lama tidak berubah. Tutup program yang membuka file itu, lalu coba lagi.`, { cause: e });
  } finally {
    rmSync(sementara, { force: true });
  }
}

export const folderEpisode = (folder, ep) => join(folder, 'episodes', `EP${String(ep).padStart(3, '0')}`);
const fileNaskah = (folder, ep) => join(folderEpisode(folder, ep), 'storyboard.json');
function bacaNaskah(folder, ep) {
  const sb = bacaJson(fileNaskah(folder, ep));
  if (sb && !(typeof sb.judul === 'string' && sb.akhir && Array.isArray(sb.adegan) && sb.adegan.every((a) => Array.isArray(a?.shot)))) {
    throw new Error(`File "${fileNaskah(folder, ep)}" rusak (bentuknya bukan naskah). Perbaiki atau pulihkan dari cadangan, file ini tidak akan ditimpa.`);
  }
  return sb;
}

export function fileFinal(folder, ep) {
  let nama = slug(bacaNaskah(folder, ep)?.judul ?? '');
  // "preview" menimpa video preview; sisanya nama terlarang di Windows
  if (/^(preview|con|prn|aux|nul|com\d|lpt\d)?$/.test(nama)) nama = `ep${String(ep).padStart(3, '0')}`;
  return join(folderEpisode(folder, ep), `${nama}.mp4`);
}

const dialog = (folder, ep, sb) => sb.adegan.flatMap((a) => a.shot.flatMap((s, i) => (s.dialog ? [{ karakter: s.dialog.karakter, file: join(folderEpisode(folder, ep), 'suara', `${idBaris(a.id, i)}.wav`) }] : [])));
const barisSuara = (folder, ep, sb) => dialog(folder, ep, sb).map((d) => d.file);

// preview hanya berlaku bila dibuat sesudah naskah dan semua suaranya
function previewBaru(folder, ep, sb) {
  const dibuat = waktu(join(folderEpisode(folder, ep), 'preview.mp4'));
  return dibuat !== undefined && [fileNaskah(folder, ep), ...barisSuara(folder, ep, sb)].every((f) => waktu(f) <= dibuat);
}
const finalBaru = (folder, ep) => waktu(fileFinal(folder, ep)) >= waktu(join(folderEpisode(folder, ep), 'preview.mp4'));

// ---------- serial.json ----------
export function openSeries(folder) {
  const path = join(folder, 'serial.json'), s = bacaJson(path);
  if (s && !(s.versi === 1 && s.id && s.persetujuan && ['garisBesar', 'pemain', 'gantung', 'episode'].every((k) => Array.isArray(s[k])))) {
    throw new Error(`File "${path}" rusak atau bukan serial versi 1. Pulihkan dari cadangan, file ini tidak akan ditimpa.`);
  }
  return s;
}
const simpan = (folder, s) => tulisJson(join(folder, 'serial.json'), s);

function wajib(folder) {
  const s = openSeries(folder);
  if (!s) throw new Error('Cerita belum ada. Simpan konsepnya dulu dengan simpan_konsep.');
  return s;
}
function cekEp(s, ep) {
  if (!Number.isInteger(ep) || ep < 1 || ep > s.jumlahEpisode) throw new Error(`Nomor episode harus angka bulat dari 1 sampai ${s.jumlahEpisode}, bukan "${ep}".`);
}
const sudahTutup = (s, ep) => s.episode.some((e) => e.ep === ep);
function cekGiliran(s, ep) {
  cekEp(s, ep);
  if (sudahTutup(s, ep)) throw new Error(`Episode ${ep} sudah ditutup dan tidak bisa diubah.`);
  if (ep > 1 && !sudahTutup(s, ep - 1)) throw new Error(`Episode harus urut: episode ${ep - 1} belum ditutup.`);
}

const periksa = (bentuk, data, apa) => {
  const h = bentuk.safeParse(data, { error: z.locales.id().localeError });
  if (h.success) return h.data;
  const rinci = h.error.issues.map((i) => (i.code === 'unrecognized_keys' ? `field tidak dikenal: ${i.keys.join(', ')}` : `${i.path.join('.') || apa}: ${i.message}`));
  throw new Error(`${apa} tidak sah. ${rinci.join('; ')}`);
};

const teks = z.string().trim().min(1);
export const KONSEP = z.strictObject({
  judul: teks, genre: z.string(), nada: z.string(), penonton: z.string(), pesanAkhir: z.string(), pertanyaanGenre: z.string(),
  jumlahEpisode: z.int().positive(), jenisAkhir: z.string(), pembawa: z.string(), tempat: z.string(),
  larangan: z.union([z.string(), z.array(z.string())]), garisBesar: z.array(z.unknown()), gaya: z.unknown(),
}).partial();
// field yang disetujui sebagai "konsep"; gaya punya persetujuan sendiri
const ISI_KONSEP = Object.keys(KONSEP.shape).filter((k) => k !== 'gaya');

export function saveConcept(folder, konsep) {
  const data = periksa(KONSEP, konsep, 'Konsep');
  const lama = openSeries(folder);
  if (!lama && !(data.judul && data.jumlahEpisode)) throw new Error('Konsep pertama wajib berisi "judul" dan "jumlahEpisode".');
  const s = {
    ...(lama ?? {
      versi: 1,
      id: `${slug(data.judul) || 'cerita'}-${sha(resolve(folder)).slice(0, 6)}`,
      genre: '', nada: '', penonton: '', jenisAkhir: '', larangan: [], garisBesar: [], gaya: null,
      pemain: [], pemain_khusus: [], gantung: [], episode: [], persetujuan: {},
    }),
    ...data,
  };
  const ditutup = lama?.episode.length ?? 0;
  if (s.jumlahEpisode < ditutup) throw new Error(`Jumlah episode tidak bisa ${s.jumlahEpisode}: ${ditutup} episode sudah ditutup.`);
  simpan(folder, s);
  if (lama && JSON.stringify(lama.gaya) !== JSON.stringify(s.gaya)) usangkanPreview(folder, s);
  return s;
}

// preview dengan gaya atau rupa tokoh lama harus dibuat ulang
function usangkanPreview(folder, s) {
  const terbuka = fileNaskah(folder, s.episode.length + 1);
  if (waktu(terbuka) !== undefined) utimesSync(terbuka, new Date(), new Date());
}

const SUARA = z.union([teks, z.strictObject({ penyedia: teks, profil: teks })], { error: 'isi dengan voice_id berupa teks, atau {"penyedia": "...", "profil": "..."}' });
const PEMAIN = z.array(z.strictObject({ id: teks, nama: teks.optional(), suara: SUARA.optional() }));
const KHUSUS = () => z.array(z.strictObject({
  id: teks.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: 'Id hanya boleh huruf kecil, angka, dan "-", misalnya "anak-3"' }),
  dasar: teks, nama: teks, suara: SUARA.optional(), ubah: bentukUbah().optional(),
}));

export function setCast(folder, pemain, pemain_khusus) {
  const s = wajib(folder), lama = s.pemain_khusus;
  s.pemain = periksa(PEMAIN, pemain, 'pemain');
  if (pemain_khusus !== undefined) s.pemain_khusus = periksa(KHUSUS(), pemain_khusus, 'pemain_khusus');
  const id = [...s.pemain, ...s.pemain_khusus].map((p) => p.id);
  const ganda = id.find((x, i) => id.indexOf(x) !== i);
  if (ganda) throw new Error(`Id pemain "${ganda}" tercantum dua kali.`);
  const { karakter } = loadCatalog();
  const asing = [...s.pemain.map((p) => p.id), ...s.pemain_khusus.map((p) => p.dasar)].find((x) => !karakter.has(x));
  if (asing) throw new Error(`Karakter "${asing}" tidak ada di pustaka. Pilihan: ${[...karakter.keys()].join(', ')}.`);
  for (const p of s.pemain_khusus) {
    if (karakter.has(p.id)) throw new Error(`Id "${p.id}" sudah dipakai tokoh pustaka. Pakai id lain, misalnya "${p.id}-2".`);
    if (p.ubah && karakter.get(p.dasar).hanyaSuara) throw new Error(`"${p.dasar}" hanya suara, jadi "ubah" pada "${p.id}" tidak bisa dipakai.`);
  }
  // yang belum terdengar belum terkunci, jadi catatan suaranya ikut berganti
  const terkunci = terdengar(folder, s);
  for (const x of new Set([...id, ...Object.keys(s.persetujuan.suaraPemain ?? {})])) {
    if (!terkunci.has(x) && s.persetujuan.suaraPemain) s.persetujuan.suaraPemain[x] = suaraTokoh(s, x, { karakter });
  }
  simpan(folder, s);
  const rupa = (p) => JSON.stringify([p?.dasar, p?.ubah]);
  if (lama.some((p) => rupa(p) !== rupa(s.pemain_khusus.find((q) => q.id === p.id)))) usangkanPreview(folder, s);
  return s;
}

const gelapkan = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.72).toString(16).padStart(2, '0')).join('')}`;

function tokohKhusus({ id, dasar, nama, ubah: { baju, rambut, tinggi, warna = {}, aksesori } = {} }, asal) {
  // keterangan tokoh dasar menyebut pakaiannya sendiri, jadi ditulis ulang dari yang diubah
  const beda = [baju && `baju ${baju}`, rambut && `rambut ${rambut}`, tinggi && `tinggi ${tinggi}`, aksesori && `aksesori ${aksesori.join(', ') || 'tidak ada'}`, ...Object.entries(warna).map(([k, v]) => `warna ${k} ${v}`)].filter(Boolean);
  const tokoh = { ...asal, id, dasar, nama, keterangan: `Tokoh cerita ini, dibuat dari ${asal.nama}${beda.length ? ` dengan ${beda.join(', ')}` : ' tanpa perubahan'}.` };
  if (asal.hanyaSuara) return tokoh;
  const w = { ...asal.warna, ...warna };
  // sisi teduh mengikuti warna yang diganti
  for (const k of ['baju', 'kulit']) if (warna[k] && !warna[`${k}2`]) w[`${k}2`] = gelapkan(warna[k]);
  const gaya = rambut ?? asal.rambut;
  if (gaya.startsWith('kerudung')) w.kerudung ??= w.penutup ?? w.baju2;
  // kepala orang dewasa terlalu besar untuk badan setinggi anak: tangannya tidak sampai
  const badan = tinggi ? { ...asal.badan, tinggi, kepala: Math.min(asal.badan.kepala, 0.55 + 0.5 * tinggi) } : asal.badan;
  // plester adalah ciri Dimas sendiri
  return { ...tokoh, warna: w, rambut: gaya, baju: baju ?? asal.baju, badan, aksesori: aksesori ?? asal.aksesori.filter((a) => a !== 'plester') };
}

// Katalog dengan tokoh cerita ini: nama mengikuti cerita, dan pemain_khusus menjadi tokoh biasa. Id tidak pernah berubah.
export function katalogCerita(serial) {
  const katalog = loadCatalog(), { karakter } = katalog, asli = new Map(karakter);
  for (const { id, nama } of serial?.pemain ?? []) if (nama && karakter.has(id)) karakter.set(id, { ...asli.get(id), nama, namaAsli: asli.get(id).nama });
  for (const p of serial?.pemain_khusus ?? []) if (asli.has(p.dasar)) karakter.set(p.id, tokohKhusus(p, asli.get(p.dasar)));
  return katalog;
}
// pasangan nama pemain yang rupa dan suaranya sama persis
export function kembar(serial) {
  const catalog = katalogCerita(serial), ada = new Map(), hasil = [];
  for (const { id } of [...serial.pemain, ...serial.pemain_khusus]) {
    const { badan, warna, rambut, baju, aksesori, nama } = catalog.karakter.get(id), kunci = JSON.stringify([badan, warna, rambut, baju, aksesori, suaraTokoh(serial, id, catalog)]);
    if (ada.has(kunci)) hasil.push([ada.get(kunci), nama]);
    else ada.set(kunci, nama);
  }
  return hasil;
}
export const namaTokoh = (serial, id, catalog) => [...(serial?.pemain ?? []), ...(serial?.pemain_khusus ?? [])].find((p) => p.id === id && p.nama)?.nama
  ?? catalog.karakter.get(id)?.nama ?? id;

// ---------- suara terkunci ----------
// suara yang berlaku sekarang; bandingkan dengan suara yang dicatat saat merekam (belum dicatat di sini)
export function suaraTokoh(serial, id, catalog) {
  const khusus = serial.pemain_khusus.find((p) => p.id === id);
  return serial.pemain.find((p) => p.id === id)?.suara ?? khusus?.suara ?? catalog.karakter.get(khusus?.dasar ?? id)?.suara_bawaan ?? null;
}

// tokoh yang rekamannya sudah ada di salah satu episode
function terdengar(folder, s) {
  const id = new Set();
  for (let ep = 1; ep <= s.jumlahEpisode; ep++) {
    const sb = bacaNaskah(folder, ep);
    if (sb) for (const d of dialog(folder, ep, sb)) if (waktu(d.file) !== undefined) id.add(d.karakter);
  }
  return id;
}

function suaraBerganti(folder, s) {
  const catalog = loadCatalog(), disetujui = s.persetujuan.suaraPemain ?? {};
  return [...terdengar(folder, s)].filter((id) => JSON.stringify(suaraTokoh(s, id, catalog))
    !== JSON.stringify(disetujui[id] ?? catalog.karakter.get(id)?.suara_bawaan ?? null)).map((id) => namaTokoh(s, id, catalog));
}
const pesanSuara = (nama) => `Suara ${nama.join(', ')} diganti padahal sudah terdengar di cerita ini. Tanyakan pemilik: "Apakah suara baru ${nama.join(', ')} sudah setuju?" Setelah setuju, panggil catat_persetujuan jenis "pemain" (atau kembalikan suara lama dengan atur_pemain).`;
function cekSuara(folder, s) {
  const nama = suaraBerganti(folder, s);
  if (nama.length) throw new Error(pesanSuara(nama));
}

// ---------- naskah dan persetujuan ----------
// nilai(storyboard) boleh menolak naskah yang sah dengan melempar galat, sebelum apa pun ditulis
export function saveScript(folder, ep, storyboard, nilai) {
  const s = wajib(folder);
  cekGiliran(s, ep);
  const ada = bacaNaskah(folder, ep);
  requireApproved(folder, 'konsep');
  cekSuara(folder, s);
  if (ep === 1 && !ada) for (const jenis of ['gaya', 'pemain']) requireApproved(folder, jenis);
  // untuk kilas_balik: semua adegan dari episode yang sudah ditutup
  const adeganLama = s.episode.flatMap((e) => (bacaNaskah(folder, e.ep)?.adegan ?? []).map((a) => ({ episode: e.ep, adegan: a.id })));
  const hasil = validateStoryboard(storyboard, katalogCerita(s), { episodeTerakhir: ep === s.jumlahEpisode, adeganLama });
  if (hasil.ok && storyboard.episode !== ep) hasil.kesalahan.push({ lokasi: 'episode', pesan: `Naskah berisi episode ${storyboard.episode}, padahal disimpan sebagai episode ${ep}.` });
  if (hasil.kesalahan.length) {
    throw Object.assign(new Error(`Naskah ditolak:\n${hasil.kesalahan.map((k) => `- ${k.lokasi}: ${k.pesan}`).join('\n')}`), { kesalahan: hasil.kesalahan });
  }
  nilai?.(storyboard);
  // tidak ditulis ulang bila sama, supaya preview yang sudah ada tidak dianggap basi
  if (JSON.stringify(ada) !== JSON.stringify(storyboard)) tulisJson(fileNaskah(folder, ep), storyboard);
  return { peringatan: hasil.peringatan };
}

const perEpisode = (jenis) => jenis === 'naskah' || jenis === 'preview';
const kunci = (jenis, ep) => (perEpisode(jenis) ? `${jenis}:${ep}` : jenis);
const tanpaNama = (list) => list.map(({ nama, ...p }) => p);

// SHA-256 isi yang sedang berlaku, atau null bila belum ada yang bisa disetujui
function sidik(folder, s, jenis, ep) {
  if (!JENIS.includes(jenis)) throw new Error(`Jenis persetujuan "${jenis}" tidak dikenal. Pilihan: ${JENIS.join(', ')}.`);
  if (jenis === 'konsep') return s.garisBesar.length < s.jumlahEpisode ? null : sha(JSON.stringify(ISI_KONSEP.map((k) => s[k] ?? null)));
  if (jenis === 'gaya') return s.gaya ? sha(JSON.stringify(s.gaya)) : null;
  if (jenis === 'pemain') return s.pemain.length || s.persetujuan.suaraPemain ? sha(JSON.stringify([tanpaNama(s.pemain), tanpaNama(s.pemain_khusus)])) : null;
  cekEp(s, ep);
  const sb = bacaNaskah(folder, ep);
  if (!sb) return null;
  // menjaga kuota suara: naskah dengan jenis akhir yang salah tidak boleh lolos
  if (!sudahTutup(s, ep) && !akhirCocok(s, ep, sb)) throw new Error(pesanAkhir(s, ep));
  if (jenis === 'naskah') return sha(JSON.stringify(sb));
  if (!previewBaru(folder, ep, sb)) return null;
  return sha(JSON.stringify(sb), ...[join(folderEpisode(folder, ep), 'preview.mp4'), ...barisSuara(folder, ep, sb)].map((f) => readFileSync(f)));
}
const disetujui = (folder, s, jenis, ep) => {
  const h = sidik(folder, s, jenis, ep);
  return h !== null && s.persetujuan[kunci(jenis, ep)] === h;
};

const sebutan = (jenis, ep) => (perEpisode(jenis) ? `${jenis} episode ${ep}` : jenis);

export function approve(folder, jenis, ep) {
  const s = wajib(folder);
  if (jenis === 'preview') requireApproved(folder, 'naskah', ep);
  const h = sidik(folder, s, jenis, ep);
  if (h === null && jenis === 'konsep') throw new Error(`Konsep belum bisa disetujui: "garisBesar" harus berisi satu isi per episode (${s.garisBesar.length} dari ${s.jumlahEpisode}). Lengkapi dengan simpan_konsep.`);
  if (h === null) {
    throw new Error(`Belum ada ${sebutan(jenis, ep)} yang bisa disetujui.${jenis === 'preview' ? ' Preview belum dibuat atau lebih lama dari naskah/suara: buat lagi dengan buka_preview.' : ''}`);
  }
  s.persetujuan[kunci(jenis, ep)] = h;
  if (jenis === 'pemain') {
    const berganti = suaraBerganti(folder, s).length, catalog = loadCatalog();
    s.persetujuan.suaraPemain = Object.fromEntries([...s.pemain, ...s.pemain_khusus].map((p) => [p.id, suaraTokoh(s, p.id, catalog)]));
    const terbuka = s.episode.length + 1;
    // naskah ditandai baru supaya preview bersuara lama harus dibuat ulang (rekaman tidak dihapus)
    if (berganti && waktu(fileNaskah(folder, terbuka)) !== undefined) utimesSync(fileNaskah(folder, terbuka), new Date(), new Date());
  }
  simpan(folder, s);
}

export function requireApproved(folder, jenis, ep) {
  const s = wajib(folder);
  // episode tertutup tidak dibuka lagi
  if (perEpisode(jenis) && !sudahTutup(s, ep)) cekSuara(folder, s);
  if (!disetujui(folder, s, jenis, ep)) {
    throw new Error(`${sebutan(jenis, ep)} belum disetujui, atau isinya berubah sejak disetujui. Tunjukkan ke pemilik, lalu catat dengan catat_persetujuan.`);
  }
}

// jumlah episode bisa berubah sesudah naskah disimpan
const akhirCocok = (s, ep, sb) => (ep === s.jumlahEpisode) === (sb.akhir.jenis === 'tuntas');
const pesanAkhir = (s, ep) => `Jenis akhir naskah tidak cocok lagi dengan jumlah episode (${s.jumlahEpisode}). ${ep === s.jumlahEpisode
  ? `Tulis akhir episode ${ep} yang menjawab semua pertanyaan, ubah "akhir.jenis" menjadi "tuntas"`
  : `Episode ${ep} bukan lagi episode terakhir. Tulis dialog dan shot terakhir yang baru, supaya tertinggal satu pertanyaan baru untuk episode ${ep + 1}. Lalu ubah "akhir.jenis" menjadi akhir menggantung: terpotong, rahasia, pilihan, atau pertanyaan`}, dan kirim simpan_naskah lagi. Naskah lengkapnya dibaca dengan ingat_cerita {"naskah": ${ep}}.`;

// ---------- menutup episode ----------
const perTokoh = (isi) => z.record(z.string(), isi);
export const CATATAN = z.strictObject({
  ringkasan: teks,
  kejadian: z.array(z.strictObject({ adegan: teks, isi: teks, tokoh: z.array(teks).default([]), tempat: teks.optional(), barang: z.array(teks).default([]) })).min(1),
  faktaTokoh: perTokoh(z.array(teks)).default({}),
  keadaanTokoh: perTokoh(z.string()).default({}),
  dijawab: z.array(teks).default([]),
  memajukan: z.array(z.strictObject({ id: teks, kemajuan: teks })).default([]),
  gantungBaru: z.array(z.strictObject({ id: teks, pertanyaan: teks, rencanaEpisode: z.int() })).default([]),
});

export function closeEpisode(folder, ep, data) {
  const s = wajib(folder);
  cekGiliran(s, ep);
  const c = periksa(CATATAN, data, 'catatan episode');
  requireApproved(folder, 'preview', ep);
  const sb = bacaNaskah(folder, ep);
  if (!finalBaru(folder, ep)) throw new Error(`Video final episode ${ep} belum ada atau lebih lama dari preview. Jalankan render_episode dulu.`);

  for (const k of c.kejadian) {
    const adegan = sb.adegan.find((a) => a.id === k.adegan);
    if (!adegan) throw new Error(`kejadian menunjuk adegan "${k.adegan}" yang tidak ada di naskah. Pilihan: ${sb.adegan.map((a) => a.id).join(', ')}.`);
    k.tempat ??= adegan.latar ?? sb.latar_default;
  }

  const terakhir = ep === s.jumlahEpisode;
  const terbuka = s.gantung.filter((g) => g.status === 'terbuka');
  const lama = (id) => {
    const g = terbuka.find((x) => x.id === id && x.dariEpisode < ep);
    if (!g) throw new Error(`Tidak ada gantung terbuka dengan id "${id}". Yang terbuka: ${terbuka.map((x) => x.id).join(', ') || '(tidak ada)'}.`);
    return g;
  };
  c.memajukan.forEach((m) => lama(m.id));
  for (const g of c.dijawab.map(lama)) Object.assign(g, { status: 'dijawab', dijawabDi: ep });
  if (terbuka.some((g) => g.dariEpisode < ep) && !c.dijawab.length && !c.memajukan.length) {
    throw new Error(`Episode ${ep} wajib menjawab ("dijawab") atau memajukan ("memajukan") minimal satu gantung lama: ${terbuka.map((g) => g.id).join(', ')}.`);
  }

  if (terakhir) {
    if (c.gantungBaru.length) throw new Error('Episode terakhir tidak boleh punya "gantungBaru".');
    const sisa = s.gantung.filter((g) => g.status === 'terbuka');
    if (sisa.length) throw new Error(`Episode terakhir harus menjawab semua pertanyaan. Masih terbuka: ${sisa.map((g) => `${g.id} (${g.pertanyaan})`).join(', ')}.`);
  } else if (!c.gantungBaru.length) {
    throw new Error('Episode ini berakhir menggantung, jadi "gantungBaru" wajib berisi minimal satu pertanyaan.');
  }
  for (const g of c.gantungBaru) {
    if (s.gantung.some((x) => x.id === g.id)) throw new Error(`Id gantung "${g.id}" sudah dipakai.`);
    if (g.rencanaEpisode <= ep || g.rencanaEpisode > s.jumlahEpisode) throw new Error(`rencanaEpisode gantung "${g.id}" harus dari ${ep + 1} sampai ${s.jumlahEpisode}.`);
    s.gantung.push({ ...g, dariEpisode: ep, status: 'terbuka' });
  }

  // serial.json ditulis terakhir: episode baru dianggap tutup setelah catatannya aman
  tulisJson(join(folderEpisode(folder, ep), 'catatan.json'), c);
  s.episode.push({ ep, judul: sb.judul, ringkasan: c.ringkasan, keadaanTokoh: c.keadaanTokoh });
  simpan(folder, s);
}

// ---------- ingatan ----------
const catatanSemua = (folder, s) => (s?.episode ?? []).map((e) => {
  const path = join(folderEpisode(folder, e.ep), 'catatan.json'), c = bacaJson(path);
  if (!c) throw new Error(`File "${path}" hilang, padahal episode ${e.ep} sudah ditutup.`);
  return { ...e, ...c };
});

export function ingatan(folder) {
  const s = openSeries(folder), catalog = loadCatalog();
  const semua = catatanSemua(folder, s);
  const faktaTokoh = {}, keadaanTokoh = {};
  for (const c of semua) {
    for (const [id, fakta] of Object.entries(c.faktaTokoh)) faktaTokoh[id] = [...new Set([...(faktaTokoh[id] ?? []), ...fakta])];
    Object.assign(keadaanTokoh, c.keadaanTokoh);
  }
  return {
    episode: semua.map(({ ep, judul, ringkasan, kejadian }) => ({ ep, judul, ringkasan, kejadian })),
    // tokoh yang pernah disebut ikut, walau tidak ada di daftar pemain
    nama: Object.fromEntries([...new Set([...(s?.pemain ?? []), ...(s?.pemain_khusus ?? [])].map((p) => p.id).concat(
      semua.flatMap((c) => [...c.kejadian.flatMap((k) => k.tokoh), ...Object.keys(c.faktaTokoh), ...Object.keys(c.keadaanTokoh)])))].map((id) => [id, namaTokoh(s, id, catalog)])),
    faktaTokoh,
    keadaanTokoh,
    gantungTerbuka: (s?.gantung ?? []).filter((g) => g.status === 'terbuka')
      .map((g) => ({ ...g, kemajuan: semua.flatMap((c) => c.memajukan.filter((m) => m.id === g.id).map((m) => m.kemajuan)) })),
  };
}

export function cariIngatan(folder, kata) {
  const q = String(kata ?? '').trim().toLowerCase();
  if (!q) return [];
  const s = openSeries(folder), catalog = loadCatalog();
  const nama = (id) => [id, namaTokoh(s, id, catalog)];
  const cocok = (...isi) => isi.some((t) => t.toLowerCase().includes(q));
  const tanpaAdegan = (ep, isi, tokoh = []) => ({ ep, adegan: null, isi, tempat: null, tokoh, barang: [] });
  return catatanSemua(folder, s).flatMap(({ ep, ringkasan, kejadian, faktaTokoh }) => [
    ...(cocok(ringkasan) ? [tanpaAdegan(ep, ringkasan)] : []),
    ...kejadian.filter((k) => cocok(k.isi, k.tempat, ...k.barang, ...k.tokoh.flatMap(nama))).map((k) => ({ ep, ...k })),
    ...Object.entries(faktaTokoh).flatMap(([id, fakta]) => fakta.filter((f) => cocok(f, ...nama(id))).map((f) => tanpaAdegan(ep, f, [id]))),
  ]);
}

// ---------- langkah berikutnya ----------
const UBAH = {
  konsep: 'simpan_konsep dengan bagian yang berubah', gaya: 'simpan_konsep "gaya"', pemain: 'atur_pemain dengan daftar lengkap', naskah: 'baca naskah lengkapnya dengan ingat_cerita {"naskah": <ep>}, ubah bagian itu saja, lalu simpan_naskah',
  preview: 'ingat_cerita {"naskah": <ep>} lalu simpan_naskah untuk dialog, adegan, atau gerakan; buat_suara dengan "ulang" untuk baris suara yang kurang bagus (id baris terlihat bila buat_suara dipanggil tanpa "ulang"); simpan_konsep "gaya" untuk warna subtitle, ukuran subtitle, atau suasana',
};
// setuju = jenis persetujuan yang sedang ditunggu; tidak ada berarti langkahnya sendiri belum dikerjakan
export function nextStep(folder) {
  const s = openSeries(folder);
  const langkah = (nama, ep, pesan, setuju) => ({ langkah: nama, ep, pesan, ...(setuju && { setuju }) });
  if (!s) return langkah('konsep', 1, 'Belum ada cerita. Wawancarai pemilik satu pertanyaan sekali tanya, lalu tawarkan 3 premis yang berbeda, lalu simpan dengan simpan_konsep: "judul", "jumlahEpisode", dan "garisBesar" (satu isi per episode).');
  const ep = s.episode.length + 1;
  if (ep > s.jumlahEpisode) {
    const sisa = s.gantung.filter((g) => g.status === 'terbuka').map((g) => `${g.id} (${g.pertanyaan})`);
    return langkah('selesai', s.jumlahEpisode, sisa.length
      ? `Semua episode sudah ditutup, tetapi pertanyaan ini belum dijawab: ${sisa.join(', ')}. Minta pemilik menambah episode (simpan_konsep "jumlahEpisode") untuk menjawabnya.`
      : 'Semua episode sudah ditutup. Tanyakan pemilik: mau menambah episode (simpan_konsep "jumlahEpisode") atau sudah cukup?');
  }
  const ok = (jenis) => disetujui(folder, s, jenis, ep);
  const minta = (nama, apa, jenis = nama) => langkah(nama, ep, `Tunjukkan ${apa} ke pemilik dan tanyakan: "Apakah ${apa} ini sudah setuju?" Setelah pemilik menyatakan setuju di chat, panggil catat_persetujuan jenis "${jenis}"${perEpisode(jenis) ? ` episode ${ep}` : ''}. Bila pemilik ingin mengubah: ${UBAH[jenis].replace('<ep>', ep)}.`, jenis);

  if (s.garisBesar.length < s.jumlahEpisode) return langkah('konsep', ep, `Tulis garis besar semua episode (${s.jumlahEpisode} isi, satu per episode), lalu simpan dengan simpan_konsep "garisBesar".`);
  if (!ok('konsep')) return minta('konsep', 'konsep dan garis besar semua episode');
  const berganti = suaraBerganti(folder, s);
  if (berganti.length) return langkah('pemain', ep, pesanSuara(berganti), 'pemain');
  const sb = bacaNaskah(folder, ep);
  if (ep === 1 && !sb) {
    if (!s.gaya) return langkah('gaya', ep, 'Tawarkan pilihan gaya (warna subtitle, ukuran subtitle, suasana) dengan contoh_gambar, lalu simpan pilihan pemilik dengan simpan_konsep "gaya".');
    if (!ok('gaya')) return minta('gaya', 'gaya');
    if (!s.pemain.length) return langkah('pemain', ep, 'Tawarkan karakter dan suaranya (daftar_pustaka, contoh_gambar), lalu simpan pilihan pemilik dengan atur_pemain.');
    if (!ok('pemain')) return minta('pemain', 'daftar pemain');
  }
  if (!sb) return langkah('naskah', ep, `Tulis naskah episode ${ep}${ep > 1 ? ', baca dulu ingatan episode sebelumnya dengan ingat_cerita,' : ''} lalu simpan dengan simpan_naskah.`);
  if (!akhirCocok(s, ep, sb)) return langkah('naskah', ep, pesanAkhir(s, ep));
  if (!ok('naskah')) return minta('naskah', `naskah episode ${ep}`, 'naskah');
  if (!barisSuara(folder, ep, sb).every((f) => waktu(f) !== undefined)) return langkah('suara', ep, `Beri tahu pemilik jumlah huruf dialog, lalu buat suara episode ${ep} dengan buat_suara.`);
  if (!previewBaru(folder, ep, sb)) return langkah('preview', ep, `Buat preview episode ${ep}: jalankan buat_suara dulu (hanya baris yang berubah yang dibuat ulang), lalu buka_preview.`);
  if (!ok('preview')) return minta('preview', `preview episode ${ep}`, 'preview');
  if (!finalBaru(folder, ep)) return langkah('render', ep, `Render video final episode ${ep} dengan render_episode, pantau dengan cek_tugas.`);
  return langkah('tutup', ep, `Tutup episode ${ep} dengan tutup_episode: ringkasan, kejadian per adegan, fakta dan keadaan tokoh, serta pertanyaan yang dijawab, dimajukan, dan baru.`);
}
