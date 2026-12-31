import { test, mock, after } from 'node:test';
import assert from 'node:assert/strict';
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  openSeries, saveConcept, setCast, saveScript, approve, requireApproved, closeEpisode,
  nextStep, ingatan, cariIngatan, namaTokoh, folderEpisode, fileFinal,
} from '../mcp/lib/series.mjs';
import { idBaris } from '../mcp/lib/timeline.mjs';
import { loadCatalog } from '../library/catalog.mjs';

const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const akar = mkdtempSync(join(tmpdir(), 'serial-'));
after(() => rmSync(akar, { recursive: true, force: true }));
let n = 0;
const baru = () => join(akar, `cerita-${++n}`);

const naskah = (ep, total, ubah = () => {}) => {
  const sb = structuredClone(contoh);
  sb.episode = ep;
  sb.akhir = { jenis: ep === total ? 'tuntas' : 'terpotong' };
  ubah(sb);
  return sb;
};
const garis = (n) => Array.from({ length: n }, (_, i) => `isi episode ${i + 1}`);
const konsep = (jumlahEpisode = 3, lain = {}) => ({ judul: 'Kunci Nomor 4', genre: 'misteri', jumlahEpisode, garisBesar: garis(jumlahEpisode), ...lain });
const siap = (jumlah = 3) => {
  const f = baru();
  saveConcept(f, konsep(jumlah, { gaya: 'A' }));
  setCast(f, [{ id: 'bimo' }, { id: 'raka', nama: 'Udin' }]);
  for (const j of ['konsep', 'gaya', 'pemain']) approve(f, j);
  return f;
};
const suara = (f, ep, sb) => {
  const dir = join(folderEpisode(f, ep), 'suara');
  mkdirSync(dir, { recursive: true });
  for (const a of sb.adegan) a.shot.forEach((s, i) => { if (s.dialog) writeFileSync(join(dir, `${idBaris(a.id, i)}.wav`), 'wav'); });
};
const preview = (f, ep, isi = 'preview') => writeFileSync(join(folderEpisode(f, ep), 'preview.mp4'), isi);
const sampaiRender = (f, ep, total) => {
  const sb = naskah(ep, total);
  saveScript(f, ep, sb);
  approve(f, 'naskah', ep);
  suara(f, ep, sb);
  preview(f, ep);
  approve(f, 'preview', ep);
  writeFileSync(fileFinal(f, ep), 'final');
};
const catatan = (lain = {}) => ({
  ringkasan: 'Bimo kehilangan dompet berisi kunci.',
  kejadian: [{ adegan: 'a01', isi: 'Kunci Nek Ipah hilang', tokoh: ['raka'], barang: ['dompet'] }],
  faktaTokoh: { bimo: ['takut gelap'] },
  keadaanTokoh: { bimo: 'panik' },
  ...lain,
});
const gantung = (id, rencanaEpisode) => ({ id, pertanyaan: `Siapa ${id}?`, rencanaEpisode });
const tutupSatu = (f) => { sampaiRender(f, 1, 3); closeEpisode(f, 1, catatan({ gantungBaru: [gantung('g1', 2)] })); };
const tua = (path, detik) => { const w = new Date(Date.now() - detik * 1000); utimesSync(path, w, w); };

test('mengubah naskah menggugurkan persetujuan naskah dan preview', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  requireApproved(f, 'naskah', 1);
  requireApproved(f, 'preview', 1);
  const file = join(folderEpisode(f, 1), 'storyboard.json');
  tua(file, 100);
  const sebelum = statSync(file).mtimeMs;
  saveScript(f, 1, naskah(1, 3));
  assert.equal(statSync(file).mtimeMs, sebelum, 'isi sama tidak ditulis ulang');
  saveScript(f, 1, naskah(1, 3, (sb) => { sb.judul = 'Lain'; }));
  assert.throws(() => requireApproved(f, 'naskah', 1), /belum disetujui|berubah/);
  assert.throws(() => requireApproved(f, 'preview', 1));
  // naskah disetujui lagi, preview lama tetap tidak sah
  approve(f, 'naskah', 1);
  assert.throws(() => requireApproved(f, 'preview', 1));
});

test('preview yang lebih lama dari naskah atau suara tidak bisa disetujui', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  tua(join(folderEpisode(f, 1), 'preview.mp4'), 100);
  assert.throws(() => approve(f, 'preview', 1), /preview/i);
  assert.equal(nextStep(f).langkah, 'preview');
});

test('video final lama tidak diterima', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  tua(fileFinal(f, 1), 100);
  assert.equal(nextStep(f).langkah, 'render');
  assert.throws(() => closeEpisode(f, 1, catatan({ gantungBaru: [gantung('g1', 2)] })), /render/i);
});

test('dua folder dengan judul sama punya id berbeda', () => {
  const [a, b] = [baru(), baru()];
  saveConcept(a, konsep());
  saveConcept(b, konsep());
  assert.notEqual(openSeries(a).id, openSeries(b).id);
  assert.match(openSeries(a).id, /^kunci-nomor-4-[0-9a-f]{6}$/);
  const id = openSeries(a).id;
  saveConcept(a, { judul: 'Ganti Judul' });
  assert.equal(openSeries(a).id, id);
});

test('folder "Video Saya/Kisah Éka" bisa dibuka dan disimpan', () => {
  const f = join(akar, 'Video Saya', 'Kisah Éka');
  assert.equal(openSeries(f), null);
  saveConcept(f, { judul: 'Kisah Éka', jumlahEpisode: 1 });
  assert.match(openSeries(f).id, /^kisah-eka-[0-9a-f]{6}$/);
});

test('saveConcept menolak field yang bukan konsep dan tidak menghapus yang lama', () => {
  const f = siap();
  for (const lain of [{ persetujuan: {} }, { episode: [] }, { id: 'x' }, { gantung: [] }]) assert.throws(() => saveConcept(f, lain), /tidak dikenal/);
  saveConcept(f, { gaya: 'B' });
  assert.equal(openSeries(f).genre, 'misteri');
  requireApproved(f, 'konsep');
  assert.throws(() => requireApproved(f, 'gaya'));
});

test('nama boleh diganti tanpa menggugurkan persetujuan', () => {
  const f = siap();
  saveScript(f, 1, naskah(1, 3));
  approve(f, 'naskah', 1);
  setCast(f, [{ id: 'bimo', nama: 'Joko' }, { id: 'raka' }]);
  requireApproved(f, 'naskah', 1);
  requireApproved(f, 'pemain');
  // tokoh tambahan adalah pemain baru, bukan sekadar ganti nama
  setCast(f, [{ id: 'bimo', nama: 'Joko' }, { id: 'raka' }], [{ id: 'adik', dasar: 'bimo', nama: 'Sari', ubah: { rambut: 'kuncir' } }]);
  assert.throws(() => requireApproved(f, 'pemain'));
  requireApproved(f, 'naskah', 1);
  const katalog = loadCatalog(), s = openSeries(f);
  assert.equal(namaTokoh(s, 'bimo', katalog), 'Joko');
  assert.equal(namaTokoh(s, 'raka', katalog), 'Raka');
  assert.equal(namaTokoh(s, 'adik', katalog), 'Sari');
  setCast(f, [{ id: 'bimo' }]);
  assert.equal(openSeries(f).pemain_khusus.length, 1);
});

test('saveScript menolak naskah salah, nomor beda, di luar urutan, dan episode tertutup', () => {
  const f = siap();
  assert.throws(() => saveScript(f, 1, naskah(1, 3, (sb) => { sb.adegan[0].pemain[0].posisi = 'atap'; })),
    (e) => e.kesalahan[0].lokasi === 'adegan[0].pemain[0].posisi' && /atap/.test(e.message));
  assert.throws(() => saveScript(f, 1, naskah(2, 3)), /episode/);
  assert.throws(() => saveScript(f, 3, naskah(3, 3)), /urut|ditutup/);
  assert.throws(() => saveScript(f, 4, naskah(4, 3)), /1 sampai 3/);
  tutupSatu(f);
  assert.throws(() => saveScript(f, 1, naskah(1, 3)), /sudah ditutup/);
});

test('saveScript memeriksa kilas_balik ke adegan episode yang sudah ditutup', () => {
  const f = siap();
  tutupSatu(f);
  const kilas = (adegan) => naskah(2, 3, (sb) => { sb.adegan[1].kilas_balik = { episode: 1, adegan }; });
  assert.throws(() => saveScript(f, 2, kilas('tidak-ada')), /kilas_balik\.adegan/);
  saveScript(f, 2, kilas(contoh.adegan[0].id));
});

test('episode bukan terakhir tanpa gantungBaru ditolak', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  assert.throws(() => closeEpisode(f, 1, catatan()), /gantung/i);
  assert.throws(() => closeEpisode(f, 1, catatan({ gantungBaru: [gantung('g1', 1)] })), /rencanaEpisode/);
  assert.equal(openSeries(f).episode.length, 0);
});

test('closeEpisode tanpa kejadian ditolak', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  const g = { gantungBaru: [gantung('g1', 2)] };
  assert.throws(() => closeEpisode(f, 1, catatan({ ...g, kejadian: [] })), /kejadian/);
  assert.throws(() => closeEpisode(f, 1, catatan({ ...g, kejadian: [{ adegan: 'z99', isi: 'x' }] })), /z99/);
});

test('episode > 1 wajib menjawab atau memajukan satu gantung lama', () => {
  const f = siap();
  tutupSatu(f);
  sampaiRender(f, 2, 3);
  const g = { gantungBaru: [gantung('g2', 3)] };
  assert.throws(() => closeEpisode(f, 2, catatan(g)), /menjawab|memajukan/);
  assert.throws(() => closeEpisode(f, 2, catatan({ ...g, dijawab: ['tidak-ada'] })), /tidak-ada/);
  assert.throws(() => closeEpisode(f, 2, catatan({ gantungBaru: [gantung('g1', 3)], dijawab: ['g1'] })), /g1/);
  closeEpisode(f, 2, catatan({ ...g, memajukan: [{ id: 'g1', kemajuan: 'Ada jejak di warung' }] }));
  assert.deepEqual(ingatan(f).gantungTerbuka.map((x) => [x.id, x.kemajuan]), [['g1', ['Ada jejak di warung']], ['g2', []]]);
});

test('episode terakhir ditolak jika masih ada gantung terbuka', () => {
  const f = siap(2);
  sampaiRender(f, 1, 2);
  closeEpisode(f, 1, catatan({ gantungBaru: [gantung('g1', 2)] }));
  sampaiRender(f, 2, 2);
  assert.throws(() => closeEpisode(f, 2, catatan({ memajukan: [{ id: 'g1', kemajuan: 'x' }] })), /g1/);
  assert.throws(() => closeEpisode(f, 2, catatan({ dijawab: ['g1'], gantungBaru: [gantung('g2', 2)] })), /terakhir/);
  closeEpisode(f, 2, catatan({ dijawab: ['g1'] }));
  const [g] = openSeries(f).gantung;
  assert.deepEqual([g.status, g.dijawabDi], ['dijawab', 2]);
  assert.equal(nextStep(f).langkah, 'selesai');
});

test('serial 1 episode tidak meminta gantung, lalu jumlah episode bisa ditambah', () => {
  const f = siap(1);
  sampaiRender(f, 1, 1);
  closeEpisode(f, 1, catatan());
  assert.equal(nextStep(f).langkah, 'selesai');
  assert.throws(() => saveConcept(f, { jumlahEpisode: 0 }));
  saveConcept(f, { jumlahEpisode: 3 });
  assert.match(nextStep(f).pesan, /garis besar/);
  assert.throws(() => approve(f, 'konsep'), /konsep/);
  saveConcept(f, { garisBesar: garis(3) });
  assert.equal(nextStep(f).langkah, 'konsep');
  approve(f, 'konsep');
  sampaiRender(f, 2, 3);
  closeEpisode(f, 2, catatan({ gantungBaru: [gantung('g1', 3)] }));
  assert.throws(() => saveConcept(f, { jumlahEpisode: 1 }), /sudah ditutup/);
});

test('jumlah episode berubah membuat ending naskah diperiksa lagi', () => {
  const f = siap(1);
  sampaiRender(f, 1, 1);
  saveConcept(f, { jumlahEpisode: 3, garisBesar: garis(3) });
  approve(f, 'konsep');
  assert.throws(() => requireApproved(f, 'naskah', 1), /akhir/);
  const h = nextStep(f);
  assert.equal(h.langkah, 'naskah');
  assert.match(h.pesan, /akhir/);
  assert.throws(() => closeEpisode(f, 1, catatan()), /akhir/);
});

test('nextStep berurutan: konsep, gaya, pemain, naskah, suara, preview, render, tutup', () => {
  const f = baru();
  const cek = (langkah, pola) => {
    const h = nextStep(f);
    assert.equal(h.langkah, langkah);
    if (pola) assert.match(h.pesan, pola);
  };
  cek('konsep', /simpan_konsep/);
  saveConcept(f, konsep(1, { garisBesar: [] }));
  cek('konsep', /garisBesar/);
  saveConcept(f, { garisBesar: garis(1) });
  cek('konsep', /setuju/);
  approve(f, 'konsep');
  cek('gaya', /simpan_konsep/);
  saveConcept(f, { gaya: 'A' });
  cek('gaya', /setuju/);
  approve(f, 'gaya');
  cek('pemain', /atur_pemain/);
  setCast(f, [{ id: 'bimo' }]);
  cek('pemain', /setuju/);
  approve(f, 'pemain');
  cek('naskah', /simpan_naskah/);
  const sb = naskah(1, 1);
  saveScript(f, 1, sb);
  cek('naskah', /setuju/);
  approve(f, 'naskah', 1);
  cek('suara', /buat_suara/);
  suara(f, 1, sb);
  cek('preview', /buka_preview/);
  preview(f, 1);
  cek('preview', /setuju/);
  approve(f, 'preview', 1);
  cek('render', /render_episode/);
  writeFileSync(fileFinal(f, 1), 'final');
  cek('tutup', /tutup_episode/);
  assert.equal(nextStep(f).ep, 1);
});

test('jumlah diturunkan saat masih ada gantung terbuka tidak dianggap tuntas', () => {
  const f = siap();
  tutupSatu(f);
  saveConcept(f, { jumlahEpisode: 1 });
  const h = nextStep(f);
  assert.equal(h.langkah, 'selesai');
  assert.match(h.pesan, /g1.*menambah episode/);
});

test('atur pemain menolak field yang tidak dikenal', () => {
  const f = siap();
  assert.throws(() => setCast(f, [{ id: 'bimo', baju: 'merah' }]), /baju/);
  setCast(f, [{ id: 'bimo', suara: { penyedia: 'elevenlabs', profil: 'raka' } }]);
  assert.equal(openSeries(f).pemain[0].suara.profil, 'raka');
});

test('file final tidak bertabrakan dengan preview', () => {
  const f = siap(1);
  saveScript(f, 1, naskah(1, 1, (sb) => { sb.judul = 'Preview'; }));
  assert.equal(fileFinal(f, 1), join(folderEpisode(f, 1), 'ep001.mp4'));
});

test('ingatan memuat kejadian, fakta tokoh, tempat, dan barang dari semua episode yang ditutup', () => {
  const f = siap();
  assert.deepEqual(ingatan(baru()).episode, []);
  tutupSatu(f);
  sampaiRender(f, 2, 3);
  closeEpisode(f, 2, catatan({
    ringkasan: 'Dua',
    kejadian: [{ adegan: 'a01', isi: 'Raka menemukan peta', tempat: 'warung' }],
    faktaTokoh: { bimo: ['takut gelap', 'suka bakso'] },
    dijawab: ['g1'], gantungBaru: [gantung('g2', 3)],
  }));
  const m = ingatan(f);
  assert.deepEqual(m.episode.map((e) => e.ep), [1, 2]);
  assert.equal(m.episode[0].judul, contoh.judul);
  assert.deepEqual(m.episode[0].kejadian[0], { adegan: 'a01', isi: 'Kunci Nek Ipah hilang', tokoh: ['raka'], tempat: 'gang-siang', barang: ['dompet'] });
  assert.equal(m.episode[1].kejadian[0].tempat, 'warung');
  assert.deepEqual(m.faktaTokoh, { bimo: ['takut gelap', 'suka bakso'] });
  assert.deepEqual(m.gantungTerbuka.map((g) => g.id), ['g2']);
});

test('cariIngatan("kunci") menemukan episode dan adegannya', () => {
  const f = siap();
  tutupSatu(f);
  const hasil = cariIngatan(f, 'KUNCI');
  assert.ok(hasil.some((h) => h.ep === 1 && h.adegan === 'a01' && h.tempat === 'gang-siang'));
  assert.ok(hasil.some((h) => h.adegan === null), 'ringkasan ikut dicari');
  assert.equal(cariIngatan(f, 'udin')[0].adegan, 'a01');
  assert.deepEqual(cariIngatan(f, 'gelap')[0].tokoh, ['bimo']);
  assert.deepEqual(cariIngatan(f, '  '), []);
  assert.deepEqual(cariIngatan(f, 'zebra'), []);
});

test('penulisan terputus tidak merusak serial.json', () => {
  const f = siap();
  const file = join(f, 'serial.json'), asli = readFileSync(file, 'utf8');
  const rename = fs.renameSync;
  const pasang = (fn) => { mock.method(fs, 'renameSync', fn); syncBuiltinESMExports(); };
  const lepas = () => { mock.restoreAll(); syncBuiltinESMExports(); };
  try {
    pasang(() => { throw Object.assign(new Error('putus'), { code: 'EIO' }); });
    assert.throws(() => saveConcept(f, { genre: 'horor' }), /serial\.json/);
    assert.equal(readFileSync(file, 'utf8'), asli);
    assert.deepEqual(readdirSync(f).filter((x) => x.endsWith('.tmp')), []);
    lepas();
    let gagal = 2;
    pasang((a, b) => { if (gagal-- > 0) throw Object.assign(new Error('sibuk'), { code: 'EPERM' }); rename(a, b); });
    saveConcept(f, { genre: 'horor' });
    assert.equal(openSeries(f).genre, 'horor');
  } finally { lepas(); }
});

test('serial.json rusak dilaporkan dan tidak ditimpa', () => {
  const f = baru();
  mkdirSync(f, { recursive: true });
  for (const rusak of ['{ "versi": 1,', '{}', 'null']) {
    writeFileSync(join(f, 'serial.json'), rusak);
    for (const panggil of [() => openSeries(f), () => saveConcept(f, konsep()), () => nextStep(f)]) assert.throws(panggil, /serial\.json.*rusak/s);
    assert.equal(readFileSync(join(f, 'serial.json'), 'utf8'), rusak);
  }
  assert.ok(existsSync(join(f, 'serial.json')));
});

const mundurkan = (f, ep, sb) => {
  const dir = folderEpisode(f, ep);
  tua(join(dir, 'storyboard.json'), 300);
  for (const a of sb.adegan) a.shot.forEach((s, i) => { if (s.dialog) tua(join(dir, 'suara', `${idBaris(a.id, i)}.wav`), 200); });
  tua(join(dir, 'preview.mp4'), 100);
};
const pemainAwal = (lain = {}) => [{ id: 'bimo', ...lain }, { id: 'raka', nama: 'Udin' }];

test('mengganti suara tokoh yang sudah terdengar butuh persetujuan pemain lagi', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  mundurkan(f, 1, naskah(1, 3));
  setCast(f, pemainAwal({ nama: 'Joko' }));
  requireApproved(f, 'preview', 1);

  setCast(f, pemainAwal({ suara: 'suara-baru' }));
  for (const panggil of [() => requireApproved(f, 'preview', 1), () => approve(f, 'preview', 1), () => requireApproved(f, 'naskah', 1), () => saveScript(f, 1, naskah(1, 3))]) {
    assert.throws(panggil, /Bimo/);
  }
  const h = nextStep(f);
  assert.equal(h.langkah, 'pemain');
  assert.match(h.pesan, /Bimo.*catat_persetujuan jenis "pemain"/s);

  approve(f, 'pemain');
  // rekaman lama masih suara lama, jadi kembali ke suara dan preview, bukan render
  assert.equal(nextStep(f).langkah, 'preview');
  assert.match(nextStep(f).pesan, /buat_suara/);
  assert.throws(() => requireApproved(f, 'preview', 1));
  preview(f, 1, 'preview suara baru');
  approve(f, 'preview', 1);
  assert.equal(nextStep(f).langkah, 'render');
});

test('tokoh yang tidak tercantum di pemain juga terkunci setelah terdengar', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  setCast(f, [...pemainAwal(), { id: 'narrator', suara: 'lain' }]);
  assert.equal(nextStep(f).langkah, 'pemain');
  assert.match(nextStep(f).pesan, /Narator/);
  setCast(f, pemainAwal());
  requireApproved(f, 'preview', 1);
  // mengosongkan daftar pemain sesudah suara diganti tetap bisa disetujui, tidak buntu
  setCast(f, [{ id: 'narrator', suara: 'lain' }]);
  approve(f, 'pemain');
  setCast(f, []);
  approve(f, 'pemain');
  assert.notEqual(nextStep(f).langkah, 'pemain');
});

test('tokoh yang belum pernah terdengar bebas ganti suara', () => {
  const f = siap();
  saveScript(f, 1, naskah(1, 3));
  setCast(f, pemainAwal({ suara: 'suara-baru' }));
  approve(f, 'naskah', 1);
  assert.equal(nextStep(f).langkah, 'suara');
  suara(f, 1, naskah(1, 3));
  assert.equal(nextStep(f).langkah, 'preview');
  preview(f, 1);
  approve(f, 'preview', 1);
  requireApproved(f, 'preview', 1);
});

test('isi WAV yang berubah menggugurkan persetujuan preview walau waktunya lebih lama', () => {
  const f = siap();
  sampaiRender(f, 1, 3);
  const wav = join(folderEpisode(f, 1), 'suara', `${idBaris('a01', 0)}.wav`);
  writeFileSync(wav, 'wav lain');
  tua(wav, 1000);
  assert.throws(() => requireApproved(f, 'preview', 1), /belum disetujui|berubah/);
});

test('id pemain dan dasar harus ada di katalog, suara salah diberi contoh bentuk', () => {
  const f = siap();
  assert.throws(() => setCast(f, [{ id: 'bimoo' }]), /bimoo.*bimo, /s);
  assert.throws(() => setCast(f, [], [{ id: 'adik', dasar: 'bimoo', nama: 'Sari' }]), /bimoo.*bimo, /s);
  assert.throws(() => setCast(f, [{ id: 'bimo', suara: { profil: 'raka' } }]), /voice_id.*penyedia.*profil/s);
});

test('storyboard.json yang bentuknya salah dilaporkan sebagai file rusak', () => {
  const f = siap();
  saveScript(f, 1, naskah(1, 3));
  const file = join(folderEpisode(f, 1), 'storyboard.json');
  for (const isi of ['{}', '[]', '{"judul":"a","akhir":{},"adegan":[{}]}']) {
    writeFileSync(file, isi);
    assert.throws(() => nextStep(f), /storyboard\.json.*rusak/s);
    assert.equal(readFileSync(file, 'utf8'), isi);
  }
});

test('approve konsep dengan garis besar kurang menjelaskan sebabnya', () => {
  const f = baru();
  saveConcept(f, konsep(3, { garisBesar: ['satu'] }));
  assert.throws(() => approve(f, 'konsep'), /garisBesar.*satu isi per episode/);
});

test('episode tertutup tidak dibuka lagi saat suara diganti', () => {
  const f = siap();
  tutupSatu(f);
  setCast(f, pemainAwal({ suara: 'suara-baru' }));
  requireApproved(f, 'preview', 1);
  assert.deepEqual([nextStep(f).langkah, nextStep(f).ep], ['pemain', 2]);
  approve(f, 'pemain');
  assert.equal(nextStep(f).langkah, 'naskah');
});
