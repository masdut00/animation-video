import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as jeda } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ALAT } from '../mcp/server.mjs';

const SERVER = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
const UJI = fileURLToPath(new URL('fixtures/server-uji.mjs', import.meta.url));
const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const NAMA = ['status_serial', 'simpan_konsep', 'daftar_pustaka', 'contoh_gambar', 'atur_pemain', 'simpan_naskah', 'catat_persetujuan', 'buat_suara',
  'buka_preview', 'render_episode', 'cek_tugas', 'tutup_episode', 'ajukan_aset', 'ingat_cerita', 'panduan'];

const akar = mkdtempSync(join(tmpdir(), 'Kisah Éka 東 '));
const klien = new Set();
after(async () => {
  for (const k of klien) await k.close();
  rmSync(akar, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
let n = 0;
const folderBaru = () => join(akar, `cerita ${++n}`);
const lingkungan = (cerita) => ({ ...process.env, STUDIO_CERITA: cerita });

async function sambung(cerita, server = UJI) {
  const k = new Client({ name: 'uji', version: '1' });
  await k.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: lingkungan(cerita), cwd: tmpdir(), stderr: 'ignore' }));
  klien.add(k);
  return k;
}
// Setiap jawaban di file test ini diperiksa: langkah_berikutnya ada, alatnya ada, dan contohnya lolos skema alat itu.
async function panggil(k, name, args = {}) {
  const r = await k.callTool({ name, arguments: args });
  const isi = JSON.parse(r.content[0].text), l = isi.langkah_berikutnya;
  assert.ok(l, `${name}: tanpa langkah_berikutnya`);
  assert.ok(NAMA.includes(l.alat) && l.pesan && 'tanya_pemilik' in l, JSON.stringify(l));
  const cek = ALAT[l.alat].skema.safeParse(l.contoh);
  assert.ok(cek.success, `contoh ${l.alat}: ${cek.error}`);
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

const naskah = (ep, total, ubah = () => {}) => {
  const sb = structuredClone(contoh);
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
  assert.doesNotMatch(JSON.stringify(tools), /"(\$schema|\$ref|propertyNames|exclusiveMinimum|const)"/);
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
  assert.equal(salah.l.alat, 'buat_suara');
  await ditolak(/"lokasi":"episode","pesan":"Harus berupa: angka/, k, 'buat_suara', { episode: 'satu' });
  await ditolak(/"lokasi":"kata_pemilik","pesan":"Wajib diisi: teks/, k, 'catat_persetujuan', { jenis: 'konsep' });
  await ditolak(/naskah\.adegan/, k, 'simpan_naskah', { naskah: { episode: 1, judul: 'x', akhir: { jenis: 'tuntas' } } });
  // serial rusak: tetap dijawab dan file tidak ditimpa
  mkdirSync(f, { recursive: true });
  writeFileSync(join(f, 'serial.json'), '{rusak');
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
  await berhasil(k2, 'simpan_naskah', { naskah: naskah(2, 2) });
  await ditolak(/sudah ditutup|bukan 1/, k2, 'simpan_naskah', { naskah: naskah(1, 2) });
});

test('contoh naskah di langkah_berikutnya lolos pemeriksaan', async () => {
  const k = await sambung(folderBaru());
  await siapNaskah(k);
  const { l } = await berhasil(k, 'status_serial');
  assert.equal(l.alat, 'simpan_naskah');
  const h = await berhasil(k, 'simpan_naskah', l.contoh);
  assert.match(JSON.stringify(h.peringatan), /50 detik/);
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

  const studio = await berhasil(k, 'buka_preview', { studio: true });
  assert.deepEqual([studio.url, studio.tugas], ['http://localhost:1/1', undefined]);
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
  const tutup = await berhasil(k, 'tutup_episode', fin.l.contoh);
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
    assert.match(h.pesan, /terputus.*buka_preview/i);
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
  assert.match(gagal.pesan, /^Pekerjaan gagal: Browser crashed\. Panggil buka_preview sekali lagi; bila gagal lagi/);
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
