// Server MCP "studio-animasi": 15 alat yang menuntun AI membuat episode bersama pemilik, langkah demi langkah.
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { setTimeout as jeda } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, GetPromptRequestSchema, ListPromptsRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { CUACA } from '../engines/animation/src/stage/langit.js';
import { loadCatalog } from '../library/catalog.mjs';
import { PEKERJA, bacaTugas, dijalankanLangsung, kerjakan, mulaiTugas, semuaTugas } from './lib/jobs.mjs';
import { CATATAN, KONSEP, approve, cariIngatan, closeEpisode, fileFinal, folderEpisode, bacaJson, ingatan, katalogCerita, kembar, namaTokoh, nextStep, openSeries, requireApproved, saveConcept, saveScript, setCast, tulisJson } from './lib/series.mjs';
import { LULUS, nilaiNaskah } from './lib/penilai.mjs';
import { EFEK, EMOSI, GAYA as GAYA_SUARA, bentuk as NASKAH, perbaikiNama } from './lib/storyboard.mjs';
import { UKURAN_SUBTITLE, WARNA_SUBTITLE, buildTimeline, idBaris } from './lib/timeline.mjs';
import { catatRencana, planVoice, rencanaAda } from './lib/voice.mjs';
import { readWav } from './lib/wav.mjs';

const AKAR = fileURLToPath(new URL('../', import.meta.url));
const FOLDER = resolve(AKAR, process.env.STUDIO_CERITA || 'cerita');
const PANDUAN = join(AKAR, 'panduan');
// batas: klien MCP umumnya menyerah sesudah 60 detik. Diekspor bersama jawab() hanya untuk test.
export const pilihan = { pekerja: PEKERJA, tahan: 20_000, batas: 45_000 };

// ---------- keadaan cerita ----------
const terbuka = (s) => (s?.episode.length ?? 0) + 1;
// folder episode tempat tugas dicatat; aset boleh dibuat sebelum ada cerita dan sesudah episode terakhir
const epTugas = (s) => Math.min(terbuka(s), s?.jumlahEpisode ?? 1);
const fileNaskah = (ep) => join(folderEpisode(FOLDER, ep), 'storyboard.json');
const fileNilai = (ep) => join(folderEpisode(FOLDER, ep), 'penilaian.json');
const fileDibaca = (ep) => join(folderEpisode(FOLDER, ep), 'ingatan-dibaca.json');
const belumIngat = (ep) => ep > 1 && !existsSync(fileDibaca(ep));
const galat = (pesan, lain) => Object.assign(new Error(pesan), lain);

function wajib() {
  const s = openSeries(FOLDER);
  if (!s) throw galat('Cerita belum ada. Simpan konsepnya dulu dengan simpan_konsep.');
  return s;
}
// episode yang sedang dikerjakan; nomor lain ditolak karena episode harus urut
function episodeIni(ep) {
  const s = wajib(), buka = terbuka(s);
  if (buka > s.jumlahEpisode) throw galat('Semua episode sudah ditutup. Tambah "jumlahEpisode" dengan simpan_konsep bila pemilik ingin melanjutkan.');
  if (ep !== undefined && ep !== buka) throw galat(`Episode yang sedang dikerjakan adalah ${buka}, bukan ${ep}.`);
  return { s, ep: buka };
}
function cekPilihan(apa, id, daftar) {
  const semua = [...daftar];
  if (!semua.includes(id)) throw galat(`${apa} "${id}" tidak ada. Pilihan: ${semua.join(', ')}.`, { ulang: true });
}
const semuaSuasana = (catalog) => [...new Set([...catalog.latar.values()].flatMap((l) => l.suasana))];
// pilihan baru di atas pilihan yang tersimpan, supaya mengganti satu hal tidak menghapus yang lain
function gabungGaya(s, baru, catalog) {
  if (baru?.suasana) cekPilihan('Suasana', baru.suasana, semuaSuasana(catalog));
  return { ...(s?.gaya && typeof s.gaya === 'object' && s.gaya), ...baru };
}
const tampil = (catalog) => [...catalog.karakter.values()].filter((k) => !k.hanyaSuara).map((k) => k.id);

function rencanaSuara(ep, ulang) {
  let modelEnv;
  // hanya satu nilai yang diambil; isi .env lainnya tidak pernah dipakai atau ditampilkan
  try { modelEnv = parseEnv(readFileSync(join(AKAR, '.env'), 'utf8')).ELEVENLABS_MODEL_ID; } catch { /* .env belum dibuat */ }
  return planVoice(FOLDER, ep, { modelEnv, ulang });
}

// ---------- langkah berikutnya ----------
const TANYA = {
  konsep: (ep, s) => `Garis besar "${s.judul}": ${s.garisBesar.map((g, i) => `${i + 1}. ${typeof g === 'string' ? g : JSON.stringify(g)}`).join(' ')} Setuju dengan garis besar ini, atau ada yang diubah?`,
  gaya: () => 'Apakah gaya ini sudah setuju, atau mau mencoba pilihan lain?',
  pemain: () => 'Apakah daftar pemain dan suaranya ini sudah setuju, atau ada yang diganti?',
  naskah: (ep) => {
    let huruf;
    try { ({ huruf } = rencanaSuara(ep)); } catch { /* suara belum bisa dihitung: anggap memakai kredit */ }
    return `Apakah naskah episode ${ep} ini sudah setuju, atau ada dialog yang diubah? ${huruf === 0 ? 'Semua suaranya sudah ada dan dipakai lagi tanpa kredit.' : 'Setelah ini suara dibuat dengan kredit ElevenLabs.'}`;
  },
  preview: (ep) => `Silakan tonton ${join(folderEpisode(FOLDER, ep), 'preview.mp4')}. Apakah sudah setuju untuk dibuat video akhirnya, atau ada yang diubah?`,
};
// agent kecil sering mencatat pilihan premis sebagai persetujuan konsep
const PESAN_KONSEP = 'Tunjukkan garis besar semua episode, tanyakan isi "tanya_pemilik", lalu berhenti dan tunggu. Memilih premis atau menjawab pertanyaan lain bukan persetujuan. Panggil catat_persetujuan jenis "konsep" hanya dengan jawaban sesudah pertanyaan itu, misalnya "ya", "oke", "setuju", atau "lanjut". Bila pemilik ingin mengubah: simpan_konsep dengan bagian yang berubah.';
// agent yang lemah tidak mencari panduan sendiri, jadi setiap langkah menyebut panduannya
const TOPIK = {
  simpan_konsep: 'wawancara', atur_pemain: 'dunia-tokoh', simpan_naskah: 'penulis-cerita', ingat_cerita: 'kilas-balik', catat_persetujuan: 'persetujuan',
  buat_suara: 'suara', tutup_episode: 'tutup-episode', ajukan_aset: 'aset-baru',
};
function tanyaTutup() {
  const ep = terbuka(openSeries(FOLDER));
  return `Video akhir episode ${ep} sudah jadi: ${fileFinal(FOLDER, ep)}. Sudah ditonton dan cocok? Setelah episode ini ditutup, naskah, suara, dan videonya tidak bisa diubah lagi. Boleh ditutup sekarang?`;
}
// menutup episode tidak bisa dibatalkan, jadi langkah itu selalu membawa pertanyaannya
function arah(alat, pesan, { contoh = ALAT[alat].contoh(), tanya = alat === 'tutup_episode' ? tanyaTutup() : null, topik = contoh.gaya ? 'gaya' : TOPIK[alat] } = {}) {
  return { alat, contoh, tanya_pemilik: tanya, pesan: topik ? `${pesan} Belum membaca caranya? Panggil panduan ${JSON.stringify({ topik })}.` : pesan };
}

const dibayar = ({ baris }) => baris.filter((b) => b.perlu && !b.gratis);
function langkahSuara(ep) {
  let rencana;
  try { rencana = rencanaSuara(ep); } catch (e) { return e.tokohHilang ? tokohHilang(e).langkah : arah('atur_pemain', e.message, { tanya: `${e.message} Suara mana yang dipakai sebagai gantinya? Beri voice_id dari akun ElevenLabs, atau pilih tokoh lain.` }); }
  if (!rencana.kurang.length) return null;
  if (!rencana.huruf) return arah('buat_suara', `Panggil buat_suara untuk memasang ${rencana.kurang.length} rekaman episode ${ep} yang sudah ada di tempatnya yang baru. Tidak memakai kredit.`, { contoh: { episode: ep } });
  return arah('buat_suara', `Panggil buat_suara untuk melihat rencana suara episode ${ep}: ${dibayar(rencana).length} baris, ${rencana.huruf} huruf. Belum ada kredit yang terpakai.`, { contoh: { episode: ep } });
}

function langkahCerita() {
  const { langkah, ep, pesan, setuju } = nextStep(FOLDER), s = openSeries(FOLDER);
  // profil atau model suara bisa berganti sesudah preview, misalnya lewat pembaruan repo
  const suara = (setuju === 'preview' || ['suara', 'preview', 'render'].includes(langkah)) && langkahSuara(ep);
  if (suara) return suara;
  if (setuju) {
    return arah('catat_persetujuan', setuju === 'konsep' ? PESAN_KONSEP : pesan, { tanya: TANYA[setuju](ep, s), contoh: { jenis: setuju, ...(['naskah', 'preview'].includes(setuju) && { episode: ep }), kata_pemilik: SALIN } });
  }
  switch (langkah) {
    case 'konsep': return s
      ? arah('simpan_konsep', pesan, { contoh: { garisBesar: Array.from({ length: s.jumlahEpisode }, (_, i) => s.garisBesar[i] ?? `Isi episode ${i + 1}`) } })
      : arah('simpan_konsep', `${pesan} Contoh ini hanya bentuk, jangan ditiru isinya.`, { tanya: 'Cerita seperti apa yang ingin dibuat? Misalnya: 1. lucu, 2. horor, 3. kisah hidup, 4. edukasi.' });
    case 'gaya': return arah('simpan_konsep', pesan, { contoh: { gaya: contohGaya() }, tanya: `Pilih gaya video. Warna subtitle: ${Object.keys(WARNA_SUBTITLE).join(', ')}. Ukuran subtitle: ${Object.keys(UKURAN_SUBTITLE).join(', ')}. Suasana bawaan: ${semuaSuasana(loadCatalog()).join(', ')}.` });
    case 'pemain': return arah('atur_pemain', pesan, { tanya: 'Siapa saja tokoh yang dipakai, dan apakah ada nama yang ingin diganti?' });
    case 'naskah': {
      if (belumIngat(ep)) return arah('ingat_cerita', `Baca ingatan episode sebelumnya sebelum menulis naskah episode ${ep}.`, { contoh: {} });
      const ada = bacaJson(fileNaskah(ep));
      // jenis akhir tidak cocok lagi dengan jumlah episode: naskah yang ada tinggal dibetulkan
      return arah('simpan_naskah', ada ? pesan : `Tulis naskah episode ${ep}, lalu simpan dengan simpan_naskah. Contoh ini hanya bentuk satu adegan dan ditolak bila dikirim apa adanya: satu episode berisi 11-16 baris dialog pendek dan 62-75 detik, dengan satu kejadian yang terlihat.`, ada ? { contoh: { naskah: { ...ada, akhir: contohAkhir(s, ep) } } } : {});
    }
    case 'suara': case 'preview': return arah('buka_preview', `Suara episode ${ep} sudah lengkap. Buat preview dengan buka_preview.`, { contoh: { episode: ep } });
    case 'render': return arah('render_episode', pesan, { contoh: { episode: ep } });
    case 'tutup': return arah('tutup_episode', `Tunggu jawaban pemilik: episode yang ditutup tidak bisa diubah lagi. Bila pemilik setuju: ${pesan} Bila ada yang ingin diubah: baca naskahnya dengan ingat_cerita {"naskah": ${ep}}, ubah, lalu simpan_naskah; untuk satu baris suara, buat_suara dengan "ulang".`);
    default: return arah('simpan_konsep', pesan, { contoh: { jumlahEpisode: ep + 1, garisBesar: [...s.garisBesar.slice(0, ep).map(String), `Isi episode ${ep + 1}`] }, tanya: 'Semua episode sudah selesai. Mau menambah episode, atau sudah cukup?' });
  }
}
// kelanjutan bila pemilik memilih rekaman lama; status_serial tidak dipakai karena mengulang pesan tugas yang gagal
function lanjutLama() {
  const { alat, tanya_pemilik } = langkahCerita();
  return alat === 'tutup_episode' ? `tanyakan dulu ke pemilik: "${tanya_pemilik}" Hanya bila pemilik setuju, panggil tutup_episode` : `lanjutkan dengan ${alat}`;
}
// [pola pesan voice.mjs, pertanyaan untuk pemilik]
const PULIH_SUARA = [
  [/^Kuota atau kredit/, 'Pilih: 1. tunggu kuota bulan baru, 2. tambah kredit di situs ElevenLabs, 3. pendekkan dialog di naskah (ingat_cerita "naskah", lalu simpan_naskah).'],
  [/^Kunci API ElevenLabs tidak punya izin/, 'Buka situs ElevenLabs, beri kunci itu izin "Text to Speech", lalu kabari bila sudah.'],
  [/^Kunci API ditolak/, 'Isi ELEVENLABS_API_KEY di file .env dengan kunci yang benar, simpan, lalu kabari bila sudah. Jangan kirim kuncinya lewat chat.'],
  [/^Tidak bisa terhubung/, 'Periksa sambungan internet, lalu kabari bila sudah.'],
];
// tugas terakhir bila gagal; naskah, pilihan, atau persetujuan yang disimpan sesudahnya menghapus kegagalan itu
function gagalTerakhir() {
  const ep = epTugas(openSeries(FOLDER)), semua = semuaTugas(FOLDER, ep).filter((t) => !t.aset), t = semua.at(-1);
  if (t?.status !== 'gagal') return null;
  const berubah = [join(FOLDER, 'serial.json'), fileNaskah(ep)].some((f) => statSync(f, { throwIfNoEntry: false })?.mtimeMs > Date.parse(t.mulai));
  const lalu = semua.findLast((x) => x !== t && x.jenis === t.jenis), inti = (x) => x.pesan.replace(/\d+/g, '');
  if (berubah) return null;
  // baris yang sudah terpasang sejak tugas dimulai sudah dibayar dan tidak diulang lagi
  const sisa = t.ulang?.filter((id) => t.hasil?.kurang.includes(id) || !(statSync(join(folderEpisode(FOLDER, ep), 'suara', `${id}.wav`), { throwIfNoEntry: false })?.mtimeMs >= Date.parse(t.mulai)));
  if (t.jenis === 'suara' && !sisa?.length && !langkahSuara(ep)) return null;
  return { ...t, ulang: sisa?.length ? sisa : undefined, berulang: lalu?.status === 'gagal' && inti(lalu) === inti(t) };
}
function langkahGagal({ jenis, ep, pesan, ulang, hasil, berulang }) {
  const alat = { suara: 'buat_suara', preview: 'buka_preview', render: 'render_episode' }[jenis], contoh = { episode: ep, ...(ulang && { ulang }) };
  const dua = berulang ? 'Sudah gagal dua kali dengan sebab yang sama. ' : '', lama = ulang ? ` Rekaman lama tetap dipakai; bila pemilik memilih rekaman lama, ${lanjutLama()}.` : '';
  if (/^Suara atau model tidak tersedia/.test(pesan)) {
    const nama = rencanaSuara(ep, ulang).baris.find((b) => b.id === hasil?.kurang[0])?.nama;
    return arah('atur_pemain', `${dua}Tanyakan pemilik suara penggantinya, lalu isi "suara" tokoh itu dengan atur_pemain.${lama}`, { tanya: `${nama ? `Suara ${nama}: ` : ''}${pesan} Beri voice_id lain dari akun ElevenLabs, atau pilih tokoh lain.` });
  }
  const periksa = /^Tugas terputus/.test(pesan) ? 'Biarkan aplikasi ini terbuka dan komputer menyala sampai tugas selesai' : jenis === 'suara' ? 'Periksa ruang disk dan tutup program yang membuka file suara' : 'Periksa ruang disk, tutup pemutar video dan program berat, dan pastikan internet tersambung bila browser render belum terunduh';
  const pilihan = (jenis === 'suara' && PULIH_SUARA.find(([pola]) => pola.test(pesan))?.[1]) || (berulang ? `${periksa}, lalu mulai ulang aplikasi ini. Kabari bila sudah.` : 'Boleh dicoba sekali lagi?');
  return berulang
    ? arah('status_serial', `${dua}Jangan mencoba lagi sebelum pemilik menjawab. Setelah sebabnya diperbaiki, panggil ${alat} ${JSON.stringify(contoh)}.${lama}`, { tanya: `${pesan} ${pilihan}` })
    : arah(alat, `Sampaikan sebabnya ke pemilik dan tunggu jawabannya, lalu panggil ${alat}.${lama}`, { contoh, tanya: `${pesan} ${pilihan}` });
}
const langkahTugas = (id, jenis) => arah('cek_tugas', `Tugas ${id} berjalan atau menunggu giliran. Panggil cek_tugas sampai statusnya "selesai" atau "gagal".${jenis === 'aset' ? ' Setelah selesai, tunjukkan gambar contoh yang baru ke pemilik dan tanyakan lagi, juga bila draf sebelumnya sudah disetujui.' : ''}`, { contoh: { tugas: id } });
function langkahBerikut() {
  try {
    const jalan = semuaTugas(FOLDER, epTugas(openSeries(FOLDER))).findLast((t) => t.status === 'jalan');
    if (jalan) return langkahTugas(jalan.id, jalan.jenis);
    const gagal = gagalTerakhir();
    return gagal ? langkahGagal(gagal) : langkahCerita();
  } catch (e) {
    return arah('status_serial', e.message, { tanya: `Data cerita tidak bisa dibaca. Beri tahu pemilik: ${e.message}` });
  }
}

// ---------- contoh isi menurut keadaan cerita ----------
const SALIN = '<salin kata-kata pemilik di chat>';
// contoh tidak boleh menggagalkan jawaban, juga saat serial.json rusak
const serialAtauNull = () => { try { return openSeries(FOLDER); } catch { return null; } };
const contohGaya = () => ({ subtitle_warna: 'kuning', subtitle_ukuran: 'sedang', suasana: semuaSuasana(loadCatalog())[0] });
const contohAkhir = (s, ep) => ({ jenis: ep === (s?.jumlahEpisode ?? 1) ? 'tuntas' : 'terpotong' });
function duaTokoh(s, catalog) {
  const ada = tampil(catalog);
  return [...new Set([...[...(s?.pemain ?? []), ...(s?.pemain_khusus ?? [])].map((p) => p.id).filter((id) => ada.includes(id)), ...ada])].slice(0, 2);
}
function contohNaskah() {
  const s = serialAtauNull(), ep = terbuka(s), catalog = katalogCerita(s), [a, b] = duaTokoh(s, catalog), [latar] = catalog.latar.values();
  return {
    episode: ep, judul: 'Judul episode', latar_default: latar.id,
    adegan: [{
      id: 'a01', suasana: latar.suasana[0], cuaca: 'cerah', musik: 'santai', pemain: [{ karakter: a, posisi: 'kiri' }, { karakter: b, posisi: 'kanan' }],
      shot: [
        { kamera: `dekat:${a}`, dialog: { karakter: a, teks: 'Kalimat pertama yang berisi masalah!', emosi: 'nervous', tekanan: ['masalah'] }, aksi: [{ karakter: a, gerakan: 'kaget', ekspresi: 'panik', pada: 'kata:masalah' }], sfx: [{ id: 'deg' }] },
        { kamera: 'berdua', durasi: 2, aksi: [{ karakter: b, gerakan: 'lipat-tangan', ekspresi: 'sinis' }] },
      ],
    }],
    akhir: contohAkhir(s, ep),
  };
}
function idGantung(s) {
  for (let i = 1; ; i++) if (!s?.gantung.some((g) => g.id === `g${i}`)) return `g${i}`;
}
function contohCatatan() {
  const s = serialAtauNull(), ep = terbuka(s);
  let sb = null;
  try { sb = bacaJson(fileNaskah(ep)); } catch { /* dilaporkan oleh alat lain */ }
  const lama = (s?.gantung ?? []).filter((g) => g.status === 'terbuka').map((g) => g.id), terakhir = ep === (s?.jumlahEpisode ?? 1);
  const adegan = sb?.adegan?.[0];
  return {
    episode: ep, ringkasan: '<tulis dua kalimat isi episode ini>',
    kejadian: [{ adegan: adegan?.id ?? 'a01', isi: '<tulis kejadian penting di adegan ini>', tokoh: adegan?.pemain.map((p) => p.karakter) ?? [] }],
    ...(terakhir ? { dijawab: lama } : {
      ...(lama.length && { memajukan: [{ id: lama[0], kemajuan: '<tulis apa yang baru diketahui>' }] }),
      gantungBaru: [{ id: idGantung(s), pertanyaan: '<tulis pertanyaan yang belum terjawab>', rencanaEpisode: ep + 1 }],
    }),
  };
}

// ---------- gambar dan timeline ----------
const taksirSuara = (sb) => new Map(sb.adegan.flatMap((a) => a.shot.flatMap(({ dialog }, i) => (dialog ? [[idBaris(a.id, i), { file: '', durasi: 0.3 + dialog.teks.length / 14, hening: [], rms: [] }]] : []))));

// Perkiraan sebelum suara dibayar; durasi yang kurang baru ditolak pasti saat preview.
const tokohHilang = (e) => galat(e.message, { langkah: arah('atur_pemain', 'Kirim lagi daftar lengkap "pemain" dan "pemain_khusus", termasuk tokoh yang hilang itu.', { tanya: `${e.message} Tokoh itu dikembalikan, atau diganti tokoh lain?` }) });
function taksir(sb, s, catalog) {
  try {
    const { frames, fps, peringatan } = buildTimeline(sb, taksirSuara(sb), catalog, s.gaya);
    return { perkiraan_detik: Math.round(frames / fps), peringatan };
  } catch (e) {
    if (e.tokohHilang) throw tokohHilang(e);
    return { perkiraan_detik: null, peringatan: [`Perkiraan: ${e.message}. Tambah dialog atau shot sebelum membuat suara, supaya kredit tidak terbuang.`] };
  }
}

function susunTimeline(ep, s) {
  const sb = bacaJson(fileNaskah(ep)), mediaDir = join(folderEpisode(FOLDER, ep), 'suara');
  const suara = new Map(sb.adegan.flatMap((a) => a.shot.flatMap(({ dialog }, i) => {
    const id = idBaris(a.id, i), file = `${id}.wav`;
    return dialog ? [[id, { file, ...readWav(join(mediaDir, file)) }]] : [];
  })));
  try {
    return { timeline: buildTimeline(sb, suara, katalogCerita(s), s.gaya), mediaDir };
  } catch (e) {
    if (e.tokohHilang) throw tokohHilang(e);
    throw galat(`${e.message}. Tambah dialog atau shot di naskah episode ${ep} (baca dengan ingat_cerita {"naskah": ${ep}}), lalu simpan_naskah lagi.`, { langkah: arah('simpan_naskah', 'Kirim lagi naskah lengkap dengan dialog atau shot tambahan. Suara yang sudah jadi tidak dibuat ulang.', { contoh: { naskah: sb } }) });
  }
}

// shot tambahan 60 detik: batas minimal durasi tidak berlaku untuk satu gambar
const PENGISI = { kamera: 'lebar', durasi: 60 };
function timelineContoh({ jenis, id, suasana, gaya: dicoba, adegan, shot }) {
  const s = serialAtauNull(), catalog = katalogCerita(s), gaya = gabungGaya(s, dicoba, catalog);
  const butuh = (nilai, nama, jelas) => { if (nilai === undefined) throw galat(`Untuk jenis "${jenis}", isi "${nama}": ${jelas}.`, { ulang: true }); };
  const satu = (latar, isi, pemain = []) => ({ adegan: [{ id: 'c', latar, ...isi, pemain, shot: isi.shot ?? [PENGISI] }], akhir: { jenis: 'tuntas' } });
  if (suasana !== undefined) cekPilihan('Suasana', suasana, semuaSuasana(catalog));
  if (jenis === 'shot') {
    butuh(adegan, 'adegan', 'id adegan di naskah');
    butuh(shot, 'shot', 'nomor shot mulai dari 1');
    const { ep } = episodeIni(), sb = bacaJson(fileNaskah(ep));
    if (!sb) throw galat(`Naskah episode ${ep} belum ada. Simpan dulu dengan simpan_naskah.`);
    cekPilihan('Adegan', adegan, sb.adegan.map((a) => a.id));
    const a = sb.adegan.find((x) => x.id === adegan);
    if (shot > a.shot.length) throw galat(`Adegan "${adegan}" hanya punya ${a.shot.length} shot.`);
    const potong = { ...sb, adegan: [{ ...a, ...(suasana && { suasana }), shot: [...a.shot.slice(0, shot), PENGISI] }] };
    const timeline = buildTimeline(potong, taksirSuara(potong), catalog, gaya), { dari, sampai } = timeline.shots[shot - 1];
    return { timeline, detik: dari + 0.6 * (sampai - dari) };
  }
  if (jenis === 'latar') {
    butuh(id, 'id', `salah satu dari ${[...catalog.latar.keys()].join(', ')}`);
    cekPilihan('Latar', id, catalog.latar.keys());
    if (suasana) cekPilihan(`Suasana untuk latar "${id}"`, suasana, catalog.latar.get(id).suasana);
    return { timeline: buildTimeline(satu(id, { suasana }), new Map(), catalog, gaya), detik: 1 };
  }
  const latar = [...catalog.latar.values()].find((l) => l.suasana.includes(suasana ?? gaya.suasana)) ?? [...catalog.latar.values()][0];
  if (jenis === 'karakter') {
    butuh(id, 'id', `salah satu dari ${tampil(catalog).join(', ')}`);
    cekPilihan('Karakter', id, catalog.karakter.keys());
    if (catalog.karakter.get(id).hanyaSuara) throw galat(`"${id}" hanya suara dan tidak punya gambar. Pilihan: ${tampil(catalog).join(', ')}.`);
    return { timeline: buildTimeline(satu(latar.id, { suasana }, [{ karakter: id, posisi: 'tengah' }]), new Map(), catalog, gaya), detik: 1 };
  }
  const [tokoh] = duaTokoh(s, catalog);
  const sb = satu(latar.id, { suasana, shot: [{ kamera: `dekat:${tokoh}`, dialog: { karakter: tokoh, teks: 'Begini tampilan subtitle ceritamu!', tekanan: ['ceritamu'] } }] }, [{ karakter: tokoh, posisi: 'tengah' }]);
  return { timeline: buildTimeline(sb, new Map([['c-s01', { file: '', durasi: 60, hening: [], rms: [] }]]), catalog, gaya), detik: 10 };
}

const MIME = { '.jpg': 'image/jpeg', '.png': 'image/png' };
// gambar yang terlalu besar untuk chat hanya disebut path-nya
function gambarMcp(file) {
  const data = readFileSync(file);
  return data.length > 1_500_000 ? [] : [{ type: 'image', data: data.toString('base64'), mimeType: MIME[extname(file)] }];
}

// ---------- pekerjaan ----------
const asetSama = (a, b) => a?.jenis === b?.jenis && a?.id === b?.id;
// jenis yang sama tidak antre dua kali: hasilnya sama, dan suara tidak boleh dibayar dua kali
function cekBelumJalan(jenis, ep, aset, langkah) {
  const ada = semuaTugas(FOLDER, ep).find((t) => t.status === 'jalan' && t.jenis === jenis && asetSama(t.aset, aset));
  if (ada) throw galat(`Tugas ${ada.id} masih berjalan. Tunggu sampai selesai.`, { langkah: langkah || langkahTugas(ada.id, jenis) });
}
function jalankanTugas(jenis, ep, data) {
  cekBelumJalan(jenis, ep, jenis === 'aset' ? data : undefined);
  const id = mulaiTugas(FOLDER, pilihan.pekerja, { jenis, ep, data });
  return { tugas: id, pesan: 'Pekerjaan berjalan di belakang, satu per satu. Pantau dengan cek_tugas.', langkah: langkahTugas(id, jenis) };
}
// Pekerjaan pendek ditunggu; bila lama (unduhan pertama), jawaban dikirim dulu dan panggilan berikutnya mengambil hasilnya.
const pendek = new Map();
async function tungguHasil(alat, args, jenis, data) {
  const kunci = JSON.stringify([jenis, data]);
  if (!pendek.has(kunci)) pendek.set(kunci, kerjakan(FOLDER, pilihan.pekerja, { jenis, data }));
  const LAMA = Symbol(), batas = new AbortController();
  try {
    const hasil = await Promise.race([pendek.get(kunci), jeda(pilihan.batas, LAMA, { signal: batas.signal })]);
    if (hasil !== LAMA) pendek.delete(kunci);
    else throw galat('Masih disiapkan: menunggu pekerjaan lain, atau persiapan pertama yang bisa beberapa menit.', { langkah: arah(alat, `Panggil lagi ${alat} dengan isi yang sama untuk mengambil hasilnya.`, { contoh: args }) });
    return hasil;
  } catch (e) {
    if (!e.langkah) pendek.delete(kunci);
    throw e;
  } finally {
    batas.abort();
  }
}

// ---------- panduan ----------
// Setiap file .md di panduan/ otomatis menjadi topik: judul pertama = title, paragraf pertama = description.
function daftarPanduan() {
  return readdirSync(PANDUAN).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const isi = readFileSync(join(PANDUAN, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const judul = isi.match(/^#+ +(.+)$/m)?.[1].trim() ?? f;
    const paragraf = isi.split(/\n\s*\n/).map((p) => p.replace(/^#+ .*\n?/gm, '').trim()).find(Boolean) ?? judul;
    return { topik: f.slice(0, -3), judul, uraian: paragraf.replace(/\s+/g, ' '), isi };
  });
}
function bacaPanduan(topik) {
  const semua = daftarPanduan();
  cekPilihan('Panduan', topik, semua.map((p) => p.topik));
  return semua.find((p) => p.topik === topik);
}
const instruksi = () => {
  const semua = daftarPanduan();
  return `${semua.find((p) => p.topik === 'mulai')?.isi ?? ''}\n## Panduan lain\n\nBaca dengan alat \`panduan\`:\n\n${semua.map((p) => `- \`${p.topik}\`: ${p.uraian}`).join('\n')}\n`;
};

// ---------- pustaka ----------
const JENIS_PUSTAKA = [...(existsSync(join(AKAR, 'library', 'dunia.json')) ? ['dunia'] : []), 'karakter', 'latar', 'cuaca', 'gerakan', 'ekspresi', 'kamera', 'gerak_kamera', 'properti', 'sfx', 'musik', 'emosi', 'gaya_suara', 'efek', 'gaya'];
const ISI_CUACA = {
  cerah: 'Tanpa hujan dan kabut.', berangin: 'Angin kencang dengan bunyinya.', berkabut: 'Kabut tipis, langit agak gelap.', gerimis: 'Hujan ringan, tanah basah.',
  hujan: 'Hujan deras dengan genangan dan bunyi hujan.', petir: 'Hujan deras dengan kilat dan guntur.',
};
export function pustaka(s, c = katalogCerita(s)) {
  const ringkas = (peta) => [...peta.values()].map(({ id, keterangan }) => ({ id, keterangan })), nama = (daftar) => daftar.map((id) => ({ id }));
  return {
    // tempat tetap dengan pemilik dan tetangganya
    ...(c.dunia && { dunia: [...(c.dunia.tempat ?? c.dunia).values()] }),
    karakter: [...c.karakter.values()].map((k) => ({ id: k.id, nama: namaTokoh(s, k.id, c), dasar: k.dasar, peran: k.peran, sifat: k.sifat, keterangan: k.keterangan, gaya_bicara: k.gaya_bicara, contoh_dialog: k.contoh_dialog, ...(k.hanyaSuara && { hanya_suara: true }) })),
    latar: [...c.latar.values()].map((l) => ({ id: l.id, keterangan: l.keterangan, suasana: l.suasana, posisi: Object.keys(l.titik) })),
    cuaca: Object.keys(CUACA).map((id) => ({ id, keterangan: ISI_CUACA[id] })),
    gerakan: [...c.gerakan.values()].map((g) => ({ id: g.id, keterangan: g.keterangan, ...(g.butuhPosisi && { butuh_ke: true }) })),
    ekspresi: [...c.ekspresi.values()].map((e) => ({ id: e.id, keterangan: e.keterangan, emosi: e.emosi })),
    kamera: ringkas(c.kamera), gerak_kamera: ringkas(c.gerakKamera), properti: ringkas(c.properti), sfx: ringkas(c.sfx), musik: ringkas(c.musik),
    emosi: nama(EMOSI), gaya_suara: nama(GAYA_SUARA), efek: nama(EFEK),
    gaya: [
      { id: 'subtitle_warna', keterangan: 'Warna kata yang ditekankan dan kartu penutup.', pilihan: Object.keys(WARNA_SUBTITLE) },
      { id: 'subtitle_ukuran', keterangan: 'Besar huruf subtitle.', pilihan: Object.keys(UKURAN_SUBTITLE) },
      { id: 'suasana', keterangan: 'Cahaya dan warna latar untuk adegan yang tidak menyebut "suasana".', pilihan: semuaSuasana(c) },
    ],
  };
}

// kata pemilik disalin ke persetujuan.jsonl; mengembalikan peringatan bila gagal
function cekKata(kata, alat, contoh) {
  if (/^<.*>$/.test(kata)) throw galat('"kata_pemilik" masih berisi contoh. Tanyakan pemilik dulu, lalu isi dengan kata pemilik sendiri.', { alat, contoh });
}
function catatKata(isi) {
  const catatan = join(FOLDER, 'persetujuan.jsonl');
  try { appendFileSync(catatan, `${JSON.stringify({ waktu: new Date().toISOString(), ...isi })}\n`); } catch (e) {
    return [`Persetujuan tersimpan, tetapi kata pemilik tidak bisa dicatat di ${catatan} (${e.code}).`];
  }
}

// ---------- alat ----------
const teks = z.string().trim().min(1);
const EPISODE = z.int().positive().optional().describe('Nomor episode yang sedang dikerjakan. Boleh dikosongkan.');
const GAYA = z.strictObject({
  subtitle_warna: z.enum(Object.keys(WARNA_SUBTITLE)).optional().describe('Warna kata yang ditekankan dan kartu penutup'),
  subtitle_ukuran: z.enum(Object.keys(UKURAN_SUBTITLE)).optional().describe('Besar huruf subtitle'),
  suasana: teks.optional().describe('Cahaya dan warna latar untuk adegan yang tidak menyebut "suasana", misalnya siang, senja, malam, mencekam'),
});
// daftar { id, isi }: sebagian klien menolak objek dengan nama kunci bebas
const daftarIsi = (isi) => z.array(z.strictObject({ id: teks, isi })).optional();
// lokasi setiap teks "<...>" yang disalin dari contoh
const cariContoh = (isi, path = []) => (typeof isi === 'string' ? (/^<.*>$/s.test(isi) ? [jalur(path)] : [])
  : Object.entries(isi ?? {}).flatMap(([k, x]) => cariContoh(x, [...path, Array.isArray(isi) ? Number(k) : k])));
function jadiObjek(daftar) {
  const ganda = daftar.find(({ id }, i) => daftar.findIndex((x) => x.id === id) !== i);
  if (ganda) throw galat(`"${ganda.id}" tercantum dua kali. Gabungkan isinya.`);
  return Object.fromEntries(daftar.map(({ id, isi }) => [id, isi]));
}
const JENIS_ASET = ['latar', 'properti', 'gerakan', 'karakter'];
const ASET = z.strictObject({ jenis: z.enum(JENIS_ASET), id: teks });
const SUARA = teks.optional().describe('voice_id ElevenLabs. Kosongkan untuk memakai suara bawaan tokoh');

export const ALAT = {
  status_serial: {
    uraian: 'Panggil ini pertama kali di setiap percakapan. Menampilkan judul, garis besar, pemain, episode terakhir, pertanyaan yang masih menggantung, dan langkah berikutnya. Sesudahnya: ikuti langkah_berikutnya.',
    skema: z.strictObject({}),
    contoh: () => ({}),
    jalankan() {
      const s = openSeries(FOLDER);
      if (!s) return { cerita: null };
      const catalog = loadCatalog(), { judul, genre, nada, penonton, pesanAkhir, pembawa, tempat, larangan, garisBesar, gaya, jumlahEpisode } = s;
      return {
        cerita: { judul, genre, nada, penonton, pesanAkhir, pembawa, tempat, larangan, garisBesar, gaya, jumlahEpisode },
        episode_selesai: s.episode.length,
        episode_terakhir: s.episode.at(-1) ?? null,
        pemain: [...s.pemain, ...s.pemain_khusus].map((p) => ({ id: p.id, nama: namaTokoh(s, p.id, catalog) })),
        pertanyaan_menggantung: s.gantung.filter((g) => g.status === 'terbuka'),
        tugas_terakhir: semuaTugas(FOLDER, epTugas(s)).at(-1) ?? null,
      };
    },
  },
  simpan_konsep: {
    uraian: 'Panggil setelah wawancara dengan pemilik untuk menyimpan konsep dan garis besar, dan sekali lagi untuk menyimpan pilihan "gaya". Isi hanya bagian yang baru atau berubah. Panggilan pertama wajib berisi judul dan jumlahEpisode. Sesudahnya: minta persetujuan pemilik, lalu catat_persetujuan.',
    skema: KONSEP.extend({
      jumlahEpisode: KONSEP.shape.jumlahEpisode.describe('Banyaknya episode, misalnya 3'),
      garisBesar: z.array(teks).optional().describe('Satu teks per episode, berurutan'),
      larangan: z.array(teks).optional().describe('Hal yang tidak boleh muncul'),
      pesanAkhir: KONSEP.shape.pesanAkhir.describe('Yang dirasakan atau dipelajari penonton di akhir'),
      pertanyaanGenre: KONSEP.shape.pertanyaanGenre.describe('Jawaban pertanyaan khusus genre'),
      jenisAkhir: KONSEP.shape.jenisAkhir.describe('Cara episode berakhir, misalnya rahasia baru'),
      pembawa: KONSEP.shape.pembawa.describe('narator, dialog, atau campuran'),
      gaya: GAYA.optional().describe('Pilihan tampilan video'),
    }),
    contoh: () => (serialAtauNull() ? { gaya: contohGaya() } : { judul: 'Judul pilihan pemilik', genre: 'Genre pilihan pemilik', nada: 'Nada pilihan pemilik', penonton: 'Penonton pilihan pemilik', jumlahEpisode: 3, garisBesar: ['Isi episode 1', 'Isi episode 2', 'Isi episode 3'] }),
    jalankan(args) {
      if (!Object.keys(args).length) throw galat('Isi minimal satu bagian konsep.', { alat: 'simpan_konsep' });
      const s = saveConcept(FOLDER, { ...args, ...(args.gaya && { gaya: gabungGaya(openSeries(FOLDER), args.gaya, loadCatalog()) }) });
      return { tersimpan: Object.keys(args), garis_besar: `${s.garisBesar.length} dari ${s.jumlahEpisode} episode`, gaya: s.gaya };
    },
  },
  daftar_pustaka: {
    uraian: 'Panggil sebelum menulis naskah untuk mengetahui nama karakter, latar, cuaca, posisi, gerakan, ekspresi, kamera, properti, bunyi, musik, dan pilihan gaya yang tersedia. Tanpa isi: semua nama. Dengan "jenis": rincian satu jenis. Dengan "cari": rincian yang cocok. Rincian karakter memuat peran, logat dan gaya bicara, serta contoh dialog: tulis dialognya seperti itu. Sesudahnya: pakai nama itu persis di naskah.',
    skema: z.strictObject({ jenis: z.enum(JENIS_PUSTAKA).optional(), cari: teks.optional().describe('Kata yang dicari, misalnya "gang"') }),
    contoh: () => ({ jenis: 'latar' }),
    jalankan({ jenis, cari }) {
      const semua = pustaka(serialAtauNull());
      if (!jenis && !cari) return Object.fromEntries(Object.entries(semua).map(([k, isi]) => [k, isi.map((x) => x.id)]));
      const cocok = (x) => !cari || JSON.stringify(Object.values(x)).toLowerCase().includes(cari.toLowerCase());
      const hasil = Object.fromEntries(Object.entries(semua).filter(([k]) => !jenis || k === jenis).map(([k, isi]) => [k, isi.filter(cocok)]).filter(([, isi]) => isi.length));
      return Object.keys(hasil).length ? hasil : { pesan: `Tidak ada yang cocok dengan "${cari}". Coba kata lain, atau panggil daftar_pustaka tanpa isi.` };
    },
  },
  contoh_gambar: {
    uraian: 'Panggil untuk menunjukkan gambar ke pemilik sebelum ia memilih. jenis "karakter" atau "latar" butuh "id"; "gaya" menampilkan subtitle dengan pilihan "gaya"; "shot" menampilkan satu shot dari naskah yang tersimpan (butuh "adegan" dan "shot"). Mengembalikan gambar dan path filenya. Sesudahnya: tunjukkan gambar atau path itu dan tanyakan pilihan pemilik.',
    skema: z.strictObject({
      jenis: z.enum(['karakter', 'latar', 'gaya', 'shot']),
      id: teks.optional().describe('Id karakter atau latar'),
      suasana: teks.optional(),
      gaya: GAYA.optional().describe('Untuk mencoba gaya yang belum disimpan'),
      adegan: teks.optional().describe('Id adegan, misalnya a01'),
      shot: z.int().positive().optional().describe('Nomor shot, mulai dari 1'),
    }),
    contoh: () => ({ jenis: 'gaya', gaya: contohGaya() }),
    async jalankan(args) {
      const { jenis, id, suasana, adegan, shot, gaya } = args, isi = timelineContoh(args);
      // tiap pilihan punya file sendiri, supaya pemilik bisa membandingkannya
      const nama = [jenis, ...(jenis === 'shot' ? [adegan, shot] : [id]), suasana, ...Object.values((jenis === 'gaya' ? gabungGaya(serialAtauNull(), gaya, loadCatalog()) : gaya) ?? {})].filter(Boolean).join('-');
      const data = { ...isi, skala: 0.4, out: join(FOLDER, 'contoh', `${nama}.jpg`) };
      const { file } = await tungguHasil('contoh_gambar', args, 'gambar', data);
      return { file, gambar: gambarMcp(file) };
    },
  },
  atur_pemain: {
    uraian: 'Panggil setelah pemilik memilih tokoh. Kirim daftar lengkap setiap kali, karena daftar lama diganti. "nama" mengganti nama panggilan, "suara" mengganti suara. "pemain_khusus" membuat tokoh tambahan dari tokoh dasar. Sesudahnya: minta persetujuan pemilik, lalu catat_persetujuan jenis "pemain".',
    skema: z.strictObject({
      pemain: z.array(z.strictObject({ id: teks.describe('Id karakter dari daftar_pustaka'), nama: teks.optional(), suara: SUARA })),
      pemain_khusus: z.array(z.strictObject({
        id: teks.describe('Id baru, misalnya paman'), dasar: teks.describe('Id karakter yang ditiru'), nama: teks, suara: SUARA,
        ubah: z.strictObject({ baju: teks.optional(), rambut: teks.optional(), warna: daftarIsi(teks).describe('Misalnya [{"id": "baju", "isi": "#3366cc"}]'), tinggi: z.number().optional(), aksesori: z.array(teks).optional() }).optional(),
      })).optional(),
    }),
    contoh() {
      const s = serialAtauNull(), catalog = loadCatalog();
      return { pemain: s?.pemain.length ? s.pemain.map(({ suara, ...p }) => ({ ...p, ...(typeof suara === 'string' && { suara }) })) : duaTokoh(s, catalog).map((id) => ({ id, nama: catalog.karakter.get(id).nama })) };
    },
    jalankan({ pemain, pemain_khusus }) {
      const s = setCast(FOLDER, pemain, pemain_khusus?.map((p) => (p.ubah?.warna ? { ...p, ubah: { ...p.ubah, warna: jadiObjek(p.ubah.warna) } } : p))), catalog = loadCatalog();
      const sama = kembar(s).map(([a, b]) => `${a} dan ${b} sama persis rupa dan suaranya. Bedakan lewat "ubah" atau "suara", supaya penonton tidak tertukar.`);
      return { pemain: [...s.pemain, ...s.pemain_khusus].map((p) => ({ id: p.id, nama: namaTokoh(s, p.id, catalog) })), ...(sama.length && { peringatan: sama }) };
    },
  },
  simpan_naskah: {
    uraian: `Panggil untuk menyimpan naskah lengkap satu episode. Ambil nama dari daftar_pustaka. Tiap adegan boleh punya "cuaca", dan "kilas_balik" bila mengenang adegan lama. Naskah diperiksa dan dinilai; di bawah ${LULUS} ditolak, dengan lokasi dan perbaikannya. Mengubah naskah membatalkan persetujuannya. Sesudahnya: tunjukkan dialognya ke pemilik dan minta persetujuan.`,
    skema: z.strictObject({ naskah: NASKAH.describe('Satu episode: adegan berisi pemain dan shot. Shot tanpa dialog wajib punya "durasi".'), kata_pemilik: teks.optional().describe('Hanya bila naskah bernilai rendah tetap diminta pemilik disimpan apa adanya: kata-katanya, disalin dari chat') }),
    contoh: () => ({ naskah: contohNaskah() }),
    jalankan({ naskah, kata_pemilik }) {
      const s = wajib(), ep = naskah.episode;
      if (ep === terbuka(s) && belumIngat(ep)) throw galat(`Baca ingatan cerita dulu dengan ingat_cerita sebelum menulis naskah episode ${ep}.`);
      if (kata_pemilik) cekKata(kata_pemilik, 'simpan_naskah', { naskah, kata_pemilik });
      const catalog = katalogCerita(s);
      let hasil, mutu, diterima = false;
      const cekMutu = () => {
        mutu = nilaiNaskah(naskah, catalog);
        if (mutu.nilai < LULUS) {
          // pemilik boleh mengalahkan penilai, tetapi baru sesudah minimal satu perbaikan dicoba
          const lalu = bacaJson(fileNilai(ep)) ?? { ditolak: 0 };
          // kata pemilik hanya berlaku untuk naskah yang dilihatnya
          diterima = !!kata_pemilik && lalu.ditolak > 1 && JSON.stringify(lalu.naskah) === JSON.stringify(naskah);
          if (diterima) return;
          // tidak dicatat, supaya mengirimnya dua kali tidak menjadikannya naskah yang "sudah dilihat"
          if (kata_pemilik) throw galat(`Naskah belum disimpan: nilainya ${mutu.nilai}, minimal ${LULUS}. "kata_pemilik" hanya berlaku untuk naskah yang sudah diperbaiki, ditolak lagi, dan dilihat pemilik.`, {
            kesalahan: mutu.masalah, langkah: arah('simpan_naskah', 'Kirim naskah ini lagi tanpa "kata_pemilik". Bila masih ditolak, ikuti petunjuk di jawabannya.', { topik: 'periksa-naskah' }),
          });
          // perbaikan berarti minimal tiga shot berubah, atau nilainya naik karena sesuatu selain emosi
          const tanpaEmosi = (n) => JSON.stringify(n, (k, v) => (k === 'emosi' ? undefined : v));
          const shotLama = new Set(lalu.naskah?.adegan.flatMap((a) => a.shot).map((x) => JSON.stringify(x)));
          const berubah = naskah.adegan.flatMap((a) => a.shot).filter((x) => !shotLama.has(JSON.stringify(x))).length;
          const ditolak = lalu.ditolak + (!lalu.naskah || berubah > 2 || (mutu.nilai > lalu.nilai && tanpaEmosi(naskah) !== tanpaEmosi(lalu.naskah)));
          tulisJson(fileNilai(ep), { ditolak, nilai: mutu.nilai, naskah });
          const tawar = ditolak > 1 && {
            tanya: `Nilai naskah episode ${ep} masih ${mutu.nilai}, minimal ${LULUS}. Yang paling kurang: ${mutu.masalah[0].pesan} Mau saya perbaiki lagi, atau disimpan apa adanya?`,
            pesan: ' Hanya bila pemilik menjawab di chat bahwa naskah ini disimpan apa adanya: kirim simpan_naskah lagi dengan naskah yang sama persis dan "kata_pemilik" berisi kata-katanya.',
          };
          throw galat(`Naskah belum disimpan: nilainya ${mutu.nilai}, minimal ${LULUS}. Perbaiki setiap bagian di "kesalahan" (yang teratas paling besar potongannya), lalu kirim lagi naskah lengkap dengan simpan_naskah.`, {
            kesalahan: mutu.masalah, langkah: arah('panduan', `Perbaiki setiap bagian di "kesalahan", lalu kirim lagi naskah lengkap dengan simpan_naskah. Panduan ini menjelaskan cara memperbaikinya.${tawar ? tawar.pesan : ''}`, { contoh: { topik: 'periksa-naskah' }, tanya: tawar ? tawar.tanya : null }),
          });
        }
      };
      try { hasil = saveScript(FOLDER, ep, naskah, cekMutu); } catch (e) {
        throw e.kesalahan && !e.langkah ? galat('Naskah ditolak. Perbaiki bagian di "kesalahan", lalu kirim lagi naskah lengkap.', { kesalahan: e.kesalahan, alat: 'simpan_naskah', topik: 'periksa-naskah' }) : e;
      }
      if (bacaJson(fileNilai(ep))) tulisJson(fileNilai(ep), { ditolak: 0 });
      const gagalCatat = diterima ? catatKata({ jenis: 'nilai', episode: ep, nilai_naskah: mutu.nilai, kata_pemilik }) : [];
      const { perkiraan_detik, peringatan } = taksir(naskah, s, catalog), nama = hasil.peringatan.filter((p) => p.nama);
      return {
        file: fileNaskah(ep), nilai: mutu.nilai, periksa_cerita: 'Nilai hanya mengukur bentuk, bukan bagus tidaknya cerita. Sebelum menunjukkannya ke pemilik, periksa sendiri: siapa ingin apa, apa yang salah, dan apa yang berbeda di akhir.', sebaiknya_diperbaiki: mutu.masalah, boleh_dibiarkan: mutu.saran, perkiraan_detik,
        peringatan: [...(gagalCatat ?? []), ...[...nama, ...hasil.peringatan.filter((p) => !p.nama)].map((p) => `${p.lokasi}: ${p.pesan}`), ...peringatan],
        ...(nama.length && { langkah: arah('simpan_naskah', 'Naskah tersimpan, tetapi dialognya masih menyebut nama lama tokoh. Perbaiki dulu dan simpan lagi, sebelum naskah ditunjukkan ke pemilik; di contoh ini namanya sudah diganti. Bila itu memang kata biasa atau nama orang lain, lanjutkan dengan status_serial.', { contoh: { naskah: perbaikiNama(naskah, catalog) } }) }),
      };
    },
  },
  catat_persetujuan: {
    uraian: 'Panggil HANYA setelah pemilik menyatakan setuju di chat untuk konsep, gaya, pemain, naskah, preview, atau aset. Jangan menyetujui sendiri. Pilihan premis atau jawaban untuk pertanyaan lain bukan persetujuan. Isi "kata_pemilik" dengan kata-kata pemilik. Sesudahnya: ikuti langkah_berikutnya.',
    skema: z.strictObject({
      jenis: z.enum(['konsep', 'gaya', 'pemain', 'naskah', 'preview', 'aset']),
      kata_pemilik: teks.describe('Kata-kata persetujuan pemilik, disalin dari chat'),
      episode: EPISODE,
      aset: ASET.optional().describe('Wajib untuk jenis "aset"'),
    }),
    contoh: () => ({ jenis: 'konsep', kata_pemilik: SALIN }),
    async jalankan(args) {
      const { jenis, kata_pemilik, episode, aset } = args;
      cekKata(kata_pemilik, 'catat_persetujuan', args);
      let hasil = {};
      if (jenis === 'aset') {
        if (!aset) throw galat('Isi "aset": { "jenis": ..., "id": ... } untuk aset yang disetujui.', asetTerakhir(args));
        // persetujuan berlaku untuk draf terakhir yang lolos, jadi contoh yang sedang dibuat harus dilihat dulu
        cekBelumJalan('aset', epTugas(openSeries(FOLDER)), aset);
        try { hasil = { id: await tungguHasil('catat_persetujuan', args, 'aset-setuju', aset) }; } catch (e) {
          throw e.langkah ? e : galat(e.message, { alat: 'ajukan_aset', contoh: aset });
        }
      } else {
        if (['naskah', 'preview'].includes(jenis)) hasil = { episode: episodeIni(episode).ep };
        if (jenis === 'preview') cekSuaraLengkap(hasil.episode);
        approve(FOLDER, jenis, hasil.episode);
      }
      return { disetujui: jenis, ...hasil, peringatan: catatKata({ jenis, ...hasil, ...(aset && { aset }), kata_pemilik }) };
    },
  },
  buat_suara: {
    uraian: 'Panggil setelah naskah disetujui. Panggilan pertama hanya menampilkan rencana: jumlah baris dan huruf (1 huruf = 1 kredit ElevenLabs). Beri tahu pemilik, lalu panggil lagi dengan "konfirmasi_huruf" berisi jumlah huruf itu untuk mulai merekam. Hanya baris baru atau berubah yang direkam, dengan "sebab" per baris; menyisipkan, membuang, atau memindahkan shot tidak memakai kredit. Bila pemilik tidak suka hasil satu baris, isi "ulang" dengan id baris itu; rekaman lama dipakai sampai yang baru jadi. Sesudahnya: cek_tugas, lalu buka_preview.',
    skema: z.strictObject({ episode: EPISODE, ulang: z.array(teks).min(1).optional().describe('Id baris yang direkam lagi walau tidak berubah, misalnya ["a01-s02"]'), konfirmasi_huruf: z.int().positive().optional().describe('Jumlah huruf dari rencana, setelah pemilik tahu biayanya') }),
    contoh: () => ({ episode: terbuka(serialAtauNull()) }),
    jalankan({ episode, konfirmasi_huruf, ulang }) {
      const { s, ep } = episodeIni(episode);
      requireApproved(FOLDER, 'naskah', ep);
      const konfirmasiUlang = ulang && konfirmasi_huruf !== undefined;
      cekBelumJalan('suara', ep, undefined, konfirmasiUlang && arah('status_serial', 'Rekaman masih berjalan dan konfirmasi ini tidak perlu dikirim lagi. Lihat keadaannya dengan status_serial.'));
      const rencana = rencanaSuara(ep, ulang), { baris, kurang, huruf, peringatan } = rencana;
      // panggilan dengan konfirmasi tidak pernah mencatat rencana, jadi mengulanginya tidak bisa membayar dua kali
      if (konfirmasiUlang && (konfirmasi_huruf !== huruf || !rencanaAda(FOLDER, ep, rencana))) {
        throw galat('Konfirmasi rekam ulang ini sudah terpakai atau tidak cocok dengan rencana yang ditunjukkan. Panggilan ini tidak merekam apa pun.', {
          langkah: arah('buat_suara', `Hanya bila pemilik masih ingin merekam ulang: panggil buat_suara tanpa "konfirmasi_huruf" untuk melihat rencana baru. Bila tidak, ${lanjutLama()}.`, { contoh: { episode: ep, ulang } }),
        });
      }
      if (!kurang.length) return { pesan: `Suara episode ${ep} sudah lengkap. Tidak ada kredit yang dipakai. Untuk merekam lagi satu baris, isi "ulang" dengan id-nya.`, baris: baris.map(({ id, nama, teks: isi }) => ({ id, nama, teks: isi })), peringatan };
      // 0 huruf: rekamannya sudah dibayar dan tinggal dipasang, jadi tidak ada biaya untuk ditanyakan
      if (konfirmasi_huruf === huruf || !huruf) return { ...jalankanTugas('suara', ep, { huruf, ulang }), kredit: huruf };
      if (ulang) catatRencana(FOLDER, ep, rencana);
      const lalu = gagalTerakhir(), bayar = dibayar(rencana);
      const langkah = arah('buat_suara', `Beri tahu pemilik biayanya. Setelah pemilik setuju, panggil buat_suara dengan contoh ini. Bila pemilik tidak mau, ${ulang ? `rekaman lama tetap dipakai: ${lanjutLama()}` : `pendekkan dialognya: baca naskah dengan ingat_cerita {"naskah": ${ep}}, ubah, lalu simpan_naskah`}.`, {
        contoh: { episode: ep, ...(ulang && { ulang }), konfirmasi_huruf: huruf }, tanya: `${lalu?.jenis === 'suara' ? `Percobaan terakhir gagal: ${lalu.pesan} ` : ''}Suara episode ${ep}: ${bayar.length} baris, ${huruf} huruf, memakai sekitar ${huruf} kredit ElevenLabs.${kurang.length > bayar.length ? ` ${kurang.length - bayar.length} baris lain memakai rekaman yang sudah ada, tanpa biaya.` : ''} Boleh dibuat sekarang?`,
      });
      if (konfirmasi_huruf !== undefined) throw galat(`konfirmasi_huruf ${konfirmasi_huruf} tidak cocok dengan rencana sekarang (${huruf}). Belum ada yang direkam.`, { langkah });
      return {
        baris: bayar.map(({ id, nama, teks: isi, tanda, huruf: n, sebab }) => ({ id, nama, teks: isi, ...(tanda.length && { tanda }), huruf: n, sebab })),
        ...(kurang.length > bayar.length && { tanpa_biaya: baris.filter((b) => b.gratis).map((b) => b.id) }),
        huruf, kredit: huruf, peringatan: [...peringatan, ...taksir(bacaJson(fileNaskah(ep)), s, katalogCerita(s)).peringatan], langkah,
      };
    },
  },
  buka_preview: {
    uraian: 'Panggil setelah semua suara selesai untuk membuat video preview kecil (540x960). Berjalan sekitar 3 menit di belakang. Sesudahnya: cek_tugas, minta pemilik menonton filenya, lalu catat_persetujuan jenis "preview".',
    skema: z.strictObject({ episode: EPISODE }),
    contoh: () => ({ episode: terbuka(serialAtauNull()) }),
    jalankan({ episode }) {
      const { s, ep } = episodeIni(episode), disusun = Date.now();
      requireApproved(FOLDER, 'naskah', ep);
      cekSuaraLengkap(ep);
      return jalankanTugas('preview', ep, { ...susunTimeline(ep, s), out: join(folderEpisode(FOLDER, ep), 'preview.mp4'), disusun });
    },
  },
  render_episode: {
    uraian: 'Panggil setelah pemilik menyetujui preview untuk membuat video akhir (1080x1920). Berjalan sekitar 4 menit di belakang. Sesudahnya: cek_tugas, beri tahu pemilik letak filenya, dan tutup_episode hanya setelah pemilik menonton dan setuju.',
    skema: z.strictObject({ episode: EPISODE }),
    contoh: () => ({ episode: terbuka(serialAtauNull()) }),
    jalankan({ episode }) {
      const { s, ep } = episodeIni(episode);
      requireApproved(FOLDER, 'preview', ep);
      cekSuaraLengkap(ep);
      return jalankanTugas('render', ep, { ...susunTimeline(ep, s), out: fileFinal(FOLDER, ep) });
    },
  },
  cek_tugas: {
    uraian: 'Panggil untuk memantau buat_suara, buka_preview, render_episode, atau ajukan_aset. "antre": true berarti menunggu pekerjaan lain. Menunggu sampai 20 detik sebelum menjawab, jadi boleh langsung dipanggil lagi selama status "jalan". Tanpa isi: tugas terakhir. Sesudahnya: ikuti langkah_berikutnya.',
    skema: z.strictObject({ tugas: teks.optional().describe('Nomor tugas dari alat yang memulainya') }),
    contoh() {
      let id;
      try { id = semuaTugas(FOLDER, epTugas(openSeries(FOLDER))).at(-1)?.id; } catch { /* contoh kosong sudah sah */ }
      return id ? { tugas: id } : {};
    },
    async jalankan({ tugas }) {
      const id = tugas ?? semuaTugas(FOLDER, epTugas(openSeries(FOLDER))).at(-1)?.id, sampai = Date.now() + pilihan.tahan;
      if (!id) throw galat('Belum ada tugas yang dimulai.');
      for (;;) {
        const t = bacaTugas(FOLDER, id);
        if (!t) throw galat(`Tugas "${id}" tidak ada.`);
        if (t.status !== 'jalan' || Date.now() >= sampai) {
          const { jenis, aset, ep, status, persen, antre, hasil, pesan } = t;
          return { tugas: id, jenis, ...(aset ? { aset } : { episode: ep }), status, persen, antre, hasil, pesan, ...(status === 'jalan' ? { langkah: langkahTugas(id, jenis) } : aset && sesudahAset(t)) };
        }
        await jeda(Math.min(500, pilihan.tahan));
      }
    },
  },
  tutup_episode: {
    uraian: 'Panggil HANYA setelah pemilik menonton video akhir dan setuju menutup episode. Mencatat ringkasan, kejadian per adegan, fakta dan keadaan tokoh, serta pertanyaan yang dijawab, dimajukan, dan baru. Episode yang ditutup tidak bisa diubah lagi. Sesudahnya: episode berikutnya dimulai dengan ingat_cerita.',
    skema: CATATAN.extend({
      faktaTokoh: daftarIsi(z.array(teks)).describe('Yang baru diketahui, misalnya [{"id": "bimo", "isi": ["takut gelap"]}]'),
      keadaanTokoh: daftarIsi(teks).describe('Keadaan di akhir episode, misalnya [{"id": "bimo", "isi": "bersembunyi"}]'),
      episode: EPISODE,
    }),
    contoh: contohCatatan,
    jalankan({ episode, faktaTokoh = [], keadaanTokoh = [], ...catatan }) {
      const { ep } = episodeIni(episode), masihContoh = cariContoh({ ...catatan, faktaTokoh, keadaanTokoh });
      if (masihContoh.length) throw galat('Catatan masih berisi teks contoh. Ganti dengan isi episode yang sebenarnya.', { alat: 'tutup_episode', kesalahan: masihContoh.map((lokasi) => ({ lokasi, pesan: 'Masih teks contoh "<...>".' })) });
      closeEpisode(FOLDER, ep, { ...catatan, faktaTokoh: jadiObjek(faktaTokoh), keadaanTokoh: jadiObjek(keadaanTokoh) });
      return { ditutup: ep, video: fileFinal(FOLDER, ep) };
    },
  },
  ajukan_aset: {
    uraian: 'Panggil setelah menulis latar, properti, gerakan, atau karakter baru di library/drafts/{sets,props,gestures,characters}/<id>/. Tulis import seperti letak akhirnya di library/, bukan dari folder drafts. Memeriksa draf dan membuat gambar contohnya di belakang, sekitar 1 menit (paling lama 3 menit, persen tetap 0 sampai selesai). Sesudahnya: cek_tugas, tunjukkan contoh yang baru ke pemilik, tanyakan lagi, lalu catat_persetujuan jenis "aset".',
    skema: ASET,
    contoh: () => ({ jenis: 'latar', id: 'warung-kopi' }),
    jalankan: (args) => jalankanTugas('aset', epTugas(openSeries(FOLDER)), args),
  },
  ingat_cerita: {
    uraian: 'Wajib dipanggil tanpa isi sebelum menulis naskah episode 2 dan seterusnya: semua kejadian, fakta tokoh, dan pertanyaan yang masih terbuka. Dengan "cari": mencari satu tokoh, tempat, atau barang di episode lama. Dengan "naskah": naskah lengkap episode itu seperti yang tersimpan, juga episode yang sudah ditutup; panggil ini sebelum mengubah naskah, supaya bagian lain tidak ikut berubah. Sesudahnya: simpan_naskah.',
    skema: z.strictObject({ cari: teks.optional().describe('Kata yang dicari, misalnya "dompet"'), naskah: z.int().positive().optional().describe('Nomor episode yang naskahnya ingin dibaca') }),
    contoh: () => ({}),
    jalankan({ cari, naskah }) {
      const s = wajib(), ep = terbuka(s), isiNaskah = naskah && bacaJson(fileNaskah(naskah));
      if (naskah && !isiNaskah) throw galat(`Naskah episode ${naskah} belum ada.`);
      if (cari || naskah) return { ...(cari && { ditemukan: cariIngatan(FOLDER, cari) }), ...(naskah && { naskah: isiNaskah }) };
      const isi = ingatan(FOLDER);
      if (ep > 1 && ep <= s.jumlahEpisode) tulisJson(fileDibaca(ep), { dibaca: new Date().toISOString() });
      return { ...isi, larangan: s.larangan, garis_besar_berikutnya: s.garisBesar[ep - 1] ?? null };
    },
  },
  panduan: {
    uraian: 'Panggil bila belum tahu cara mengerjakan suatu langkah. Tanpa isi: daftar topik. Dengan "topik": isi panduannya. Sesudahnya: kerjakan langkah_berikutnya sesuai panduan itu.',
    skema: z.strictObject({ topik: teks.optional() }),
    contoh: () => ({ topik: 'mulai' }),
    jalankan({ topik }) {
      if (!topik) return { topik: daftarPanduan().map(({ isi, ...p }) => p) };
      return { topik, isi: bacaPanduan(topik).isi };
    },
  },
};
// contoh memakai aset yang memang menunggu persetujuan; bila tidak ada, langkahnya ajukan_aset
function asetTerakhir(args) {
  const aset = semuaTugas(FOLDER, epTugas(openSeries(FOLDER))).findLast((t) => t.aset && t.status === 'selesai')?.aset;
  return aset ? { alat: 'catat_persetujuan', contoh: { ...args, aset } } : { alat: 'ajukan_aset' };
}
function sesudahAset({ aset, status, hasil }) {
  if (status === 'gagal') return { langkah: arah('ajukan_aset', 'Perbaiki draf menurut pesan ini, lalu panggil ajukan_aset lagi.', { contoh: aset }) };
  return {
    // karakter yang hanya suara tidak punya gambar
    ...(hasil.file && existsSync(hasil.file) && { gambar: gambarMcp(hasil.file) }),
    langkah: arah('catat_persetujuan', 'Tunjukkan gambar contoh yang baru ini ke pemilik dan tanyakan lagi, juga bila draf sebelumnya sudah disetujui. Setelah pemilik setuju, catat persetujuannya. Bila pemilik ingin mengubah: perbaiki drafnya, lalu panggil ajukan_aset lagi.', { contoh: { jenis: 'aset', aset, kata_pemilik: SALIN }, tanya: `Ini contoh terbaru ${aset.jenis} "${aset.id}"${hasil.file ? ` (${hasil.file})` : ''}. Apakah sudah setuju untuk masuk pustaka?` }),
  };
}
function cekSuaraLengkap(ep) {
  const { kurang } = rencanaSuara(ep);
  if (kurang.length) throw galat(`Suara belum lengkap: ${kurang.length} baris belum dibuat, sudah berubah, atau belum dipindahkan ke tempat barunya (${kurang.join(', ')}). Jalankan buat_suara dulu.`);
}

// ---------- pemeriksaan isi dan jawaban ----------
// tahap (nextStep) saat alat ini diterima; yang tidak tercantum bisa dipanggil kapan saja
const TAHAP = {
  simpan_naskah: ['naskah', 'suara', 'preview', 'render', 'tutup'], buat_suara: ['suara', 'preview', 'render', 'tutup'],
  buka_preview: ['preview', 'render', 'tutup'], render_episode: ['render', 'tutup'], tutup_episode: ['tutup'],
};
// menyarankan alat yang pasti ditolak hanya membuat agent berputar-putar
function bisa(alat) {
  try {
    // contohnya bergantung pada apa yang sedang ditunggu, jadi diambil dari langkah cerita
    if (['catat_persetujuan', 'cek_tugas'].includes(alat)) return false;
    if (['atur_pemain', 'ingat_cerita'].includes(alat)) return !!openSeries(FOLDER);
    if (!TAHAP[alat]) return true;
    const { langkah, ep } = nextStep(FOLDER);
    return TAHAP[alat].includes(langkah) && (alat === 'simpan_naskah' ? !belumIngat(ep) : alat === 'buat_suara' || !langkahSuara(ep));
  } catch { return false; }
}
const SEBUTAN = { string: 'teks', number: 'angka', int: 'angka bulat', boolean: 'true atau false', array: 'daftar [...]', object: 'objek {...}', record: 'objek {...}' };
// pesan bawaan zod memakai nama tipe bahasa Inggris
const pesanIsi = (i) => (i.code === 'invalid_type' && SEBUTAN[i.expected] ? `${i.message.includes('undefined') ? 'Wajib diisi' : 'Harus berupa'}: ${SEBUTAN[i.expected]}.` : i.message);
const jalur = (path) => path.reduce((s, k) => (typeof k === 'number' ? `${s}[${k}]` : s ? `${s}.${k}` : String(k)), '') || 'isi';
function periksaIsi(nama, args) {
  const { skema } = ALAT[nama], h = skema.safeParse(args ?? {}, { error: z.locales.id().localeError });
  if (h.success) return h.data;
  const kesalahan = h.error.issues.map((i) => ({
    lokasi: jalur(i.path),
    pesan: i.code !== 'unrecognized_keys' ? pesanIsi(i)
      : `${i.keys.map((k) => `"${k}"`).join(', ')} tidak dikenal di sini.${i.path.length ? '' : ` Yang ada: ${Object.keys(skema.shape).join(', ') || '(alat ini tidak butuh isi)'}.`}`,
  }));
  throw galat(`Isi ${nama} belum benar. Lihat "kesalahan".`, { kesalahan, alat: nama });
}

export async function jawab(nama, args) {
  let isi, gambar = [], langkah;
  try {
    if (!Object.hasOwn(ALAT, nama)) throw galat(`Alat "${nama}" tidak ada. Pilihan: ${Object.keys(ALAT).join(', ')}.`);
    ({ gambar = [], langkah, ...isi } = await ALAT[nama].jalankan(periksaIsi(nama, args)));
    isi = { ok: true, ...isi };
  } catch (e) {
    isi = { ok: false, pesan: e.message, ...(e.kesalahan && { kesalahan: e.kesalahan }) };
    const alat = e.alat ?? (e.ulang && nama);
    langkah = e.langkah ?? (alat && (e.contoh || bisa(alat)) && arah(alat, `Perbaiki isinya, lalu panggil ${alat} lagi.`, { contoh: e.contoh, topik: e.topik }));
  }
  langkah ||= langkahBerikut();
  return { content: [{ type: 'text', text: JSON.stringify({ ...isi, langkah_berikutnya: langkah }) }, ...gambar], ...(!isi.ok && { isError: true }) };
}

// Hanya kata kunci dasar: sebagian penyedia model menolak seluruh alat bila menemukan kata kunci lain.
const skemaAlat = (skema) => {
  const { $schema, ...isi } = z.toJSONSchema(skema, {
    io: 'input',
    override: ({ jsonSchema: j }) => {
      if (j.exclusiveMinimum === 0 && j.type === 'integer') j.minimum = 1;
      // sfx juga menerima nama saja, tetapi yang diumumkan satu bentuk
      if (j.anyOf) { Object.assign(j, j.anyOf.find((x) => x.type === 'object')); delete j.anyOf; }
      for (const k of ['exclusiveMinimum', 'propertyNames', 'default', 'pattern', ...(j.maximum >= Number.MAX_SAFE_INTEGER ? ['maximum'] : []), ...(j.minimum <= Number.MIN_SAFE_INTEGER ? ['minimum'] : []), ...(j.additionalProperties === false ? ['additionalProperties'] : [])]) delete j[k];
    },
  });
  return isi;
};

// `ganti` hanya dipakai test: pekerja tiruan dan waktu tunggu cek_tugas
export async function mulai(ganti = {}) {
  Object.assign(pilihan, ganti);
  // stdout hanya untuk JSON-RPC
  for (const k of ['log', 'info', 'debug']) console[k] = console.error;
  const server = new Server({ name: 'studio-animasi', version: '1.0.0' }, { capabilities: { tools: {}, prompts: {} }, instructions: instruksi() });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: Object.entries(ALAT).map(([name, { uraian, skema }]) => ({ name, description: uraian, inputSchema: skemaAlat(skema) })) }));
  server.setRequestHandler(CallToolRequestSchema, ({ params }) => jawab(params.name, params.arguments));
  server.setRequestHandler(ListPromptsRequestSchema, () => ({ prompts: daftarPanduan().map(({ topik, judul, uraian }) => ({ name: topik, title: judul, description: uraian })) }));
  server.setRequestHandler(GetPromptRequestSchema, ({ params }) => {
    const { uraian, isi } = bacaPanduan(params.name);
    return { description: uraian, messages: [{ role: 'user', content: { type: 'text', text: isi } }] };
  });
  // klien yang pergi menutup stdin; pekerja berhenti sendiri karena IPC-nya putus
  process.stdin.on('end', () => process.exit(0));
  await server.connect(new StdioServerTransport());
}

if (dijalankanLangsung(import.meta.url)) await mulai();
