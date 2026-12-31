import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUACA, GRADE, percikan, petirPada, pilihGrade, tetes } from '../engines/animation/src/stage/langit.js';
import { loadCatalog } from '../library/catalog.mjs';
import { campurSuara, keras } from '../mcp/lib/campur.mjs';
import { validateStoryboard } from '../mcp/lib/storyboard.mjs';
import { buildTimeline } from '../mcp/lib/timeline.mjs';
import { baca, tulisWav } from '../mcp/lib/wav.mjs';

const katalog = loadCatalog();
const dir = mkdtempSync(join(tmpdir(), 'cuaca-'));
after(() => rmSync(dir, { recursive: true }));

const naskah = (adegan, shot) => ({
  episode: 3, judul: 'Uji', latar_default: 'gang-malam',
  adegan: [{ id: 'a01', pemain: [{ karakter: 'bimo', posisi: 'kiri' }], shot: shot ?? [{ kamera: 'lebar', dialog: { karakter: 'bimo', teks: 'Hujannya deras sekali.' } }], ...adegan }],
  akhir: { jenis: 'terpotong' },
});
const susun = (adegan, shot) => buildTimeline(naskah(adegan, shot), new Map([['a01-s01', { file: 'x.wav', durasi: 55, rms: [0.5], hening: [] }]]), katalog);
const cek = (adegan, opsi = {}) => validateStoryboard(naskah(adegan), katalog, { episodeTerakhir: false, ...opsi });
const file = (id) => katalog.sfx.get(id).file;

test('petir dan percikan sama untuk t yang sama', () => {
  const [a, b] = [susun({ cuaca: 'petir' }).shots[0], susun({ cuaca: 'petir' }).shots[0]];
  assert.ok(a.kilat.length >= 5);
  const waktu = Array.from({ length: 1650 }, (_, i) => i / 30);
  const maju = waktu.map((t) => [petirPada(t, a), percikan(7, t), tetes(7, t, CUACA.petir)]);
  const mundur = waktu.toReversed().map((t) => [petirPada(t, b), percikan(7, t), tetes(7, t, CUACA.petir)]).toReversed();
  assert.deepEqual(maju, mundur);
  const kuat = maju.map(([p]) => p);
  assert.ok(kuat.every((v) => v >= 0 && v <= 1) && Math.max(...kuat) > 0.8 && Math.min(...kuat) === 0);
  assert.equal(petirPada(a.kilat[0], { kilat: [] }), 0);
});

test('guntur berbunyi 0.3-1.5 detik setelah kilat', () => {
  const shot = [{ kamera: 'lebar', dialog: { karakter: 'bimo', teks: 'Aduh.' } }, { kamera: 'dekat:bimo', durasi: 3, efek: ['petir'] }];
  for (const [cuaca, minimal] of [['petir', 6], ['cerah', 1]]) {
    const tl = susun({ cuaca }, shot), { kilat } = tl.shots[0], guntur = tl.bunyi.filter((b) => b.file === file('guntur'));
    assert.ok(kilat.length >= minimal, cuaca);
    assert.deepEqual(tl.shots[1].kilat, kilat);
    assert.ok(kilat.some((t) => t >= tl.shots[1].dari && t < tl.shots[1].dari + 0.3), 'efek petir di awal shot');
    assert.equal(guntur.length, kilat.length);
    kilat.toSorted((a, b) => a - b).forEach((t, i) => {
      const jeda = guntur[i].t - t;
      assert.ok(jeda >= 0.3 && jeda <= 1.5, `${jeda}`);
      // gambar terakhir ditahan kartu penutup, jadi kilat harus sudah padam
      assert.ok(t + 1 < tl.akhir.dari && petirPada(tl.akhir.dari, tl.shots[0]) < 0.02);
    });
  }
  assert.deepEqual(susun({ cuaca: 'hujan' }).shots[0].kilat, []);
});

test('suara hujan mengecil di dalam rumah', () => {
  const hujan = (latar, cuaca) => susun({ latar, pemain: [{ karakter: 'bimo', posisi: 'kiri' }], cuaca }).alam.find((a) => a.file === file('hujan'));
  const [luar, dalam] = [hujan('gang-malam', 'hujan'), hujan('ruang-tamu', 'hujan')];
  assert.ok(dalam.volume > 0 && dalam.volume <= 0.5 * luar.volume);
  assert.ok(hujan('gang-malam', 'gerimis').volume < luar.volume);
  const { alam, akhir } = susun({ cuaca: 'hujan' });
  assert.deepEqual([alam[0].dari, alam[0].sampai], [0, akhir.sampai]);
  assert.deepEqual(susun({}).alam, []);
});

test('hujan tidak hilang di sambungan luar-dalam, dan akhir video tidak terpotong', () => {
  const adegan = (id, latar, durasi) => ({ id, latar, cuaca: 'hujan', pemain: [{ karakter: 'bimo', posisi: 'kiri' }], shot: [{ kamera: 'lebar', durasi, aksi: [] }] });
  const sb = { ...naskah({}), adegan: [adegan('a01', 'gang-malam', 27), adegan('a02', 'ruang-tamu', 27)] };
  const tl = buildTimeline(sb, new Map(), katalog), x = campurSuara({ ...tl, bunyi: [] }, dir), rms = (dari) => Math.sqrt(x.slice(dari * 48000, (dari + 0.1) * 48000).reduce((s, v) => s + v * v, 0) / 4800);
  const [luar, dalam] = [rms(20), rms(40)], potong = tl.shots[1].dari;
  assert.ok(dalam < 0.5 * luar);
  for (let t = potong - 0.4; t < potong + 0.4; t += 0.05) assert.ok(rms(t) > 0.7 * dalam, `${t - potong}: ${rms(t)} < ${dalam}`);
  const guntur = campurSuara({ ...tl, frames: 60, musik: [], alam: [], bunyi: [{ t: 0, file: file('guntur'), volume: 0.7 }] }, dir);
  assert.ok(Math.max(...guntur.slice(-48).map(Math.abs)) < 0.01);
});

test('guntur dan hujan jelas di bawah suara tokoh', () => {
  const tl = susun({ cuaca: 'petir' }), guntur = tl.bunyi.filter((b) => b.file === file('guntur'));
  // potongan 0,4 detik yang paling keras
  const maks = (x) => Math.max(...Array.from({ length: Math.floor((x.length - 19200) / 4800) + 1 }, (_, i) => keras(x.subarray(i * 4800, i * 4800 + 19200))));
  const bunyi = (id, volume) => { const { sampel, rate } = baca(fileURLToPath(new URL(`../library/${file(id)}`, import.meta.url))); return maks(Float64Array.from({ length: Math.floor((sampel.length / rate) * 48000) }, (_, i) => volume * sampel[Math.floor((i * rate) / 48000)])); };
  // nada 200 Hz pada tingkat yang dituju gainSuara
  const tokoh = maks(Float64Array.from({ length: 48000 }, (_, i) => 0.12 * Math.SQRT2 * Math.sin((2 * Math.PI * 200 * i) / 48000)));
  assert.ok(guntur.length && guntur.every((g) => bunyi('guntur', g.volume) < tokoh - 5));
  assert.ok(bunyi('hujan', 0.22 * tl.alam.find((a) => a.file === file('hujan')).volume) < tokoh - 5);
});

test('cuaca tidak dikenal ditolak dengan saran', () => {
  const h = cek({ cuaca: 'hujann' });
  assert.equal(h.ok, false);
  assert.deepEqual(h.kesalahan.map((k) => k.lokasi), ['adegan[0].cuaca']);
  assert.match(h.kesalahan[0].pesan, /Maksudmu "hujan"\?/);
  assert.deepEqual(Object.keys(CUACA), ['cerah', 'berangin', 'berkabut', 'gerimis', 'hujan', 'petir']);
  for (const cuaca of Object.keys(CUACA)) for (const latar of ['gang-siang', 'ruang-tamu']) assert.equal(cek({ cuaca, latar }).ok, true, cuaca);
  assert.equal(susun({}).shots[0].cuaca, 'cerah');
});

test('kilas_balik ke adegan yang tidak ada ditolak', () => {
  const adeganLama = [{ episode: 1, adegan: 'a01' }, { episode: 1, adegan: 'a02' }, { episode: 2, adegan: 'a01' }];
  const tolak = (kilas_balik, pesan) => {
    const h = cek({ kilas_balik }, { adeganLama });
    assert.deepEqual(h.kesalahan.map((k) => k.lokasi), [pesan[0]]);
    assert.match(h.kesalahan[0].pesan, pesan[1]);
  };
  assert.equal(cek({ kilas_balik: { episode: 1, adegan: 'a02' } }, { adeganLama }).ok, true);
  tolak({ episode: 1, adegan: 'a03' }, ['adegan[0].kilas_balik.adegan', /Maksudmu "a0[12]"\?/]);
  tolak({ episode: 4, adegan: 'a01' }, ['adegan[0].kilas_balik.episode', /episode 4.*belum/]);
  // dirinya sendiri, bukan adegan sebelumnya
  tolak({ episode: 3, adegan: 'a01' }, ['adegan[0].kilas_balik.adegan', /tidak ada adegan sebelum/]);
  // tanpa daftar, episode lama tidak bisa diperiksa
  assert.equal(cek({ kilas_balik: { episode: 1, adegan: 'zz' } }).ok, true);
  const dua = naskah({ kilas_balik: undefined });
  dua.adegan.push({ ...dua.adegan[0], id: 'a02', kilas_balik: { episode: 3, adegan: 'a01' } });
  assert.equal(validateStoryboard(dua, katalog, { episodeTerakhir: false }).ok, true);
});

test('kilas_balik memakai grade kenangan', () => {
  const grade = (adegan) => pilihGrade(susun(adegan).shots[0]);
  assert.equal(grade({ cuaca: 'petir', suasana: 'mencekam', kilas_balik: { episode: 1, adegan: 'a01' } }), 'kenangan');
  assert.deepEqual([grade({ suasana: 'mencekam' }), grade({ cuaca: 'hujan' }), grade({}), grade({ latar: 'gang-siang', suasana: 'senja' }), grade({ latar: 'gang-siang' })], ['mencekam', 'dingin', 'netral', 'senja', 'hangat']);
  assert.deepEqual(Object.keys(GRADE).sort(), ['dingin', 'hangat', 'kenangan', 'mencekam', 'netral', 'senja']);
});

test('campuran episode sekitar -14 LUFS dengan puncak di bawah -1 dBFS', () => {
  // suara berpuncak tajam: letupan singkat di atas nada pelan
  const s = Array.from({ length: 24000 * 6 }, (_, i) => 0.12 * Math.sin(i / 14) * (Math.sin(i / 2600) > -0.3) + (i % 6000 < 40 ? 0.7 * Math.sin(i / 3) : 0));
  tulisWav(join(dir, 'x.wav'), s, 24000);
  const timeline = { fps: 30, frames: 300, baris: [{ dari: 1, sampai: 7, file: join(dir, 'x.wav') }], bunyi: [{ t: 2, volume: 0.8, file: file('guntur') }], musik: [{ dari: 0, sampai: 10, file: 'audio/musik/tegang.wav' }], alam: [{ dari: 0, sampai: 10, volume: 1, file: file('hujan') }] };
  const x = campurSuara(timeline, dir);
  assert.equal(x.length, 480000);
  assert.ok(Math.abs(keras(x) + 14) < 0.5, `${keras(x)} LUFS`);
  assert.ok(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) <= 10 ** (-1 / 20));
  const diam = campurSuara({ ...timeline, baris: [], bunyi: [], musik: [], alam: [] }, dir);
  assert.ok(diam.every((v) => v === 0));
});

test('ukuran LUFS cocok dengan acuan BS.1770', () => {
  // sinus 1 kHz -20 dBFS di dua kanal terukur -20 LUFS
  assert.ok(Math.abs(keras(Float64Array.from({ length: 480000 }, (_, i) => 0.1 * Math.sin((2 * Math.PI * 1000 * i) / 48000))) + 20) < 0.1);
});
