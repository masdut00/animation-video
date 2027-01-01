import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as jeda } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { CUACA } from '../engines/animation/src/stage/langit.js';
import { loadCatalog } from '../library/catalog.mjs';
import { bacaTugas, mulaiTugas, semuaTugas } from '../mcp/lib/jobs.mjs';
import { planVoice } from '../mcp/lib/voice.mjs';

const SERVER = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
const UJI = fileURLToPath(new URL('fixtures/server-uji.mjs', import.meta.url));
const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const NAMA = ['status_serial', 'simpan_konsep', 'daftar_pustaka', 'contoh_gambar', 'atur_pemain', 'simpan_naskah', 'catat_persetujuan', 'buat_suara',
  'buka_preview', 'render_episode', 'cek_tugas', 'tutup_episode', 'ajukan_aset', 'ingat_cerita', 'panduan'];

const [PEKERJA_UJI, PEKERJA_DIAM] = ['uji', 'diam'].map((x) => fileURLToPath(new URL(`fixtures/pekerja-${x}.mjs`, import.meta.url)));

const akar = mkdtempSync(join(tmpdir(), 'Kisah Éka 東 '));
const klien = new Set();
after(async () => {
  for (const k of klien) await k.close();
  // pekerja yang dimulai oleh diterima()
  while (process.getActiveResourcesInfo().includes('ProcessWrap')) await jeda(50);
  rmSync(akar, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
let n = 0;
const folderBaru = () => join(akar, `cerita ${++n}`);
const lingkungan = (cerita) => ({ ...process.env, STUDIO_CERITA: cerita });

async function sambung(cerita, server = UJI) {
  const k = new Client({ name: 'uji', version: '1' });
  await k.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: lingkungan(cerita), cwd: tmpdir(), stderr: 'ignore' }));
  klien.add(k);
  k.cerita = cerita;
  return k;
}
// contoh naskah hanya bentuk satu adegan, jadi agent menggantinya dengan naskah lengkap
const isiNaskah = (l) => (l.alat === 'simpan_naskah' && l.contoh.naskah.adegan.length < 2 ? { naskah: naskah(l.contoh.naskah.episode, l.contoh.naskah.akhir.jenis === 'tuntas' ? l.contoh.naskah.episode : 99) } : l.contoh);
// mengisi setiap "<...>" di contoh, seperti agent yang menulis isi sebenarnya
const isiPemilik = (contoh) => JSON.parse(JSON.stringify(contoh), (kunci, isi) => (typeof isi === 'string' && /^<.*>$/.test(isi) ? (kunci === 'kata_pemilik' ? 'iya setuju' : 'Bimo menemukan dompetnya.') : isi));
const dipantau = new Set();
// Panggilan yang disarankan dijalankan sungguhan pada salinan cerita, jadi cerita yang diuji tidak berubah.
async function diterima(cerita, l) {
  const cermin = folderBaru();
  const salin = () => cpSync(cerita, cermin, { recursive: true, force: true, filter: (f) => !/[\\/](lambat|kerja\.lock|\.mesin)$|\.tmp$/.test(f) });
  // file bisa hilang selama pekerja masih menulis
  for (let coba = 1; existsSync(cerita); coba++) { try { salin(); break; } catch (e) { if (coba > 20) throw e; await jeda(50); } }
  process.env.STUDIO_CERITA = cermin;
  const server = await import(`../mcp/server.mjs?${n}`);
  Object.assign(server.pilihan, { pekerja: ['catat_persetujuan', 'contoh_gambar'].includes(l.alat) ? PEKERJA_UJI : PEKERJA_DIAM, tahan: 0 });
  const r = await server.jawab(l.alat, isiPemilik(isiNaskah(l)));
  assert.ok(!r.isError, `disarankan tetapi ditolak: ${JSON.stringify(l)}\n${r.content[0].text}`);
}
// Setiap jawaban di file test ini diperiksa: langkah_berikutnya ada, dan panggilan yang disarankan diterima.
async function panggil(k, name, args = {}) {
  const r = await k.callTool({ name, arguments: args });
  const isi = JSON.parse(r.content[0].text), l = isi.langkah_berikutnya;
  assert.ok(l, `${name}: tanpa langkah_berikutnya`);
  assert.ok(NAMA.includes(l.alat) && l.pesan && 'tanya_pemilik' in l, JSON.stringify(l));
  // dimatikan untuk cerita yang filenya rusak, dan saat test memanggil sendiri setiap saran
  const pantau = l.alat === 'cek_tugas' && k.cerita + l.contoh.tugas;
  if (!k.tanpaCermin && !dipantau.has(pantau)) await diterima(k.cerita, l);
  if (pantau) dipantau.add(pantau);
  assert.equal(isi.ok, !r.isError);
  return { ...isi, l, gambar: r.content.find((c) => c.type === 'image') };
}
const berhasil = async (...a) => { const h = await panggil(...a); assert.ok(h.ok, JSON.stringify(h)); return h; };
const ditolak = async (pola, ...a) => { const h = await panggil(...a); assert.equal(h.ok, false, JSON.stringify(h)); assert.match(JSON.stringify(h).replaceAll('\\"', '"'), pola); return h; };
async function tunggu(k, tugas) {
  for (;;) {
    const h = await berhasil(k, 'cek_tugas', { tugas });
    if (h.status !== 'jalan') return h;
  }
}

// ajakan mencoba lagi, yang tidak boleh ada sesudah gagal dua kali
const LAGI = /sekali lagi|(panggil|jalankan) \w+ lagi/i;

const naskah = (ep, total, ubah = () => {}) => {
  // siapNaskah mengganti nama Raka
  const sb = JSON.parse(JSON.stringify(contoh).replaceAll('Raka!', 'Udin!'));
  sb.episode = ep;
  sb.akhir = { jenis: ep === total ? 'tuntas' : 'terpotong' };
  ubah(sb);
  return sb;
};
const setuju = (k, jenis, lain) => berhasil(k, 'catat_persetujuan', { jenis, kata_pemilik: 'iya setuju', ...lain });
async function siapNaskah(k, jumlahEpisode = 2) {
  await berhasil(k, 'simpan_konsep', { judul: 'Kunci Nek Ipah', jumlahEpisode, garisBesar: Array.from({ length: jumlahEpisode }, (_, i) => `Isi ${i + 1}`) });
  await setuju(k, 'konsep');
  await berhasil(k, 'simpan_konsep', { gaya: { subtitle_warna: 'biru', subtitle_ukuran: 'besar', suasana: 'malam' } });
  await setuju(k, 'gaya');
  await berhasil(k, 'atur_pemain', { pemain: [{ id: 'bimo' }, { id: 'raka', nama: 'Udin' }, { id: 'nek-ipah' }, { id: 'narrator' }] });
  await setuju(k, 'pemain');
}
async function buatSuara(k) {
  const rencana = await berhasil(k, 'buat_suara');
  assert.equal(rencana.tugas, undefined);
  const mulai = await berhasil(k, 'buat_suara', { konfirmasi_huruf: rencana.huruf });
  return tunggu(k, mulai.tugas);
}
async function sampaiPreview(k, ep, total) {
  await berhasil(k, 'simpan_naskah', { naskah: naskah(ep, total) });
  await setuju(k, 'naskah');
  assert.equal((await buatSuara(k)).status, 'selesai');
  const h = await tunggu(k, (await berhasil(k, 'buka_preview')).tugas);
  assert.equal(h.status, 'selesai');
  return h;
}

test('tools/list memuat tepat 15 alat, juga saat dijalankan dari folder lain', async () => {
  const k = await sambung(folderBaru(), SERVER);
  const { tools } = await k.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), [...NAMA].sort());
  assert.ok(tools.every((t) => t.description.length > 40 && t.inputSchema.type === 'object'));
  // kata kunci yang ditolak sebagian penyedia model
  assert.doesNotMatch(JSON.stringify(tools), /9007199254740991/);
  assert.doesNotMatch(JSON.stringify(tools), /"(\$schema|\$ref|propertyNames|exclusiveMinimum|const|default|pattern|anyOf|additionalProperties)"/);
  assert.ok(tools.every((t) => t.inputSchema.properties));
  assert.equal(k.getServerVersion().name, 'studio-animasi');
});

test('panduan menjadi instructions, prompt, dan alat', async () => {
  const k = await sambung(folderBaru());
  assert.match(k.getInstructions(), /langkah_berikutnya/);
  const { prompts } = await k.listPrompts();
  const mulai = prompts.find((p) => p.name === 'mulai');
  assert.ok(mulai.title && mulai.description);
  const { messages } = await k.getPrompt({ name: 'mulai' });
  assert.match(messages[0].content.text, /^# /);
  const daftar = await berhasil(k, 'panduan');
  assert.deepEqual(daftar.topik.map((t) => t.topik), prompts.map((p) => p.name));
  assert.equal((await berhasil(k, 'panduan', { topik: 'mulai' })).isi, messages[0].content.text);
  await ditolak(/Pilihan: .*mulai/, k, 'panduan', { topik: '../package' });
});

test('setiap jawaban, termasuk kesalahan, memuat langkah_berikutnya', async () => {
  const f = folderBaru(), k = await sambung(f);
  assert.equal((await berhasil(k, 'status_serial')).l.alat, 'simpan_konsep');
  for (const name of NAMA) await panggil(k, name);
  assert.ok(!existsSync(join(f, 'serial.json')));
  await ditolak(/Alat "bikin_video" tidak ada.*render_episode/, k, 'bikin_video');
  const salah = await ditolak(/"foo" tidak dikenal.*episode/, k, 'buat_suara', { foo: 1 });
  // belum ada cerita, jadi buat_suara yang sudah dibetulkan pun ditolak
  assert.equal(salah.l.alat, 'simpan_konsep');
  await ditolak(/"lokasi":"episode","pesan":"Harus berupa: angka/, k, 'buat_suara', { episode: 'satu' });
  await ditolak(/"lokasi":"kata_pemilik","pesan":"Wajib diisi: teks/, k, 'catat_persetujuan', { jenis: 'konsep' });
  await ditolak(/naskah\.adegan/, k, 'simpan_naskah', { naskah: { episode: 1, judul: 'x', akhir: { jenis: 'tuntas' } } });
  // serial rusak: tetap dijawab dan file tidak ditimpa
  mkdirSync(f, { recursive: true });
  writeFileSync(join(f, 'serial.json'), '{rusak');
  k.tanpaCermin = true;
  for (const name of NAMA) await panggil(k, name);
  await ditolak(/serial\.json.*rusak/, k, 'status_serial');
  assert.equal(readFileSync(join(f, 'serial.json'), 'utf8'), '{rusak');
});

test('persetujuan butuh kata-kata pemilik', async () => {
  const f = folderBaru(), k = await sambung(f);
  await berhasil(k, 'simpan_konsep', { judul: 'A', jumlahEpisode: 1, garisBesar: ['a'] });
  const { l } = await ditolak(/kata_pemilik/, k, 'catat_persetujuan', { jenis: 'konsep' });
  assert.equal(l.alat, 'catat_persetujuan');
  // contoh yang disalin mentah-mentah bukan persetujuan
  await ditolak(/kata pemilik/, k, 'catat_persetujuan', l.contoh);
  assert.equal((await setuju(k, 'konsep')).l.contoh.gaya.subtitle_warna, 'kuning');
  assert.match(readFileSync(join(f, 'persetujuan.jsonl'), 'utf8'), /"konsep".*"iya setuju"/);
});

test('contoh konsep hanya bentuk, dan pertanyaan konsep menunjukkan garis besar serta menolak pilihan sebagai persetujuan', async () => {
  const k = await sambung(folderBaru());
  const { l } = await berhasil(k, 'status_serial');
  assert.match(l.pesan, /hanya bentuk/);
  assert.doesNotMatch(JSON.stringify(l.contoh), /Kunci|misteri|lucu/);
  const h = await berhasil(k, 'simpan_konsep', { judul: 'Lampu Warung', jumlahEpisode: 2, garisBesar: ['Lampu padam', 'Lampu menyala'] });
  assert.match(h.l.tanya_pemilik, /1\. Lampu padam.*2\. Lampu menyala.*Setuju dengan garis besar ini/s);
  assert.match(h.l.pesan, /[Mm]emilih premis.*bukan persetujuan/);
  assert.doesNotMatch(h.l.pesan, /Apakah/, 'hanya satu bentuk pertanyaan');
});

test('pemilik boleh menerima naskah bernilai rendah, tetapi baru sesudah diperbaiki dan dengan kata-katanya sendiri', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  const datar = naskah(1, 2, (sb) => sb.adegan.forEach((a) => a.shot.forEach((x) => { if (x.dialog) x.dialog.emosi = 'confident'; })));
  const simpan = (kata) => ({ naskah: datar, ...(kata && { kata_pemilik: kata }) });
  // belum pernah diperbaiki: tidak ditawarkan, dan kata pemilik belum berlaku
  const satu = await ditolak(/nilainya/, k, 'simpan_naskah', simpan('simpan apa adanya'));
  assert.equal(satu.l.tanya_pemilik, null);
  assert.doesNotMatch(satu.pesan, /apa adanya/);
  // mengirim ulang naskah yang sama bukan perbaikan
  assert.equal((await ditolak(/nilainya/, k, 'simpan_naskah', simpan())).l.tanya_pemilik, null);
  // mengganti satu emosi juga bukan
  datar.adegan[0].shot[1].dialog.emosi = 'nervous';
  assert.equal((await ditolak(/nilainya/, k, 'simpan_naskah', simpan())).l.tanya_pemilik, null);
  await k.close();
  // juga bila nilainya naik karena satu wajah kini cocok dengan suaranya
  const f3 = folderBaru(), k3 = await sambung(f3), bentrok = structuredClone(datar), s = bentrok.adegan[0].shot.filter((x) => x.dialog)[2];
  await siapNaskah(k3);
  s.aksi = [{ karakter: 'bimo', gerakan: 'bicara', ekspresi: 'senang' }];
  Object.assign(s.dialog, { karakter: 'bimo', emosi: 'sad' });
  const nilai = async () => { const x = await ditolak(/nilainya/, k3, 'simpan_naskah', { naskah: bentrok }); assert.equal(x.l.tanya_pemilik, null); return Number(x.pesan.match(/nilainya (\d+)/)[1]); };
  const semula = await nilai();
  s.dialog.emosi = 'happy';
  assert.ok(await nilai() > semula);
  await k3.close();
  datar.adegan[0].shot.filter((x) => x.dialog).slice(0, 3).forEach((x) => { x.dialog.teks += ' Serius!'; });
  const k2 = await sambung(f), dua = await ditolak(/nilainya/, k2, 'simpan_naskah', simpan());
  assert.match(dua.l.tanya_pemilik, /apa adanya/);
  assert.match(dua.l.pesan, /kata_pemilik/);
  await ditolak(/masih berisi contoh/, k2, 'simpan_naskah', simpan('<salin kata-kata pemilik di chat>'));
  // pemeriksaan bentuk tidak bisa dilewati
  const rusak = structuredClone(datar);
  rusak.adegan[0].latar = 'bulan';
  await ditolak(/Naskah ditolak/, k2, 'simpan_naskah', { naskah: rusak, kata_pemilik: 'simpan saja apa adanya' });
  // jawaban pemilik hanya berlaku untuk naskah yang dilihatnya
  const lain = structuredClone(datar);
  lain.adegan[0].shot.find((x) => x.dialog).dialog.teks = 'Baris ini belum pernah dilihat pemilik.';
  const catatan = () => readFileSync(join(f, 'episodes', 'EP001', 'penilaian.json'), 'utf8'), tercatat = catatan();
  for (let i = 0; i < 3; i++) {
    const x = await ditolak(/nilainya/, k2, 'simpan_naskah', { naskah: lain, kata_pemilik: 'simpan saja apa adanya' });
    assert.match(x.l.pesan, /tanpa "kata_pemilik"/);
    assert.equal(x.l.tanya_pemilik, null);
    assert.equal(catatan(), tercatat);
  }
  const h = await berhasil(k2, 'simpan_naskah', simpan('simpan saja apa adanya'));
  assert.ok(h.nilai < 75 && h.sebaiknya_diperbaiki.length);
  assert.match(readFileSync(join(f, 'persetujuan.jsonl'), 'utf8'), /"nilai","episode":1,"nilai_naskah":\d+,"kata_pemilik":"simpan saja apa adanya"/);
  // tetap harus disetujui seperti naskah lain
  assert.equal(h.l.contoh.jenis, 'naskah');
  // hitungan mulai lagi sesudah berhasil disimpan
  assert.equal((await ditolak(/nilainya/, k2, 'simpan_naskah', { naskah: lain, kata_pemilik: 'simpan saja apa adanya' })).l.tanya_pemilik, null);
  const bagus = await berhasil(k2, 'simpan_naskah', { naskah: naskah(1, 2) });
  assert.match(bagus.periksa_cerita, /bentuk.*siapa ingin apa.*salah.*berbeda di akhir/s);
});

test('cerita yang ditambah episodenya meminta akhir baru, bukan hanya jenis akhir', async () => {
  const k = await sambung(folderBaru());
  await siapNaskah(k, 1);
  await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 1) });
  const { l } = await berhasil(k, 'simpan_konsep', { jumlahEpisode: 2, garisBesar: ['Isi 1', 'Isi 2'] });
  const { l: sesudah } = l.alat === 'catat_persetujuan' ? await setuju(k, 'konsep') : { l };
  assert.equal(sesudah.alat, 'simpan_naskah');
  assert.match(sesudah.pesan, /dialog.*terakhir.*pertanyaan baru.*akhir\.jenis/s);
});

test('naskah episode 2 ditolak sebelum ingat_cerita dipanggil', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  await setuju(k, 'preview');
  await tunggu(k, (await berhasil(k, 'render_episode')).tugas);
  const { l } = await berhasil(k, 'tutup_episode', { ringkasan: 'Dompet hilang.', kejadian: [{ adegan: 'a01', isi: 'Dompet Bimo hilang' }], gantungBaru: [{ id: 'g1', pertanyaan: 'Siapa pemotretnya?', rencanaEpisode: 2 }] });
  assert.equal(l.alat, 'ingat_cerita');
  assert.equal((await ditolak(/ingat_cerita/, k, 'simpan_naskah', { naskah: naskah(2, 2) })).l.alat, 'ingat_cerita');
  // pencarian saja tidak dihitung membaca seluruh ingatan
  assert.equal((await berhasil(k, 'ingat_cerita', { cari: 'dompet' })).l.alat, 'ingat_cerita');
  const h = await berhasil(k, 'ingat_cerita');
  assert.match(JSON.stringify(h.gantungTerbuka), /g1/);
  assert.equal(h.l.alat, 'simpan_naskah');
  await k.close();
  const k2 = await sambung(f);
  const kenangan = naskah(2, 2);
  kenangan.adegan[0].kilas_balik = { episode: 1, adegan: 'z99' };
  assert.match(JSON.stringify((await ditolak(/Naskah ditolak/, k2, 'simpan_naskah', { naskah: kenangan })).kesalahan), /kilas_balik.*a01/);
  kenangan.adegan[0].kilas_balik.adegan = 'a01';
  await berhasil(k2, 'simpan_naskah', { naskah: kenangan });
  await ditolak(/sudah ditutup|bukan 1/, k2, 'simpan_naskah', { naskah: naskah(1, 2) });
});

test('contoh naskah di langkah_berikutnya benar bentuknya, dan ditolak bila dikirim apa adanya', async () => {
  const k = await sambung(folderBaru());
  await siapNaskah(k);
  const { l } = await berhasil(k, 'status_serial');
  assert.equal(l.alat, 'simpan_naskah');
  assert.ok(l.contoh.naskah.adegan[0].cuaca);
  assert.match(l.pesan, /ditolak bila dikirim apa adanya.*penulis-cerita/);
  const h = await ditolak(/nilainya \d+, minimal 75.*50 detik/, k, 'simpan_naskah', l.contoh);
  assert.deepEqual([h.l.alat, h.l.contoh.topik], ['panduan', 'periksa-naskah']);
  assert.ok(h.kesalahan.every((x) => x.lokasi && x.pesan && x.perbaikan));
  assert.ok(!existsSync(join(k.cerita, 'episodes', 'EP001', 'storyboard.json')));
  // pilihan cuaca dan cara mengisi kilas_balik terbaca dari skema alatnya
  const { adegan } = (await k.listTools()).tools.find((t) => t.name === 'simpan_naskah').inputSchema.properties.naskah.properties, isi = adegan.items.properties;
  for (const c of Object.keys(CUACA)) assert.ok(isi.cuaca.description.includes(c), c);
  assert.match(isi.kilas_balik.description, /"episode".*"adegan"/);
  const salah = structuredClone(l.contoh.naskah);
  salah.adegan[0].cuaca = 'hujn';
  const tolak = await ditolak(/Naskah ditolak/, k, 'simpan_naskah', { naskah: salah });
  assert.match(JSON.stringify(tolak.kesalahan), /cuaca.*hujan/);
  assert.match(tolak.l.pesan, /periksa-naskah/);
});

test('alur palsu konsep sampai tutup berhasil di folder berspasi', async () => {
  const f = folderBaru(), k = await sambung(f), ep = join(f, 'episodes', 'EP001');
  await siapNaskah(k, 1);
  const simpan = await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 1) });
  assert.ok(simpan.perkiraan_detik > 50);
  await ditolak(/naskah episode 1 belum disetujui/, k, 'buat_suara');
  const { l } = await setuju(k, 'naskah');
  assert.deepEqual([l.alat, l.contoh], ['buat_suara', { episode: 1 }]);

  const rencana = await berhasil(k, 'buat_suara');
  assert.ok(rencana.baris.length === 13 && rencana.huruf === rencana.kredit && rencana.huruf > 700);
  assert.match(rencana.l.tanya_pemilik, new RegExp(String(rencana.huruf)));
  assert.deepEqual(rencana.l.contoh, { episode: 1, konfirmasi_huruf: rencana.huruf });
  assert.ok(!existsSync(join(ep, 'suara')));
  await ditolak(/konfirmasi_huruf 5/, k, 'buat_suara', { konfirmasi_huruf: 5 });
  await ditolak(/Suara belum lengkap/, k, 'buka_preview');

  // kuota habis di tengah: gagal, sisanya bisa dilanjutkan
  writeFileSync(join(f, 'kuota'), '4');
  const putus = await buatSuara(k);
  assert.equal(putus.status, 'gagal');
  assert.match(putus.pesan, /Kuota/);
  assert.equal(putus.hasil.kurang.length, 9);
  assert.equal(putus.l.alat, 'buat_suara');
  rmSync(join(f, 'kuota'));
  assert.equal((await buatSuara(k)).hasil.selesai.length, 9);
  assert.match((await berhasil(k, 'buat_suara')).pesan, /sudah lengkap/);

  await ditolak(/"studio" tidak dikenal di sini\. Yang ada: episode/, k, 'buka_preview', { studio: true });
  const t0 = Date.now(), { tugas } = await berhasil(k, 'buka_preview');
  assert.ok(Date.now() - t0 < 2000);
  const pv = await tunggu(k, tugas);
  assert.deepEqual([pv.status, pv.persen, pv.hasil.file], ['selesai', 100, join(ep, 'preview.mp4')]);
  assert.equal(readFileSync(pv.hasil.file, 'utf8'), 'preview {"aksen":"#5fd0ff","ukuran":92}');
  assert.deepEqual([pv.l.alat, pv.l.contoh.jenis], ['catat_persetujuan', 'preview']);
  await setuju(k, 'preview');
  const fin = await tunggu(k, (await berhasil(k, 'render_episode')).tugas);
  assert.equal(fin.hasil.file, join(ep, 'surat-di-tiang-gang.mp4'));
  assert.equal(fin.l.alat, 'tutup_episode');
  const tutup = await berhasil(k, 'tutup_episode', isiPemilik(fin.l.contoh));
  assert.equal(tutup.l.alat, 'simpan_konsep');
  assert.match(tutup.l.tanya_pemilik, /menambah/);
  assert.ok(!existsSync(join(f, 'kerja.lock')));
});

test('render_episode sebelum preview disetujui ditolak', async () => {
  const k = await sambung(folderBaru());
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  const h = await ditolak(/preview episode 1 belum disetujui/, k, 'render_episode');
  assert.deepEqual([h.l.alat, h.l.contoh.jenis], ['catat_persetujuan', 'preview']);
});

test('mengganti gaya atau naskah membuat preview lama tidak bisa disetujui', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  const g = await berhasil(k, 'simpan_konsep', { gaya: { subtitle_warna: 'hijau' } });
  assert.equal(g.l.alat, 'buka_preview');
  assert.deepEqual(g.gaya, { subtitle_warna: 'hijau', subtitle_ukuran: 'besar', suasana: 'malam' });
  await ditolak(/buka_preview/, k, 'catat_persetujuan', { jenis: 'preview', kata_pemilik: 'ya' });

  // naskah diganti selama preview dirender: hasilnya berisi naskah lama
  writeFileSync(join(f, 'lambat'), '');
  const { tugas } = await berhasil(k, 'buka_preview');
  const ganti = naskah(1, 2, (sb) => { sb.adegan[0].shot[0].gerak_kamera = 'tetap'; });
  assert.equal((await berhasil(k, 'simpan_naskah', { naskah: ganti })).l.alat, 'cek_tugas');
  rmSync(join(f, 'lambat'));
  assert.equal((await tunggu(k, tugas)).status, 'selesai');
  await setuju(k, 'naskah');
  assert.equal((await berhasil(k, 'status_serial')).l.alat, 'buka_preview');
});

test('satu pekerjaan sekaligus dengan antrean, juga dari dua server, dan persen tidak pernah turun', async () => {
  const f = folderBaru(), k = await sambung(f), lain = await sambung(f);
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  writeFileSync(join(f, 'lambat'), '');
  const { tugas } = await berhasil(k, 'buka_preview');
  for (const s of [k, lain]) {
    const h = await ditolak(/masih berjalan/, s, 'buka_preview');
    assert.deepEqual([h.l.alat, h.l.contoh], ['cek_tugas', { tugas }]);
  }
  let h;
  // pekerjaan lain antre, terlihat di cek_tugas, dan jalan sendiri begitu gilirannya tiba
  const aset = { jenis: 'latar', id: 'warung' }, antre = await berhasil(lain, 'ajukan_aset', aset);
  do { h = await berhasil(lain, 'cek_tugas', { tugas: antre.tugas }); } while (!h.antre);
  assert.deepEqual([h.status, h.persen], ['jalan', 0]);
  assert.match(h.pesan, /Menunggu giliran/);
  assert.match((await ditolak(/masih berjalan/, k, 'catat_persetujuan', { jenis: 'aset', aset, kata_pemilik: 'ya' })).l.pesan, /contoh yang baru/);
  const foto = { jenis: 'latar', id: 'gang-malam' };
  assert.deepEqual((await ditolak(/menunggu pekerjaan lain/, lain, 'contoh_gambar', foto)).l.contoh, foto);
  do { h = await berhasil(lain, 'cek_tugas', { tugas }); } while (h.persen < 50);
  assert.deepEqual([h.status, h.persen, h.tugas], ['jalan', 50, tugas]);
  rmSync(join(f, 'lambat'));
  assert.equal((await tunggu(lain, tugas)).status, 'selesai');
  h = await tunggu(k, antre.tugas);
  assert.deepEqual([h.status, h.antre, h.pesan], ['selesai', undefined, undefined]);
  assert.ok((await berhasil(lain, 'contoh_gambar', foto)).gambar);
  assert.ok(!existsSync(join(f, 'kerja.lock')));
});

test('status tugas tetap terbaca setelah server dijalankan ulang, dan tugas yang terputus dilaporkan gagal', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  const selesai = (await sampaiPreview(k, 1, 2)).tugas;
  for (const sinyal of ['tutup', 'SIGKILL']) {
    writeFileSync(join(f, 'lambat'), '');
    const s = await sambung(f), { tugas } = await berhasil(s, 'buka_preview');
    const { pid } = JSON.parse(readFileSync(join(f, 'episodes', 'EP001', 'tugas', `${tugas}.json`), 'utf8'));
    if (sinyal === 'tutup') await s.close(); else process.kill(s.transport.pid, sinyal);
    for (let i = 0; ; i++) {
      try { process.kill(pid, 0); } catch { break; }
      assert.ok(i < 100, `${sinyal}: pekerja masih hidup`);
      await jeda(50);
    }
    const h = await berhasil(k, 'cek_tugas', { tugas });
    assert.equal(h.status, 'gagal', sinyal);
    assert.match(h.pesan, /terputus/i);
    assert.equal(h.l.alat, sinyal === 'tutup' ? 'buka_preview' : 'status_serial');
    if (sinyal !== 'tutup') assert.doesNotMatch(h.l.tanya_pemilik, LAGI);
    rmSync(join(f, 'lambat'));
  }
  assert.equal((await berhasil(k, 'cek_tugas', { tugas: selesai })).status, 'selesai');
  // pekerja yang mati paksa meninggalkan kunci dan status "jalan"
  const dir = join(f, 'episodes', 'EP001', 'tugas'), mati = 'preview-ep1-zzz';
  writeFileSync(join(dir, `${mati}.json`), JSON.stringify({ id: mati, jenis: 'preview', ep: 1, pid: 2 ** 30, status: 'jalan', persen: 40, mulai: new Date().toISOString() }));
  writeFileSync(join(f, 'kerja.lock'), JSON.stringify({ pid: 2 ** 30, id: mati, jenis: 'preview' }));
  assert.equal((await berhasil(k, 'cek_tugas', { tugas: mati })).status, 'gagal');
  assert.equal((await tunggu(k, (await berhasil(k, 'buka_preview')).tugas)).status, 'selesai');
  // kesalahan pustaka diberi arah yang jelas
  writeFileSync(join(f, 'rusak'), '');
  const gagal = await tunggu(k, (await berhasil(k, 'buka_preview')).tugas);
  assert.match(gagal.pesan, /^Pekerjaan gagal: Browser crashed\.$/);
  await ditolak(/Tugas .* tidak ada/, k, 'cek_tugas', { tugas: '../../serial' });
});

test('tidak ada keluaran selain JSON-RPC di stdout', async () => {
  const p = spawn(process.execPath, [UJI], { env: lingkungan(folderBaru()), cwd: tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
  const baris = [];
  let galat = '';
  p.stderr.on('data', (d) => { galat += d; });
  createInterface({ input: p.stdout }).on('line', (b) => baris.push(b));
  const kirim = (o) => p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
  kirim({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'uji', version: '1' } } });
  kirim({ method: 'notifications/initialized' });
  kirim({ id: 2, method: 'tools/call', params: { name: 'contoh_gambar', arguments: { jenis: 'latar', id: 'gang-malam' } } });
  while (baris.length < 2) await jeda(20);
  p.stdin.end();
  const [kode] = await once(p, 'exit');
  assert.equal(kode, 0);
  assert.deepEqual(baris.map((b) => JSON.parse(b)).map((o) => [o.jsonrpc, o.id]), [['2.0', 1], ['2.0', 2]]);
  assert.match(galat, /sampah dari pustaka lain[\s\S]*Downloading/);
});

test('contoh_gambar mengembalikan gambar dan path filenya', async () => {
  const f = folderBaru(), k = await sambung(f);
  const isi = (h) => { assert.equal(h.gambar.mimeType, 'image/jpeg'); assert.equal(readFileSync(h.file).toString('base64'), h.gambar.data); return JSON.parse(readFileSync(h.file, 'utf8')); };
  assert.equal(isi(await berhasil(k, 'contoh_gambar', { jenis: 'latar', id: 'gang-siang', suasana: 'senja' })).timeline.shots[0].suasana, 'senja');
  assert.deepEqual(isi(await berhasil(k, 'contoh_gambar', { jenis: 'karakter', id: 'raka' })).timeline.shots[0].pemain.map((p) => p.karakter), ['raka']);
  const { timeline, detik } = isi(await berhasil(k, 'contoh_gambar', { jenis: 'gaya', gaya: { subtitle_warna: 'hijau', suasana: 'mencekam' } }));
  assert.deepEqual([timeline.gaya.aksen, timeline.shots[0].suasana], ['#8be36a', 'mencekam']);
  assert.ok(timeline.sub.some((s) => detik >= s.dari && detik < s.sampai && s.bagian.some((b) => b.tekan)), 'subtitle dengan kata berwarna terlihat');
  const lain = await berhasil(k, 'contoh_gambar', { jenis: 'gaya', gaya: { subtitle_warna: 'biru', suasana: 'mencekam' } });
  assert.match(lain.file, /gaya-biru-mencekam\.jpg$/);
  await ditolak(/Suasana "badai" tidak ada/, k, 'contoh_gambar', { jenis: 'gaya', gaya: { suasana: 'badai' } });
  await ditolak(/hanya suara/, k, 'contoh_gambar', { jenis: 'karakter', id: 'narrator' });
  await ditolak(/"gang" tidak ada.*gang-malam/, k, 'contoh_gambar', { jenis: 'latar', id: 'gang' });
  await ditolak(/"id"/, k, 'contoh_gambar', { jenis: 'latar' });
  await siapNaskah(k);
  await berhasil(k, 'simpan_konsep', { gaya: { suasana: 'senja' } });
  const tersimpan = isi(await berhasil(k, 'contoh_gambar', { jenis: 'gaya' })).timeline;
  assert.deepEqual([tersimpan.shots[0].suasana, tersimpan.gaya], ['senja', { aksen: '#5fd0ff', ukuran: 92 }]);
  await setuju(k, 'gaya');
  await ditolak(/simpan_naskah/, k, 'contoh_gambar', { jenis: 'shot', adegan: 'a01', shot: 1 });
  await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 2) });
  const shot = isi(await berhasil(k, 'contoh_gambar', { jenis: 'shot', adegan: 'a03', shot: 3 }));
  const s = shot.timeline.shots.find((x) => shot.detik >= x.dari && shot.detik < x.sampai);
  assert.deepEqual([s.adegan, s.indeks, s.kamera], ['a03', 2, 'rendah']);
  await ditolak(/4 shot/, k, 'contoh_gambar', { jenis: 'shot', adegan: 'a03', shot: 9 });
});

test('daftar_pustaka: ringkas, per jenis, dan pencarian', async () => {
  const k = await sambung(folderBaru());
  const semua = await berhasil(k, 'daftar_pustaka');
  assert.ok(semua.latar.includes('gang-malam') && semua.karakter.includes('bimo') && semua.emosi.includes('scared') && semua.gaya_suara.includes('whispering'));
  const { latar } = await berhasil(k, 'daftar_pustaka', { jenis: 'latar' });
  assert.ok(latar.find((l) => l.id === 'ruang-tamu').posisi.includes('sofa-kiri'));
  const cari = await berhasil(k, 'daftar_pustaka', { cari: 'JANTUNG' });
  assert.deepEqual(cari.sfx.map((s) => s.id), ['deg']);
  assert.equal(cari.latar, undefined);
  const { cuaca } = await berhasil(k, 'daftar_pustaka', { jenis: 'cuaca' });
  assert.deepEqual(cuaca.map((c) => c.id), Object.keys(CUACA));
  assert.ok(cuaca.every((c) => c.keterangan) && semua.efek.includes('petir'));
});

test('dunia muncul di pustaka bila katalog memuatnya', async () => {
  const { pustaka } = await import('../mcp/server.mjs'), katalog = loadCatalog(), tempat = [{ id: 'rumah-bimo', latar: 'ruang-tamu', pemilik: 'bimo', tetangga: ['warung'] }];
  assert.equal(pustaka(null, { ...katalog, dunia: undefined }).dunia, undefined);
  for (const dunia of [{ tempat }, tempat, new Map(tempat.map((x) => [x.id, x]))]) assert.deepEqual(pustaka(null, { ...katalog, dunia }).dunia, tempat);
});

test('ajukan_aset dan persetujuannya', async () => {
  const k = await sambung(folderBaru());
  const ajukan = async (id) => {
    const mulai = await berhasil(k, 'ajukan_aset', { jenis: 'latar', id });
    assert.deepEqual([mulai.l.alat, mulai.l.contoh], ['cek_tugas', { tugas: mulai.tugas }]);
    assert.match(mulai.l.pesan, /tanyakan lagi/);
    return tunggu(k, mulai.tugas);
  };
  // boleh sebelum ada cerita
  const buruk = await ajukan('rusak');
  assert.deepEqual([buruk.status, buruk.hasil.kesalahan[0].lokasi, buruk.l.alat, buruk.l.contoh], ['gagal', 'index.jsx:3', 'ajukan_aset', { jenis: 'latar', id: 'rusak' }]);
  const h = await ajukan('warung');
  assert.ok(h.status === 'selesai' && h.gambar && h.hasil.file);
  assert.match(h.l.pesan, /contoh yang baru.*tanyakan lagi/);
  assert.deepEqual(h.l.contoh.aset, { jenis: 'latar', id: 'warung' });
  assert.equal((await setuju(k, 'aset', { aset: { jenis: 'latar', id: 'warung' } })).id, 'warung@2');
  await ditolak(/"aset"/, k, 'catat_persetujuan', { jenis: 'aset', kata_pemilik: 'ya' });
});

test('Remotion Studio tidak pernah dijalankan: halamannya memuat isi .env dan terbuka di jaringan', () => {
  const akarRepo = fileURLToPath(new URL('../', import.meta.url));
  const file = ['mcp', 'library', 'scripts', 'engines', 'panduan'].flatMap((d) => readdirSync(join(akarRepo, d), { recursive: true }).map((f) => join(akarRepo, d, f))).filter((f) => /\.(m?js|jsx|py|md|cmd|ps1|sh)$/.test(f));
  assert.ok(file.length > 40);
  for (const f of [...file, join(akarRepo, 'install.mjs')]) assert.doesNotMatch(readFileSync(f, 'utf8'), /remotion[ -]studio|@remotion\/studio|bukaStudio|remotion-cli(?!\.js'\), 'browser', 'ensure')/i, f);
  assert.doesNotMatch(JSON.stringify(JSON.parse(readFileSync(join(akarRepo, 'package.json'), 'utf8')).scripts), /remotion/);
});

test('suara yang berubah sesudah preview: diarahkan ke buat_suara, bukan ditolak berulang-ulang', async () => {
  const f = folderBaru(), k = await sambung(f), rekaman = join(f, 'episodes', 'EP001', 'suara', 'rekaman.json');
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  // sama dengan model atau profil suara yang berganti lewat pembaruan repo
  const asli = readFileSync(rekaman, 'utf8'), lama = JSON.parse(asli);
  lama['a01-s01'].model = 'model_lama';
  writeFileSync(rekaman, JSON.stringify(lama));
  assert.equal((await berhasil(k, 'status_serial')).l.alat, 'buat_suara');
  assert.equal((await ditolak(/Suara belum lengkap/, k, 'catat_persetujuan', { jenis: 'preview', kata_pemilik: 'ya' })).l.alat, 'buat_suara');
  writeFileSync(rekaman, asli);
  assert.equal((await setuju(k, 'preview')).l.alat, 'render_episode');
  writeFileSync(rekaman, JSON.stringify(lama));
  assert.equal((await ditolak(/Suara belum lengkap/, k, 'render_episode')).l.alat, 'buat_suara');
  await buatSuara(k);
  assert.equal((await berhasil(k, 'status_serial')).l.alat, 'buka_preview');
});

test('tugas yang gagal: sebab dan pilihannya ditanyakan ke pemilik, dan tidak disuruh mencoba ketiga kali', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 2) });
  await setuju(k, 'naskah');
  for (const [galat, tanya, alat] of [
    ['ApiError: quota_exceeded', /habis.*kuota bulan baru.*kredit.*pendek/is, 'buat_suara'],
    ['ApiError: missing_permissions', /Text to Speech/, 'buat_suara'],
    ['ApiError: invalid_api_key', /ELEVENLABS_API_KEY.*\.env/s, 'buat_suara'],
    ['ApiError: voice_not_found', /Narator.*voice_id/s, 'atur_pemain'],
  ]) {
    writeFileSync(join(f, 'galat'), galat);
    const satu = await buatSuara(k);
    assert.equal(satu.status, 'gagal');
    assert.match(satu.l.tanya_pemilik, tanya);
    assert.equal(satu.l.alat, alat);
    // juga terlihat di percakapan baru
    assert.deepEqual((await berhasil(k, 'status_serial')).l, satu.l);
    const dua = await buatSuara(k);
    assert.match(dua.l.tanya_pemilik, tanya);
    assert.equal(dua.l.alat, alat === 'atur_pemain' ? alat : 'status_serial');
    assert.match(dua.l.pesan, /dua kali/);
  }
  rmSync(join(f, 'galat'));
  writeFileSync(join(f, 'galat'), 'RuntimeError: x');
  await buatSuara(k);
  assert.doesNotMatch((await buatSuara(k)).l.tanya_pemilik, LAGI);
  rmSync(join(f, 'galat'));
  assert.equal((await buatSuara(k)).l.alat, 'buka_preview');
  writeFileSync(join(f, 'rusak'), '');
  const gagal = async () => (await tunggu(k, (await berhasil(k, 'buka_preview')).tugas)).l;
  const satu = await gagal(), dua = await gagal();
  assert.deepEqual([satu.alat, dua.alat], ['buka_preview', 'status_serial']);
  assert.match(satu.tanya_pemilik, /Browser crashed.*sekali lagi/s);
  assert.match(dua.tanya_pemilik, /Browser crashed.*ruang disk/s);
  assert.doesNotMatch(dua.tanya_pemilik, LAGI);
  // isi yang diubah pemilik menghapus kegagalan lama
  await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 2, (sb) => { sb.adegan[0].shot[0].gerak_kamera = 'tetap'; }) });
  assert.equal((await setuju(k, 'naskah')).l.alat, 'buka_preview');
});

test('setiap permintaan persetujuan menyebut alat untuk mengubah', async () => {
  const k = await sambung(folderBaru()), l = {};
  l.konsep = (await berhasil(k, 'simpan_konsep', { judul: 'A', jumlahEpisode: 1, garisBesar: ['a'] })).l;
  await setuju(k, 'konsep');
  l.gaya = (await berhasil(k, 'simpan_konsep', { gaya: { subtitle_warna: 'biru' } })).l;
  await setuju(k, 'gaya');
  l.pemain = (await berhasil(k, 'atur_pemain', { pemain: [{ id: 'bimo' }, { id: 'raka' }, { id: 'nek-ipah' }, { id: 'narrator' }] })).l;
  await setuju(k, 'pemain');
  l.preview = (await sampaiPreview(k, 1, 1)).l;
  l.naskah = (await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 1, (sb) => { sb.judul = 'Lain'; }) })).l;
  for (const [jenis, alat] of Object.entries({ konsep: /simpan_konsep/, gaya: /simpan_konsep "gaya"/, pemain: /atur_pemain/, naskah: /simpan_naskah/, preview: /simpan_naskah.*buat_suara.*"ulang".*simpan_konsep "gaya"/ })) {
    assert.deepEqual([l[jenis].alat, l[jenis].contoh.jenis], ['catat_persetujuan', jenis]);
    assert.match(l[jenis].pesan.split('Bila pemilik ingin mengubah')[1] ?? '', alat, jenis);
  }
});

test('merekam ulang satu baris lewat konfirmasi biaya yang sama', async () => {
  const f = folderBaru(), k = await sambung(f), wav = join(f, 'episodes', 'EP001', 'suara', 'a01-s02.wav');
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  const lengkap = await berhasil(k, 'buat_suara');
  assert.ok(lengkap.baris.some((b) => b.id === 'a01-s02' && b.nama && b.teks) && /"ulang"/.test(lengkap.pesan));
  await ditolak(/Baris "x9" tidak ada.*a01-s02/, k, 'buat_suara', { ulang: ['x9'] });
  const rencana = await berhasil(k, 'buat_suara', { ulang: ['a01-s02'] });
  assert.equal(rencana.tugas, undefined);
  assert.deepEqual(rencana.baris.map((b) => b.id), ['a01-s02']);
  assert.deepEqual(rencana.l.contoh, { episode: 1, ulang: ['a01-s02'], konfirmasi_huruf: rencana.huruf });
  // pemilik tidak mau membayar: naskah yang sudah disetujui tidak perlu diubah
  assert.match(rencana.l.pesan, /tidak mau.*rekaman lama.*catat_persetujuan/i);
  assert.doesNotMatch(rencana.l.pesan, /simpan_naskah/);
  // gagal: rekaman dan preview lama tetap bisa dipakai
  const awal = statSync(wav).mtimeMs;
  writeFileSync(join(f, 'kuota'), '0');
  const gagal = await tunggu(k, (await berhasil(k, 'buat_suara', rencana.l.contoh)).tugas);
  assert.deepEqual([gagal.status, statSync(wav).mtimeMs, gagal.l.contoh], ['gagal', awal, { episode: 1, ulang: ['a01-s02'] }]);
  assert.match(gagal.l.pesan, /Rekaman lama tetap dipakai.*catat_persetujuan/s);
  rmSync(join(f, 'kuota'));
  const lagi = await berhasil(k, 'buat_suara', gagal.l.contoh);
  assert.equal(lagi.tugas, undefined);
  const jadi = await tunggu(k, (await berhasil(k, 'buat_suara', lagi.l.contoh)).tugas);
  assert.deepEqual([jadi.hasil.selesai, jadi.l.alat], [['a01-s02'], 'buka_preview']);
  assert.ok(statSync(wav).mtimeMs > awal);
  // kuota habis sesudah baris pertama: baris yang sudah terpasang tidak dibayar lagi
  writeFileSync(join(f, 'kuota'), '1');
  const dua = await berhasil(k, 'buat_suara', { ulang: ['a01-s02', 'a01-s04'] });
  const separuh = await tunggu(k, (await berhasil(k, 'buat_suara', dua.l.contoh)).tugas);
  assert.deepEqual([separuh.hasil.selesai, separuh.l.contoh], [['a01-s02'], { episode: 1, ulang: ['a01-s04'] }]);
  // konfirmasi lama untuk kedua baris sudah terpakai
  await ditolak(/sudah terpakai/, k, 'buat_suara', dua.l.contoh);
  // mati sesudah baris terakhir terpasang: tidak ada yang perlu diulang
  const mati = 'suara-ep1-zzz';
  writeFileSync(join(f, 'episodes', 'EP001', 'tugas', `${mati}.json`), JSON.stringify({ id: mati, jenis: 'suara', ep: 1, pid: 2 ** 30, status: 'jalan', persen: 90, mulai: new Date().toISOString() }));
  assert.equal((await berhasil(k, 'cek_tugas', { tugas: mati })).l.alat, 'buka_preview');
});

test('konfirmasi rekam ulang hanya berlaku sekali, untuk rencana yang sudah ditunjukkan', async (t) => {
  const f = folderBaru(), k = await sambung(f), ulang = ['a01-s02'], kuota = () => Number(readFileSync(join(f, 'kuota'), 'utf8'));
  // panggilan yang sama enam kali, tiap kali ditunggu sampai selesai
  const enamKali = async (s, isi) => {
    for (let i = 0; i < 6; i++) { const { tugas } = await panggil(s, 'buat_suara', isi); if (tugas) await tunggu(s, tugas); }
  };
  await siapNaskah(k);
  await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 2) });
  await setuju(k, 'naskah');
  writeFileSync(join(f, 'kuota'), '99');
  const semua = await berhasil(k, 'buat_suara');
  await enamKali(k, { konfirmasi_huruf: semua.huruf });
  assert.equal(kuota(), 99 - semua.baris.length);
  writeFileSync(join(f, 'kuota'), '9');
  const isi = { episode: 1, ulang, konfirmasi_huruf: planVoice(f, 1, { ulang }).huruf };
  const tidakBerlaku = async (s, lain) => {
    const h = await ditolak(/sudah terpakai atau tidak cocok.*tidak merekam apa pun/, s, 'buat_suara', { ...isi, ...lain });
    // tanpa konfirmasi_huruf: pemilik ditanya lagi sebelum ada yang direkam
    assert.deepEqual([h.tugas, h.l.alat, h.l.contoh], [undefined, 'buat_suara', { episode: 1, ulang }]);
  };
  const rencana = async (s) => assert.match((await berhasil(s, 'buat_suara', { ulang })).l.tanya_pemilik, /Boleh dibuat sekarang/);
  // tanpa rencana, sesudah rencana untuk baris lain, dan dengan jumlah lain; penolakan tidak membuat rencana
  await tidakBerlaku(k);
  await tidakBerlaku(k);
  await berhasil(k, 'buat_suara', { ulang: ['a01-s04'] });
  await tidakBerlaku(k);
  await rencana(k);
  await tidakBerlaku(k, { konfirmasi_huruf: isi.konfirmasi_huruf + 1 });
  assert.equal(kuota(), 9);
  // rencana, server dijalankan ulang, konfirmasi
  await k.close();
  const s = await sambung(f), lain = await sambung(f);
  await enamKali(s, isi);
  assert.equal(kuota(), 8);
  await tidakBerlaku(s);
  // selama masih merekam
  const jalan = { id: 'suara-ep1-zzz', jenis: 'suara', ep: 1, pid: process.pid, status: 'jalan', persen: 0, mulai: new Date().toISOString() }, fileJalan = join(f, 'episodes', 'EP001', 'tugas', `${jalan.id}.json`);
  writeFileSync(fileJalan, JSON.stringify(jalan));
  assert.equal((await ditolak(/masih berjalan/, s, 'buat_suara', isi)).l.alat, 'status_serial');
  rmSync(fileJalan);
  // dua server bersamaan
  await rencana(s);
  const beres = async () => { while (semuaTugas(f, 1).some((x) => x.status === 'jalan')) await jeda(50); };
  await Promise.all([s, lain].map((x) => x.callTool({ name: 'buat_suara', arguments: isi })));
  await beres();
  assert.equal(kuota(), 7);
  // keduanya lolos pemeriksaan server pada milidetik yang sama: pekerja kedua menolak
  await rencana(s);
  process.env.STUDIO_CERITA = f;
  const kini = Date.now(), waktu = t.mock.method(Date, 'now', () => kini);
  const id = [1, 2].map(() => mulaiTugas(f, PEKERJA_UJI, { jenis: 'suara', ep: 1, data: { ulang, huruf: isi.konfirmasi_huruf } }));
  waktu.mock.restore();
  assert.notEqual(id[0], id[1]);
  await beres();
  const hasil = id.map((x) => bacaTugas(f, x));
  assert.deepEqual(hasil.map((x) => x.status).sort(), ['gagal', 'selesai']);
  assert.match(hasil.find((x) => x.status === 'gagal').pesan, /sudah terpakai.*Belum ada yang direkam/);
  assert.equal(kuota(), 6);
});

test('mengikuti langkah_berikutnya saja sampai tamat: pemilik menolak, tugas gagal, server dijalankan ulang', async () => {
  const f = folderBaru(), sudah = new Set(), sekali = (x) => !sudah.has(x) && sudah.add(x);
  let k = await sambung(f), h = await berhasil(k, 'status_serial'), ganti = false;
  k.tanpaCermin = true;
  mkdirSync(f);
  writeFileSync(join(f, 'kuota'), '3');
  const jejak = [];
  while (!/menambah episode/.test(h.l.tanya_pemilik)) {
    assert.ok(jejak.length < 150, jejak.slice(-10).join(' '));
    let { alat, contoh: isi, pesan } = h.l;
    // dijalankan ulang di antara langkah, dan sekali di tengah preview
    if (alat === 'cek_tugas' ? /^preview/.test(isi.tugas) && sekali('preview terputus') : jejak.length % 6 === 5) { await k.close(); k = await sambung(f); k.tanpaCermin = true; }
    if (isi.jumlahEpisode) isi = { ...isi, jumlahEpisode: 2, garisBesar: isi.garisBesar.slice(0, 2) };
    if (alat === 'simpan_naskah') isi = { naskah: naskah(isi.naskah.episode, isi.naskah.akhir.jenis === 'tuntas' ? isi.naskah.episode : 9, (sb) => { if (ganti) sb.adegan[0].shot[0].dialog.teks = 'Sore itu dompet Bimo hilang lagi.'; }) };
    if (alat === 'catat_persetujuan' && isi.jenis === 'naskah' && sekali('tolak naskah')) {
      assert.match(pesan, /simpan_naskah/);
      ganti = true;
      [alat, isi] = ['simpan_naskah', { naskah: naskah(1, 9, (sb) => { sb.adegan[0].shot[0].dialog.teks = 'Sore itu dompet Bimo hilang lagi.'; }) }];
    } else if (alat === 'catat_persetujuan' && isi.jenis === 'preview' && sekali('tolak suara')) {
      assert.match(pesan, /buat_suara/);
      [alat, isi] = ['buat_suara', { ulang: ['a01-s02'] }];
    } else if (alat === 'status_serial' && sekali('kuota diisi')) {
      assert.match(h.l.tanya_pemilik, /habis/);
      rmSync(join(f, 'kuota'));
      [alat, isi] = ['buat_suara', {}];
    }
    jejak.push(alat);
    h = await berhasil(k, alat, isiPemilik(isi));
  }
  assert.deepEqual([...sudah], ['tolak naskah', 'kuota diisi', 'preview terputus', 'tolak suara']);
  assert.equal(jejak.filter((a) => a === 'tutup_episode').length, 2);
  assert.ok(jejak.includes('ingat_cerita'));
});

test('komputer baru bangun dari tidur: pekerja yang masih hidup tidak dianggap mati', async () => {
  const f = folderBaru(), k = await sambung(f), dulu = new Date(Date.now() - 600_000);
  await siapNaskah(k);
  await sampaiPreview(k, 1, 2);
  writeFileSync(join(f, 'lambat'), '');
  const { tugas } = await berhasil(k, 'buka_preview'), file = join(f, 'episodes', 'EP001', 'tugas', `${tugas}.json`);
  for (let i = 0; i < 5; i++) {
    utimesSync(file, dulu, dulu);
    assert.equal((await berhasil(k, 'cek_tugas', { tugas })).status, 'jalan');
  }
  rmSync(join(f, 'lambat'));
  assert.equal((await tunggu(k, tugas)).status, 'selesai');
  // nomor proses yang sudah dipakai program lain: denyutnya tidak pernah kembali
  const mati = 'preview-ep1-zzz', palsu = join(f, 'episodes', 'EP001', 'tugas', `${mati}.json`);
  writeFileSync(palsu, JSON.stringify({ id: mati, jenis: 'preview', ep: 1, pid: process.pid, status: 'jalan', persen: 40, mulai: new Date().toISOString() }));
  utimesSync(palsu, dulu, dulu);
  // di salinannya proses itu baru mulai diamati, jadi langkahnya diperiksa di sini saja
  k.tanpaCermin = true;
  assert.equal((await tunggu(k, mati)).status, 'gagal');
});

test('persetujuan yang sudah tersimpan tidak dilaporkan gagal bila catatannya tidak bisa ditulis', async () => {
  const f = folderBaru(), k = await sambung(f);
  await berhasil(k, 'simpan_konsep', { judul: 'A', jumlahEpisode: 1, garisBesar: ['a'] });
  mkdirSync(join(f, 'persetujuan.jsonl'));
  const h = await setuju(k, 'konsep');
  assert.match(h.peringatan[0], /persetujuan\.jsonl/);
  assert.equal(h.l.alat, 'simpan_konsep');
});

test('id contoh pertanyaan tidak bentrok, dan isi per tokoh dikirim sebagai daftar', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k, 3);
  await sampaiPreview(k, 1, 3);
  await setuju(k, 'preview');
  await tunggu(k, (await berhasil(k, 'render_episode')).tugas);
  const catatan = { ringkasan: 'x', kejadian: [{ adegan: 'a01', isi: 'y' }], gantungBaru: [{ id: 'g2', pertanyaan: 'Siapa?', rencanaEpisode: 2 }] };
  await ditolak(/"bimo" tercantum dua kali/, k, 'tutup_episode', { ...catatan, keadaanTokoh: [{ id: 'bimo', isi: 'takut' }, { id: 'bimo', isi: 'berani' }] });
  await berhasil(k, 'tutup_episode', { ...catatan, faktaTokoh: [{ id: 'bimo', isi: ['ceroboh'] }], keadaanTokoh: [{ id: 'bimo', isi: 'takut' }] });
  const h = await berhasil(k, 'ingat_cerita');
  assert.deepEqual([h.faktaTokoh, h.keadaanTokoh], [{ bimo: ['ceroboh'] }, { bimo: 'takut' }]);
  await sampaiPreview(k, 2, 3);
  await setuju(k, 'preview');
  // contoh "g2" sudah dipakai; panggil() membuktikan contoh yang baru diterima
  assert.deepEqual((await tunggu(k, (await berhasil(k, 'render_episode')).tugas)).l.contoh.gantungBaru.map((g) => g.id), ['g1']);
});

test('menyisipkan shot diam sesudah preview: persetujuan gugur, suara dipasang ulang tanpa biaya dan tanpa ditanyakan', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  const lama = await sampaiPreview(k, 1, 2);
  await setuju(k, 'preview');
  writeFileSync(join(f, 'kuota'), '0');
  // naskah dibaca kembali, diubah, lalu disimpan
  const { naskah: tersimpan } = await berhasil(k, 'ingat_cerita', { naskah: 1 });
  tersimpan.adegan[0].shot.unshift({ kamera: 'lebar', durasi: 2 });
  const simpan = await berhasil(k, 'simpan_naskah', { naskah: tersimpan });
  assert.deepEqual([simpan.l.alat, simpan.l.contoh.jenis], ['catat_persetujuan', 'naskah']);
  assert.match(simpan.l.tanya_pemilik, /tanpa kredit/);
  await ditolak(/belum disetujui/, k, 'buat_suara');
  const { l } = await setuju(k, 'naskah');
  assert.deepEqual([l.alat, l.tanya_pemilik], ['buat_suara', null]);
  assert.match(l.pesan, /Tidak memakai kredit/);
  const pasang = await berhasil(k, 'buat_suara', l.contoh);
  assert.equal(pasang.kredit, 0);
  assert.equal((await tunggu(k, pasang.tugas)).status, 'selesai');
  await ditolak(/preview/, k, 'render_episode');
  const baru = await tunggu(k, (await berhasil(k, 'buka_preview')).tugas);
  assert.ok(Math.abs(baru.hasil.detik - lama.hasil.detik - 2) < 0.1, `${lama.hasil.detik} -> ${baru.hasil.detik}`);

  // satu kalimat berubah dan shot diam dibuang lagi: hanya kalimat itu yang dibayar, dengan sebabnya
  rmSync(join(f, 'kuota'));
  tersimpan.adegan[0].shot.shift();
  tersimpan.adegan[0].shot[1].dialog.teks += ' Aduh.';
  assert.match((await berhasil(k, 'simpan_naskah', { naskah: tersimpan })).l.tanya_pemilik, /dengan kredit ElevenLabs/);
  await setuju(k, 'naskah');
  const rencana = await berhasil(k, 'buat_suara');
  assert.deepEqual([rencana.baris.length, rencana.baris[0].huruf, rencana.baris[0].id], [1, rencana.huruf, 'a01-s02']);
  assert.match(rencana.baris[0].sebab, /teksnya berubah/);
  assert.ok(rencana.tanpa_biaya.includes('a01-s01') && !rencana.tanpa_biaya.includes('a01-s02'));
  assert.match(rencana.l.tanya_pemilik, /1 baris, .*tanpa biaya/);
  assert.match(rencana.l.pesan, /ingat_cerita \{"naskah": 1\}/);
  assert.equal((await tunggu(k, (await berhasil(k, 'buat_suara', rencana.l.contoh)).tugas)).status, 'selesai');
});

test('naskah tersimpan bisa dibaca lengkap, juga dari episode yang sudah ditutup, dan menutup episode ditanyakan dulu', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k);
  await ditolak(/Naskah episode 1 belum ada/, k, 'ingat_cerita', { naskah: 1 });
  const h = await berhasil(k, 'simpan_naskah', { naskah: naskah(1, 2) });
  assert.match(h.l.pesan, /ingat_cerita \{"naskah": 1\}/);
  await setuju(k, 'naskah');
  const { naskah: isi } = await berhasil(k, 'ingat_cerita', { naskah: 1 });
  assert.deepEqual(isi, JSON.parse(readFileSync(join(f, 'episodes', 'EP001', 'storyboard.json'), 'utf8')));
  // dikirim kembali apa adanya: persetujuannya tidak gugur
  assert.equal((await berhasil(k, 'simpan_naskah', { naskah: isi })).l.alat, 'buat_suara');
  await sampaiPreview(k, 1, 2);
  await setuju(k, 'preview');
  const { l } = await tunggu(k, (await berhasil(k, 'render_episode')).tugas);
  assert.equal(l.alat, 'tutup_episode');
  assert.match(l.tanya_pemilik, /surat-di-tiang-gang\.mp4.*tidak bisa diubah lagi/);
  assert.match(l.pesan, /Tunggu jawaban pemilik.*ingat_cerita \{"naskah": 1\}/);
  // contoh yang disalin mentah-mentah tidak menutup episode, dan setiap penolakan tetap membawa pertanyaannya
  for (const isi of [l.contoh, {}, { ...isiPemilik(l.contoh), foo: 1 }, { ...isiPemilik(l.contoh), kejadian: [{ adegan: 'z9', isi: 'x' }] }]) {
    const h = await ditolak(/./, k, 'tutup_episode', isi);
    assert.equal(h.l.alat, 'tutup_episode');
    assert.match(h.l.tanya_pemilik, /tidak bisa diubah lagi/);
  }
  assert.match((await ditolak(/contoh/, k, 'tutup_episode', { ...isiPemilik(l.contoh), kejadian: l.contoh.kejadian })).kesalahan[0].lokasi, /kejadian\[0\]\.isi/);
  // rekam ulang yang ditolak pemilik, konfirmasi yang salah, dan rekam ulang yang gagal
  const dulu = /tanyakan dulu ke pemilik.*tidak bisa diubah lagi.*tutup_episode/s, ulang = ['a01-s02'];
  const rencana = await berhasil(k, 'buat_suara', { ulang });
  assert.match(rencana.l.pesan, dulu);
  assert.match((await ditolak(/tidak cocok/, k, 'buat_suara', { ulang, konfirmasi_huruf: 1 })).l.pesan, dulu);
  writeFileSync(join(f, 'kuota'), '0');
  for (let i = 0; i < 2; i++) {
    const { l: { contoh } } = await berhasil(k, 'buat_suara', { ulang });
    assert.match((await tunggu(k, (await berhasil(k, 'buat_suara', contoh)).tugas)).l.pesan, dulu);
  }
  await berhasil(k, 'tutup_episode', isiPemilik(l.contoh));
  // membaca naskah lama tidak dihitung membaca seluruh ingatan
  const tutup = await berhasil(k, 'ingat_cerita', { naskah: 1 });
  assert.deepEqual([tutup.naskah, tutup.l.alat, tutup.l.contoh], [isi, 'ingat_cerita', {}]);
});

test('nama lama di dialog diminta diperbaiki sebelum naskah ditunjukkan ke pemilik', async () => {
  const f = folderBaru(), k = await sambung(f);
  await siapNaskah(k, 1);
  const lama = naskah(1, 1, (sb) => { const { dialog } = sb.adegan[0].shot.find((x) => x.dialog); dialog.teks = `Raka! Rakanya mana? ${dialog.teks}`; dialog.tekanan = ['Raka!']; });
  const h = await berhasil(k, 'simpan_naskah', { naskah: lama });
  assert.match(h.peringatan[0], /"Raka".*"Udin"/);
  assert.equal(h.l.alat, 'simpan_naskah');
  assert.match(h.l.pesan, /sebelum naskah ditunjukkan/);
  const { dialog } = h.l.contoh.naskah.adegan[0].shot.find((x) => x.dialog);
  assert.match(dialog.teks, /^Udin! Udinnya mana\?/);
  assert.deepEqual(dialog.tekanan, ['Udin!']);
  const baru = await berhasil(k, 'simpan_naskah', h.l.contoh);
  assert.ok(!JSON.stringify(baru.peringatan).includes('Udin'));
  assert.equal(baru.l.alat, 'catat_persetujuan');
});

test('tokoh khusus yang kembar diingatkan, dan yang dihapus padahal masih dipakai diarahkan ke atur_pemain', async () => {
  const f = folderBaru(), k = await sambung(f), pemain = [{ id: 'bimo' }, { id: 'nek-ipah' }, { id: 'narrator' }];
  const JONI = { id: 'anak-3', dasar: 'anak-laki', nama: 'Joni', ubah: { rambut: 'ikal' } }, JONO = { ...JONI, id: 'anak-4', nama: 'Jono' };
  await siapNaskah(k, 1);
  assert.match((await berhasil(k, 'atur_pemain', { pemain, pemain_khusus: [JONI, JONO] })).peringatan[0], /Joni dan Jono/);
  assert.equal((await berhasil(k, 'atur_pemain', { pemain, pemain_khusus: [JONI, { ...JONO, ubah: { rambut: 'ikal', aksesori: ['kacamata'] } }] })).peringatan, undefined);
  await setuju(k, 'pemain');
  const sb = JSON.parse(JSON.stringify(naskah(1, 1)).replaceAll('"raka"', '"anak-3"').replaceAll(':raka"', ':anak-3"'));
  await berhasil(k, 'simpan_naskah', { naskah: sb });
  await setuju(k, 'naskah');
  await buatSuara(k);
  await berhasil(k, 'atur_pemain', { pemain, pemain_khusus: [] });
  await setuju(k, 'pemain');
  await setuju(k, 'naskah');
  const h = await ditolak(/"anak-3".*atur_pemain/, k, 'buka_preview');
  assert.equal(h.l.alat, 'atur_pemain');
});

test('pemain_khusus berjalan dari atur_pemain sampai preview, dan pustaka memuat peran serta gaya bicara', async () => {
  const f = folderBaru(), k = await sambung(f);
  const JONI = { id: 'anak-3', dasar: 'anak-laki', nama: 'Joni', ubah: { baju: 'hoodie', rambut: 'ikal', warna: [{ id: 'baju', isi: '#e0594f' }], tinggi: 0.7 } };
  const pemain = [{ id: 'bimo' }, { id: 'nek-ipah' }, { id: 'narrator' }], isi = (h) => JSON.parse(readFileSync(h.file, 'utf8')).timeline;
  await siapNaskah(k, 1);
  await ditolak(/baju.*Pilihan|baju.*kemeja/, k, 'atur_pemain', { pemain, pemain_khusus: [{ ...JONI, ubah: { baju: 'jas' } }] });
  assert.deepEqual((await berhasil(k, 'atur_pemain', { pemain, pemain_khusus: [JONI] })).pemain.at(-1), { id: 'anak-3', nama: 'Joni' });
  await setuju(k, 'pemain');

  const { karakter } = await berhasil(k, 'daftar_pustaka', { jenis: 'karakter' });
  assert.equal(karakter.length, loadCatalog().karakter.size + 1);
  for (const x of karakter) assert.ok(x.peran && x.gaya_bicara && x.contoh_dialog.length === 2, x.id);
  const joni = karakter.find((x) => x.id === 'anak-3');
  assert.deepEqual([joni.nama, joni.dasar], ['Joni', 'anak-laki']);
  assert.deepEqual((await berhasil(k, 'daftar_pustaka', { cari: 'Betawi' })).karakter.map((x) => x.id), ['tukang-ojek']);

  assert.equal(isi(await berhasil(k, 'contoh_gambar', { jenis: 'karakter', id: 'anak-3' })).looks['anak-3'].baju, 'hoodie');
  const sb = JSON.parse(JSON.stringify(naskah(1, 1)).replaceAll('"raka"', '"anak-3"').replaceAll(':raka"', ':anak-3"'));
  const simpan = await berhasil(k, 'simpan_naskah', { naskah: sb });
  assert.ok(simpan.perkiraan_detik > 50, JSON.stringify(simpan.peringatan));
  await setuju(k, 'naskah');
  assert.ok((await berhasil(k, 'buat_suara')).baris.some((b) => b.nama === 'Joni'));
  assert.equal((await buatSuara(k)).status, 'selesai');
  assert.equal((await tunggu(k, (await berhasil(k, 'buka_preview')).tugas)).status, 'selesai');
});
