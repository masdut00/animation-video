import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadCatalog } from '../library/catalog.mjs';
import { validateStoryboard } from '../mcp/lib/storyboard.mjs';
import { readWav } from '../mcp/lib/wav.mjs';
import { buildTimeline, idBaris } from '../mcp/lib/timeline.mjs';

const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const katalog = loadCatalog();
const dir = mkdtempSync(join(tmpdir(), 'timeline-'));
after(() => rmSync(dir, { recursive: true }));

// potongan: [detik, keras?]; bagian sunyi diberi sedikit derau seperti suara asli
function wav(nama, potongan, { rate = 24000, kanal = 1, bit = 16 } = {}) {
  const sampel = potongan.flatMap(([detik, keras]) =>
    Array.from({ length: Math.round(detik * rate) }, (_, i) => Math.round(keras ? 12000 * Math.sin(i / 8) : (i % 2 ? 20 : -20))));
  const data = Buffer.alloc(sampel.length * kanal * 2);
  sampel.forEach((v, i) => { for (let k = 0; k < kanal; k++) data.writeInt16LE(v, (i * kanal + k) * 2); });
  const blok = (id, isi) => {
    const kepala = Buffer.alloc(8);
    kepala.write(id);
    kepala.writeUInt32LE(isi.length, 4);
    return Buffer.concat([kepala, isi, Buffer.alloc(isi.length % 2)]);
  };
  const fmt = Buffer.alloc(16);
  fmt.writeUInt16LE(1, 0); fmt.writeUInt16LE(kanal, 2); fmt.writeUInt32LE(rate, 4);
  fmt.writeUInt32LE(rate * kanal * 2, 8); fmt.writeUInt16LE(kanal * 2, 12); fmt.writeUInt16LE(bit, 14);
  const badan = Buffer.concat([Buffer.from('WAVE'), blok('fmt ', fmt), blok('LIST', Buffer.from('data!')), blok('data', data)]);
  const path = join(dir, nama);
  writeFileSync(path, blok('RIFF', badan));
  return path;
}

const suaraPalsu = (durasi, hening = []) => ({ file: 'x.wav', durasi, rms: [0.5], hening });
const semuaSuara = (sb, durasi = 4.2) => new Map(sb.adegan.flatMap((a) =>
  a.shot.flatMap((s, i) => (s.dialog ? [[idBaris(a.id, i), suaraPalsu(durasi)]] : []))));
const mini = (shot, pemain = [{ karakter: 'bimo', posisi: 'tengah' }]) => ({
  episode: 1, judul: 'Uji', latar_default: 'gang-siang',
  adegan: [{ id: 'a01', pemain, shot }],
  akhir: { jenis: 'terpotong' },
});
const bicara = (teks, lain = {}) => ({ kamera: 'lebar', dialog: { karakter: 'bimo', teks, ...lain } });
const panjang = (teks, lain) => buildTimeline(mini([bicara(teks, lain)]), new Map([['a01-s01', suaraPalsu(55)]]), katalog);

test('readWav: durasi, rms per frame, dan jeda hening', () => {
  for (const format of [{ rate: 24000, kanal: 1 }, { rate: 44100, kanal: 2 }]) {
    const w = readWav(wav('a.wav', [[0.5, true], [0.3, false], [0.7, true]], format));
    assert.ok(Math.abs(w.durasi - 1.5) < 0.001);
    assert.equal(w.rms.length, 45);
    assert.ok(w.rms.every((v) => v >= 0 && v <= 1));
    assert.ok(w.rms[5] > 0.95 && w.rms[18] < 0.01);
    assert.equal(w.hening.length, 1);
    assert.ok(Math.abs(w.hening[0][0] - 0.5) <= 0.02 && Math.abs(w.hening[0][1] - 0.8) <= 0.02);
  }
  assert.deepEqual(readWav(wav('diam.wav', [[0.2, false]], {})).rms.length, 6);
});

test('readWav menolak format lain dan menyebut nama file', () => {
  assert.throws(() => readWav(wav('delapan.wav', [[0.1, true]], { bit: 8 })), /delapan\.wav.*16-bit/);
  assert.throws(() => readWav(wav('lambat.wav', [[0.1, true]], { rate: 16000 })), /lambat\.wav/);
  writeFileSync(join(dir, 'teks.wav'), 'bukan wav');
  assert.throws(() => readWav(join(dir, 'teks.wav')), /teks\.wav/);
  assert.throws(() => readWav(join(dir, 'tidak-ada.wav')), /tidak-ada\.wav/);
});

test('idBaris', () => assert.equal(idBaris('a01', 2), 'a01-s03'));

test('durasi shot = suara + jeda 0.35 detik', () => {
  const t = buildTimeline(contoh, semuaSuara(contoh), katalog);
  assert.ok(Math.abs(t.shots[0].sampai - 4.55) < 1e-9);
  assert.equal(t.baris[0].sampai, 4.2);
  assert.equal(t.shots[4].sampai - t.shots[4].dari, 2);
  assert.equal(t.akhir.dari, t.shots.at(-1).sampai);
  assert.equal(t.frames, Math.round(t.akhir.sampai * 30));
  t.shots.slice(1).forEach((s, i) => assert.equal(s.dari, t.shots[i].sampai));
});

test('aksi pada "kata:Gawat" jatuh setelah jeda hening yang tepat', () => {
  const path = wav('dompet.wav', [[0.2, false], [1.4, true], [0.3, false], [0.5, true], [0.4, false], [1.5, true], [0.25, false], [0.4, true], [0.3, false]]);
  const sb = mini([
    { ...bicara(contoh.adegan[0].shot[1].dialog.teks), aksi: [{ karakter: 'bimo', gerakan: 'kaget', pada: 'kata:Gawat' }] },
    bicara('isi'),
  ]);
  const t = buildTimeline(sb, new Map([['a01-s01', { file: path, ...readWav(path) }], ['a01-s02', suaraPalsu(55)]]), katalog);
  const kaget = t.aksi.find((a) => a.gerakan === 'kaget');
  assert.ok(Math.abs(kaget.t - 1.9) <= 0.25, `t = ${kaget.t}`);
  const gawat = t.sub.find((s) => s.bagian[0].teks === 'gawat!');
  assert.ok(Math.abs(gawat.dari - 1.9) <= 0.25);
});

test('baris 180 huruf dipecah, tiap frasa <= 42 huruf', () => {
  const teks = `${'kata panjang sekali '.repeat(8)}lalu selesai, ${'x'.repeat(50)}.`.slice(-230);
  assert.ok(teks.length >= 180);
  const { sub } = panjang(teks);
  assert.ok(sub.length >= 5);
  for (const s of sub) assert.ok(s.bagian.map((b) => b.teks).join(' ').length <= 42);
  assert.equal(sub.flatMap((s) => s.bagian.map((b) => b.teks)).join('').length, teks.replaceAll(' ', '').length);
  sub.forEach((s, i) => assert.ok(s.sampai > s.dari && (i === 0 || s.dari >= sub[i - 1].sampai)));
});

test('kata di "tekanan" ditandai tekan:true', () => {
  const { sub } = panjang('Kunci rumah Nek Ipah hilang, Rak!', { tekanan: ['KUNCI', 'nek ipah', 'rak'] });
  assert.deepEqual(sub.flatMap((s) => s.bagian).filter((b) => b.tekan).map((b) => b.teks), ['Kunci', 'Nek', 'Ipah', 'Rak!']);
});

test('total <= 50 detik melempar "Durasi 47 detik, minimal di atas 50 detik"', () => {
  const dengan = (durasi) => () => buildTimeline(mini([bicara('halo')]), new Map([['a01-s01', suaraPalsu(durasi)]]), katalog);
  assert.throws(dengan(45.05), { message: 'Durasi 47 detik, minimal di atas 50 detik' });
  assert.throws(dengan(48.05), /minimal di atas 50 detik/);
  assert.equal(dengan(48.1)().frames, 1502);
});

test('suara yang belum ada disebut semua idBaris-nya', () => {
  assert.throws(() => buildTimeline(contoh, new Map(), katalog), /a01-s01, a01-s02.*a03-s03/);
});

test('shot > 6 detik tanpa aksi menghasilkan peringatan', () => {
  const t = panjang('halo');
  assert.equal(t.peringatan.length, 1);
  assert.match(t.peringatan[0], /a01-s01/);
  const lama = buildTimeline(mini([{ ...bicara('halo'), aksi: [{ karakter: 'bimo', gerakan: 'diam' }] }]), new Map([['a01-s01', suaraPalsu(95)]]), katalog);
  assert.equal(lama.peringatan.length, 1);
  assert.match(lama.peringatan[0], /90 detik/);
});

test('bawaan, posisi berjalan, hadap, musik, dan bunyi', () => {
  assert.equal(validateStoryboard(contoh, katalog, { episodeTerakhir: false }).ok, true);
  const t = buildTimeline(contoh, semuaSuara(contoh), katalog);
  const diShot = (id) => t.shots.find((s) => idBaris(s.adegan, s.indeks) === id);
  const pemain = (id, k) => diShot(id).pemain.find((p) => p.karakter === k);
  const titik = katalog.latar.get('gang-siang').titik;

  assert.equal(pemain('a01-s05', 'bimo').posisi, 'kiri');
  assert.deepEqual(pemain('a01-s05', 'bimo').posisiBerikut, { posisi: 'tiang', ...titik.tiang });
  assert.equal(pemain('a01-s06', 'bimo').posisi, 'tiang');
  assert.equal('posisiBerikut' in pemain('a01-s06', 'bimo'), false);
  assert.deepEqual(t.aksi.find((a) => a.gerakan === 'jalan').ke, { x: titik.tiang.x, z: titik.tiang.z });
  // titik singgah balik-pintu ikut terbawa, saat berangkat dan saat dituju
  const { x, z, lewat } = katalog.latar.get('ruang-tamu').titik['balik-pintu'];
  assert.ok(lewat);
  assert.deepEqual(pemain('a02-s01', 'nek-ipah').lewat, lewat);
  const keluar = structuredClone(contoh);
  keluar.adegan[1].shot[1].aksi = [{ karakter: 'nek-ipah', gerakan: 'jalan', ke: 'balik-pintu' }];
  assert.deepEqual(buildTimeline(keluar, semuaSuara(keluar), katalog).aksi.find((a) => a.ke?.lewat).ke, { x, z, lewat });
  assert.equal(pemain('a03-s01', 'bimo').posisi, 'kiri');
  assert.equal(pemain('a01-s01', 'bimo').hadap, 1);
  assert.equal(pemain('a01-s01', 'raka').hadap, -1);
  assert.equal(buildTimeline(mini([bicara('halo')], [{ karakter: 'bimo', posisi: 'kanan' }]), new Map([['a01-s01', suaraPalsu(55)]]), katalog).shots[0].pemain[0].hadap, -1);

  assert.equal(t.shots[0].gerakKamera, 'maju-pelan');
  assert.equal(t.shots[2].gerakKamera, 'tetap');
  assert.deepEqual([t.shots[1].kamera, t.shots[1].sasaran, t.shots[1].pembicara], ['dekat', 'bimo', 'bimo']);
  assert.deepEqual([t.shots[4].sasaran, t.shots[4].pembicara], [null, null]);
  const tanpa = buildTimeline(mini([bicara('halo')]), new Map([['a01-s01', suaraPalsu(55)]]), katalog);
  assert.equal(tanpa.shots[0].suasana, 'siang');
  assert.equal(tanpa.baris[0].emosi, 'excited');
  assert.deepEqual(tanpa.aksi, [{ t: 0, karakter: 'bimo', ekspresi: 'senang' }]);
  assert.equal(tanpa.akhir.teks, 'BERSAMBUNG');

  assert.deepEqual(t.musik.map((m) => m.file), ['audio/musik/santai.wav', 'audio/musik/tegang.wav', 'audio/musik/horor.wav']);
  assert.equal(t.musik.at(-1).sampai, t.akhir.sampai);
  const sama = structuredClone(contoh);
  sama.adegan[1].musik = 'santai';
  assert.equal(buildTimeline(sama, semuaSuara(sama), katalog).musik.length, 2);
  assert.equal(t.bunyi[0].file, 'audio/sfx/deg.wav');
  assert.equal(t.bunyi[0].t, diShot('a01-s02').dari);
  for (const list of [t.aksi, t.bunyi]) list.slice(1).forEach((x, i) => assert.ok(x.t >= list[i].t));
  t.sub.slice(1).forEach((s, i) => assert.ok(s.dari >= t.sub[i].sampai));
  assert.deepEqual(JSON.parse(JSON.stringify(t)), t);
});

test('masukan sama menghasilkan timeline identik', () => {
  const sebelum = structuredClone(contoh);
  assert.deepEqual(buildTimeline(contoh, semuaSuara(contoh), katalog), buildTimeline(contoh, semuaSuara(contoh), katalog));
  assert.deepEqual(contoh, sebelum);
});

test('gaya pemilik mengatur subtitle dan suasana bawaan, tanpa menimpa suasana di naskah', () => {
  const sb = { judul: 'x', episode: 1, latar_default: 'gang-siang', akhir: { jenis: 'tuntas' }, adegan: [
    { id: 'a', pemain: [], shot: [{ kamera: 'lebar', durasi: 60 }] },
    { id: 'b', suasana: 'siang', pemain: [], shot: [{ kamera: 'lebar', durasi: 6 }] },
    { id: 'c', latar: 'ruang-tamu', pemain: [], shot: [{ kamera: 'lebar', durasi: 6 }] },
  ] };
  const tl = (gaya) => buildTimeline(sb, new Map(), loadCatalog(), gaya), suasana = (t) => t.shots.map((s) => s.suasana);
  const t = tl({ subtitle_warna: 'hijau', subtitle_ukuran: 'kecil', suasana: 'senja' });
  assert.deepEqual(t.gaya, { aksen: '#8be36a', ukuran: 66 });
  assert.deepEqual(suasana(t), ['senja', 'siang', 'siang']); // ruang-tamu tidak punya senja
  for (const lama of [undefined, null, 'A']) {
    assert.deepEqual(tl(lama).gaya, { aksen: '#ffc93c', ukuran: 78 });
    assert.deepEqual(suasana(tl(lama)), ['siang', 'siang', 'siang']);
  }
});
