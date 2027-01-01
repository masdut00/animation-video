import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from '../library/catalog.mjs';
import { keRangka, poseAt, rangka, sisiKepala } from '../engines/animation/src/rig/pose.js';
import { bentukKarakter } from '../mcp/lib/assets.mjs';
import { approve, cariIngatan, closeEpisode, fileFinal, folderEpisode, ingatan, katalogCerita, namaTokoh, openSeries, requireApproved, saveConcept, saveScript, setCast } from '../mcp/lib/series.mjs';
import { validateStoryboard } from '../mcp/lib/storyboard.mjs';
import { buildTimeline } from '../mcp/lib/timeline.mjs';
import { planVoice } from '../mcp/lib/voice.mjs';
import { buatSuara } from './fixtures/suara.mjs';

const katalog = loadCatalog();
const tampil = [...katalog.karakter.values()].filter((k) => !k.hanyaSuara);
const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const akar = mkdtempSync(join(tmpdir(), 'tokoh-'));
after(() => rmSync(akar, { recursive: true, force: true }));

// Character.jsx dijalankan di Node supaya setiap pose benar-benar digambar
const esbuild = createRequire(import.meta.resolve('@remotion/bundler'))('esbuild');
const { gambar } = (() => {
  const out = join(akar, 'gambar.cjs');
  esbuild.buildSync({
    stdin: {
      contents: `import { createElement } from 'react'; import { renderToStaticMarkup } from 'react-dom/server';
        import { Character } from './engines/animation/src/rig/Character.jsx';
        export const gambar = (props) => renderToStaticMarkup(createElement('svg', null, createElement(Character, props)));`,
      resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'jsx',
    },
    bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', outfile: out, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error',
  });
  return createRequire(import.meta.url)(out);
})();

const adegan = (id, aksi, hadap) => ({
  fps: 30, baris: [], aksi: aksi.map((a) => ({ karakter: id, ...a })),
  shots: [{ dari: 0, sampai: 4, adegan: 'a', indeks: 0, pemain: [{ karakter: id, x: 0, z: 0, lapisan: 'tengah', hadap }] }],
});
const periksaGambar = (look, gerakan, ekspresi, hadap, duduk) => {
  const b = rangka(look), ket = `${look.id} ${gerakan} ${ekspresi} ${duduk ? 'duduk' : ''}`;
  const tl = adegan(look.id, [{ t: 0, ekspresi, ...(duduk && { gerakan: 'duduk' }) }, { t: 0.2, gerakan, ...(['jalan', 'lari'].includes(gerakan) && { ke: { x: 2 * hadap, z: 0 } }) }], hadap);
  for (const t of [0.5, 0.8, 1.3]) {
    const p = poseAt(tl, look.id, t, look);
    // kaki digambar dari pinggul ke telapak, jadi pinggul yang terlalu tinggi atau telapak yang tertinggal menariknya seperti karet
    const pinggul = keRangka(look, p, [0, 0]);
    for (const [k, s] of [['kakiL', -1], ['kakiR', 1]]) {
      const panjang = Math.hypot(p[k][0] - pinggul.x - s * 30 * b.lebar, p[k][1] - p.udara - 14 - (pinggul.y - 6)) / (b.kaki - 8);
      assert.ok(panjang < 1.2, `${ket}: ${k} molor ${panjang.toFixed(2)} kali`);
    }
    const svg = gambar({ look, pose: p });
    assert.ok(!/NaN|undefined|Infinity/.test(svg), `${ket}: ada bagian yang tidak bisa digambar`);
  }
};

test('semua tokoh lolos 24 gerakan x 8 ekspresi tanpa sendi lepas', () => {
  assert.equal(katalog.gerakan.size, 24);
  assert.equal(katalog.ekspresi.size, 8);
  for (const look of tampil) {
    assert.ok(bentukKarakter(look).safeParse(look).success, `${look.id}: ${JSON.stringify(bentukKarakter(look).safeParse(look).error?.issues)}`);
    [...katalog.gerakan.keys()].forEach((g, i) => [...katalog.ekspresi.keys()].forEach((e, j) => periksaGambar(look, g, e, (i + j) % 2 ? 1 : -1, j % 4 === 3)));
  }
});

// ---------- cerita ----------
let nomor = 0;
const cerita = (pemain, khusus = []) => {
  const f = join(akar, `cerita-${++nomor}`);
  saveConcept(f, { judul: 'Kunci', genre: 'lucu', jumlahEpisode: 2, garisBesar: ['a', 'b'], gaya: 'A' });
  setCast(f, pemain, khusus);
  for (const j of ['konsep', 'gaya', 'pemain']) approve(f, j);
  return f;
};
const ganti = (ubah) => { const sb = structuredClone(contoh); sb.episode = 1; sb.akhir = { jenis: 'terpotong' }; ubah(sb); return sb; };
const susun = (f, sb) => {
  const dir = join(folderEpisode(f, 1), 'suara');
  mkdirSync(dir, { recursive: true });
  return buildTimeline(sb, buatSuara(sb, dir), katalogCerita(openSeries(f)));
};

test('nama yang diganti tampil di subtitle dan ingatan, id tetap', () => {
  const f = cerita([{ id: 'bimo' }, { id: 'raka', nama: 'Udin' }, { id: 'nek-ipah' }]);
  const sapa = (teks) => ganti((sb) => { const { dialog } = sb.adegan[0].shot.find((s) => s.dialog?.karakter === 'bimo'); dialog.teks = `${teks} ${dialog.teks}`; });
  assert.ok(saveScript(f, 1, sapa('Raka, tolong gue!')).peringatan.some((p) => /"Raka".*"Udin"/.test(p.pesan)), 'nama lama di dialog diingatkan');
  const sb = JSON.parse(JSON.stringify(sapa('Udin, tolong gue!')).replaceAll('Raka', 'Udin'));
  assert.ok(!saveScript(f, 1, sb).peringatan.some((p) => /Udin/.test(p.pesan)));

  const tl = susun(f, sb);
  assert.ok(tl.sub.some((s) => s.bagian.some((k) => k.teks === 'Udin,')));
  assert.ok(tl.baris.some((b) => b.karakter === 'raka'));
  assert.equal(planVoice(f, 1).baris.find((b) => b.karakter === 'raka').nama, 'Udin');

  approve(f, 'naskah', 1);
  writeFileSync(join(folderEpisode(f, 1), 'preview.mp4'), 'p');
  approve(f, 'preview', 1);
  writeFileSync(fileFinal(f, 1), 'f');
  closeEpisode(f, 1, { ringkasan: 'Dompet hilang.', kejadian: [{ adegan: sb.adegan[0].id, isi: 'Dompet jatuh', tokoh: ['raka', 'hansip'] }], faktaTokoh: { raka: ['suka teh'] }, gantungBaru: [{ id: 'g', pertanyaan: 'Siapa?', rencanaEpisode: 2 }] });
  const m = ingatan(f);
  assert.deepEqual(m.faktaTokoh, { raka: ['suka teh'] });
  assert.equal(m.nama.raka, 'Udin');
  assert.equal(m.nama.bimo, 'Bimo');
  assert.equal(m.nama.hansip, 'Pak Slamet', 'tokoh di luar daftar pemain juga bernama');
  assert.deepEqual(cariIngatan(f, 'udin').map((h) => h.tokoh), [['raka', 'hansip'], ['raka']]);
  assert.equal(katalog.karakter.get('raka').nama, 'Raka');
});

const JONI = { id: 'anak-3', dasar: 'anak-laki', nama: 'Joni', ubah: { baju: 'kemeja', rambut: 'ikal', warna: { baju: '#e0594f' }, tinggi: 0.7 } };

test('anak ketiga dari pemain_khusus bisa dipakai di storyboard', () => {
  const f = cerita([{ id: 'bimo' }, { id: 'raka' }, { id: 'nek-ipah' }], [JONI]);
  const sb = JSON.parse(JSON.stringify(ganti(() => {})).replaceAll('"raka"', '"anak-3"').replaceAll(':raka"', ':anak-3"'));
  saveScript(f, 1, sb);
  const rencana = planVoice(f, 1).baris.find((b) => b.karakter === 'anak-3');
  assert.equal(rencana.nama, 'Joni');
  const s = openSeries(f);
  assert.equal(namaTokoh(s, 'anak-3', katalog), 'Joni');

  const tl = susun(f, sb);
  assert.deepEqual(Object.keys(tl.looks), ['anak-3']);
  const look = tl.looks['anak-3'], dasar = katalog.karakter.get('anak-laki');
  assert.deepEqual([look.id, look.nama, look.baju, look.rambut, look.badan.tinggi, look.warna.baju], ['anak-3', 'Joni', 'kemeja', 'ikal', 0.7, '#e0594f']);
  assert.equal(look.warna.kulit, dasar.warna.kulit);
  assert.notEqual(look.warna.baju2, dasar.warna.baju2, 'sisi teduh mengikuti warna baju yang baru');
  assert.deepEqual(look.suara_bawaan, dasar.suara_bawaan);
  assert.equal(dasar.badan.tinggi, 0.63);
  for (const g of katalog.gerakan.keys()) periksaGambar(look, g, 'senang', 1, false);
  // timeline tanpa tokoh khusus tidak berubah bentuknya
  assert.ok(!('looks' in susun(cerita([{ id: 'bimo' }]), ganti(() => {}))));
});

test('mengubah rupa tokoh khusus menggugurkan preview yang sudah disetujui, mengganti nama tidak', () => {
  // suaranya tetap, supaya yang diuji hanya rupanya
  const suara = 'Om57ag5yxmqd8BMDQ4A0', joni = { ...JONI, suara }, pemain = [{ id: 'bimo' }, { id: 'raka' }, { id: 'nek-ipah' }], f = cerita(pemain, [joni]);
  const sb = ganti(() => {});
  saveScript(f, 1, sb);
  susun(f, sb);
  const setujui = () => {
    const dir = folderEpisode(f, 1), lalu = new Date(Date.now() - 60_000);
    utimesSync(join(dir, 'storyboard.json'), lalu, lalu);
    approve(f, 'naskah', 1);
    writeFileSync(join(dir, 'preview.mp4'), 'p');
    approve(f, 'preview', 1);
    requireApproved(f, 'preview', 1);
  };
  setujui();
  setCast(f, pemain, [{ ...joni, nama: 'Jono' }]);
  requireApproved(f, 'preview', 1);
  for (const baru of [[{ ...joni, ubah: { ...JONI.ubah, tinggi: 0.6 } }], [{ ...joni, dasar: 'balita' }], []]) {
    setCast(f, pemain, [joni]);
    setujui();
    setCast(f, pemain, baru);
    assert.throws(() => requireApproved(f, 'preview', 1), /preview/i, JSON.stringify(baru));
  }
});

test('naskah yang memakai tokoh khusus yang sudah dihapus menyebut nama tokohnya dan atur_pemain', () => {
  const f = cerita([{ id: 'bimo' }, { id: 'raka' }, { id: 'nek-ipah' }], [JONI]);
  const sb = JSON.parse(JSON.stringify(ganti(() => {})).replaceAll('"raka"', '"anak-3"').replaceAll(':raka"', ':anak-3"'));
  setCast(f, [{ id: 'bimo' }], []);
  assert.throws(() => susun(f, sb), /"anak-3".*atur_pemain/);
  const suara = ganti((s) => { s.adegan[0].shot.find((x) => x.dialog).dialog.karakter = 'paman'; });
  assert.throws(() => susun(f, suara), /"paman".*atur_pemain/);
});

test('nama asli tokoh yang diganti dikenali dengan akhiran, huruf kecil, dan panggilan pendek', () => {
  const f = cerita([{ id: 'bimo', nama: 'Udin' }, { id: 'balita', nama: 'Dodo' }, { id: 'sosok', nama: 'Bayangan' }, { id: 'narrator', nama: 'Pencerita' }]);
  const cek = (teks) => validateStoryboard(ganti((sb) => { sb.adegan[0].shot.find((s) => s.dialog).dialog.teks = teks; }), katalogCerita(openSeries(f)), { episodeTerakhir: false })
    .peringatan.filter((p) => p.nama && p.lokasi.startsWith('adegan[0]')).map((p) => p.pesan);
  for (const teks of ['Bimo, sini!', 'Bimonya mana?', 'Itu bimo ya?', 'Eh, Bim, tunggu!', 'BIMO!', 'Bimo-ku sayang']) assert.match(cek(teks).join(), /"Udin"/, teks);
  const kata = katalogCerita({ pemain: [{ id: 'pak-ustaz', nama: 'Ustaz Amin' }, { id: 'anak-perempuan', nama: 'Nia' }] });
  const nama = (teks) => validateStoryboard(ganti((sb) => { sb.adegan[0].shot.find((s) => s.dialog).dialog.teks = teks; }), kata, { episodeTerakhir: false }).peringatan.filter((p) => p.nama).length;
  assert.deepEqual(['Ayo salim dulu!', 'Minum sari buah.', 'Pak Salim, tolong!', 'SARI!'].map(nama), [0, 0, 1, 1], 'nama yang juga kata biasa hanya dikenali dengan huruf besar');
  for (const teks of ['Adik mau itu!', 'Ada sosok hitam di sana!', 'Filmnya horor banget.', 'Kata narator begitu.', 'Bimbang aku, Udin.', 'Dapat bimbingan, bim salabim.']) assert.deepEqual(cek(teks), [], teks);
});

test('contoh dialog tidak menyebut nama tokoh lain', () => {
  const nama = [...katalog.karakter.values()].filter((k) => !/^(narrator|sosok|balita)/.test(k.id)).map((k) => [k.id, k.nama.split(' ').at(-1)]);
  for (const k of katalog.karakter.values()) for (const [id, n] of nama) {
    if (id !== k.id) assert.doesNotMatch(k.contoh_dialog.join(' '), new RegExp(`\\b(${n}|${n === 'Danu' ? n : n.slice(0, 3)}\\b)`), `${k.id} menyebut ${n}`);
  }
});

test('keterangan tokoh khusus dibuat dari yang diubah, dan plester Dimas tidak ikut kecuali diminta', () => {
  const buat = (ubah, dasar = 'anak-laki') => katalogCerita({ pemain: [], pemain_khusus: [{ id: 'x', dasar, nama: 'X', ubah }] }).karakter.get('x');
  const { keterangan } = buat({ baju: 'kemeja', rambut: 'ikal', tinggi: 0.7, warna: { baju: '#e0594f' } });
  assert.match(keterangan, /Dimas/);
  for (const isi of [/kemeja/, /ikal/, /0\.7/, /#e0594f/]) assert.match(keterangan, isi);
  assert.notEqual(keterangan, katalog.karakter.get('anak-laki').keterangan);
  assert.match(buat(undefined).keterangan, /Dimas/);
  assert.deepEqual(buat({}).aksesori, []);
  assert.deepEqual(buat({ aksesori: ['plester', 'kacamata'] }).aksesori, ['plester', 'kacamata']);
  assert.deepEqual(buat({}, 'bapak').aksesori, ['kumis']);
});

test('ubah pada pemain_khusus diperiksa, pesannya menyebut pilihan yang ada', () => {
  const f = cerita([{ id: 'bimo' }]);
  const tolak = (ubah, pola, lain = {}) => assert.throws(() => setCast(f, [{ id: 'bimo' }], [{ ...JONI, ubah, ...lain }]), pola);
  tolak({ baju: 'jas' }, /baju.*kemeja/);
  tolak({ rambut: 'gondrong' }, /rambut.*jabrik|rambut.*kuncir/);
  tolak({ warna: { baju: 'merah' } }, /#rrggbb/);
  tolak({ warna: { rok: '#ff0000' } }, /rok.*celana/);
  tolak({ tinggi: 3 }, /tinggi/);
  tolak({ hidung: 'besar' }, /hidung/);
  tolak({ aksesori: ['topi'] }, /aksesori.*kacamata/);
  tolak({}, /Id.*huruf kecil/, { id: 'Anak 3' });
  tolak({}, /"raka".*pustaka/, { id: 'raka' });
  tolak({ baju: 'kaus' }, /hanya suara/, { dasar: 'narrator' });
  assert.deepEqual(openSeries(f).pemain_khusus, []);
});

test('rambut dan baju apa pun bisa dipasang ke anak dan orang dewasa', () => {
  const pilihan = (k) => [...new Set(tampil.map((l) => l[k]))];
  for (const dasar of ['anak-laki', 'ibu']) {
    for (const [k, daftar] of [['rambut', pilihan('rambut')], ['baju', pilihan('baju')]]) for (const v of daftar) {
      const serial = { pemain: [], pemain_khusus: [{ id: 'x', dasar, nama: 'X', ubah: { [k]: v } }] };
      const look = katalogCerita(serial).karakter.get('x');
      const cek = bentukKarakter(look).safeParse(look);
      assert.ok(cek.success, `${dasar} ${v}: ${JSON.stringify(cek.error?.issues)}`);
      for (const g of ['jalan', 'duduk', 'jatuh', 'memeluk']) periksaGambar(look, g, 'panik', -1, false);
    }
  }
});

const KELUARGA = ['kakek', 'nek-ipah', 'bapak', 'ibu', 'bimo', 'anak-perempuan', 'anak-laki', 'remaja-perempuan', 'balita'];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('tidak ada dua tokoh satu keluarga dengan siluet dan warna sama', () => {
  // siluet dibentuk rambut atau tutup kepala; di seluruh kampung tidak ada yang kembar
  assert.equal(new Set(tampil.map((l) => l.rambut)).size, tampil.length);
  for (const [i, a] of KELUARGA.entries()) for (const b of KELUARGA.slice(i + 1)) {
    const [p, q] = [a, b].map((id) => katalog.karakter.get(id));
    assert.ok(p && q, `${a} ${b}`);
    const beda = Math.hypot(...rgb(p.warna.baju).map((v, k) => v - rgb(q.warna.baju)[k]));
    assert.ok(beda > 45, `warna baju ${a} dan ${b} mirip (${beda.toFixed(0)})`);
  }
  const tinggi = (id) => katalog.karakter.get(id).badan.tinggi;
  assert.ok(tinggi('balita') < tinggi('anak-laki') && tinggi('anak-laki') < tinggi('remaja-perempuan') && tinggi('remaja-perempuan') < tinggi('bapak'));
});

test('setiap tokoh bersuara punya voice_id berbahasa Indonesia', () => {
  // suara Indonesia yang ada di akun pemilik; saran yang belum ada di akun tidak boleh aktif
  const AKUN = ['Om57ag5yxmqd8BMDQ4A0', 'DLkCLDaZuSgOgQL6EJUi', 'GgTYuqxUd6ia05s49r3I', 'gP7FRCgEZ8Lr3rnyGgpw', 'oqYhZuLUylaRj6bAUBpK', 'La9OM6XUwkImmiDoC5Fk', 'MOAL93PoQo0NY2sdbMrX', 'zb8waj9j5FkpmqwwbnTB',
    'wtaAYw9Hw6Q1hObmf9qF', 'QajNpk7hJzyw1GBYltVa', '3mAVBNEqop5UbHtD8oxQ', '9FTRiYGus1Go14CGxTDt', '06qp7gpjfJaMzdJyY90h', '6BWsZPlOwUNEKixZ9nqm', 'xT4G4tkugLIbBhaky7bt'];
  const setelan = new Map();
  for (const k of katalog.karakter.values()) {
    const p = JSON.parse(readFileSync(new URL(`../engines/audio/voice_profiles/characters/${k.suara_bawaan.profil}.json`, import.meta.url), 'utf8'));
    const eleven = p.provider_overrides.elevenlabs, id = eleven.voice_id ?? p.provider_voice_id;
    assert.ok(AKUN.includes(id), `${k.id}: ${id}`);
    assert.equal(p.language, 'id-ID', k.id);
    assert.ok(k.gaya_bicara && k.contoh_dialog.length === 2, `${k.id}: petunjuk menulis dialog`);
    // tokoh yang berbagi suara dibedakan dengan setelan yang benar-benar dikirim ke eleven_v4
    const kunci = `${id} ${eleven.stability} ${eleven.similarity_boost}`;
    assert.ok(!setelan.has(kunci), `${k.id} terdengar sama dengan ${setelan.get(kunci)}`);
    setelan.set(kunci, k.id);
  }
});

test('orang dewasa memeluk anak dari belakangnya, supaya lengannya tidak menutup wajah anak', () => {
  const [bicara, peluk] = [{ gerakan: 'bicara' }, { gerakan: 'memeluk' }];
  for (const [besar, kecil] of [['mas-jawa', 'balita'], ['ibu', 'anak-perempuan'], ['kakek', 'anak-laki']]) for (const kiri of [besar, kecil]) for (const [a, b] of [[peluk, peluk], [peluk, bicara], [bicara, peluk]]) {
    const kanan = kiri === besar ? kecil : besar, aksi = [{ karakter: kiri, ...a }, { karakter: kanan, ...b }];
    const sb = { adegan: [{ id: 'a01', latar: 'ruang-tamu', pemain: [{ karakter: kiri, posisi: 'kiri' }, { karakter: kanan, posisi: 'tengah' }], shot: [{ kamera: 'berdua', durasi: 55, aksi }] }], akhir: { jenis: 'tuntas' } };
    const tl = buildTimeline(sb, new Map(), katalog), di = (id) => poseAt(tl, id, 4, katalog.karakter.get(id)), z = (id) => di(id).z;
    // mulut lawan tetap terlihat di samping rambut terluar, termasuk kuncir Sari
    assert.ok(Math.abs(di(besar).x - di(kecil).x) * 100 - sisiKepala(katalog.karakter.get(kecil)) > 90, `rambut ${kecil} menutup mulut ${besar}`);
    assert.ok(z(kecil) > z(besar) + 0.02, `${kiri} ${a.gerakan}, ${kanan} ${b.gerakan}: ${z(kecil)} ${z(besar)}`);
  }
});
