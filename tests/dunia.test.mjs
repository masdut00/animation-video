import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { keRangka, poseAt } from '../engines/animation/src/rig/pose.js';
import { kendarai, pemainPada, project, shotCamera, tapak } from '../engines/animation/src/stage/camera.js';
import { teduh } from '../engines/animation/src/stage/langit.js';
import { loadCatalog } from '../library/catalog.mjs';
import { tempatTokoh, terlintas } from '../mcp/lib/benda.mjs';
import { renderEpisode } from '../mcp/lib/render.mjs';
import { validateStoryboard } from '../mcp/lib/storyboard.mjs';
import { buildTimeline } from '../mcp/lib/timeline.mjs';

const AKAR = fileURLToPath(new URL('../', import.meta.url));
const baca = (path) => JSON.parse(readFileSync(join(AKAR, path), 'utf8'));
const contoh = baca('tests/fixtures/episode-contoh.json'), RUMAH = baca('library/sets/rumah.json');
const looks = Object.fromEntries(['bimo', 'raka', 'nek-ipah'].map((k) => [k, baca(`library/characters/${k}.json`)]));
const katalog = loadCatalog(), { latar, dunia, properti } = katalog;
mkdirSync(join(AKAR, 'build'), { recursive: true });
const sementara = mkdtempSync(join(AKAR, 'build', 'uji-dunia-')), hasil = mkdtempSync(join(tmpdir(), 'dunia-'));
after(() => [sementara, hasil].forEach((dir) => rmSync(dir, { recursive: true })));

// adegan kedua hanya mengisi durasi minimal
const susun = (idLatar, { benda, pemain = [{ karakter: 'bimo', posisi: 'kiri' }], shot = [{ kamera: 'lebar', durasi: 3 }], ...lain } = {}) =>
  buildTimeline({ episode: 1, judul: 'x', latar_default: idLatar, akhir: { jenis: 'tuntas' }, adegan: [{ id: 'a', benda, pemain, shot, ...lain }, { id: 'b', pemain, shot: [{ kamera: 'lebar', durasi: 60 }] }] }, new Map(), katalog);
const bendaDi = (...arg) => susun(...arg).shots[0].benda ?? [];
const tolak = (benda, lokasi, teks, ubah = () => {}) => {
  const sb = structuredClone(contoh);
  sb.adegan[0].benda = benda;
  ubah(sb.adegan[0]);
  const { kesalahan } = validateStoryboard(sb, katalog, { episodeTerakhir: false });
  assert.ok(kesalahan.some((k) => k.lokasi === lokasi && teks.test(k.pesan)), `${lokasi} ${teks}: ${JSON.stringify(kesalahan)}`);
};

test('setiap tempat menunjuk latar yang ada', () => {
  assert.deepEqual([...dunia.values()].map((d) => d.latar).sort(), [...latar.keys()].sort());
  for (const d of dunia.values()) {
    assert.ok(d.nama && /^[a-z]+(-[a-z]+)*$/.test(d.pemilik), d.id);
    for (const t of d.tetangga) assert.ok(t !== d.id && dunia.get(t)?.tetangga.includes(d.id), `${d.id} dan ${t} harus saling bertetangga`);
    assert.deepEqual([...d.barangTetap].sort(), Object.keys(latar.get(d.latar).barang ?? {}).sort(), `barang tetap ${d.id} tanpa tempat di latarnya`);
    for (const b of d.barangTetap) assert.ok(properti.has(b), `${d.id}: ${b}`);
  }
});

// Menjalankan komponen latar tanpa peramban dan mencatat semua elemen yang dibuatnya.
const { build } = createRequire(import.meta.resolve('@remotion/bundler'))('esbuild');
await build({ entryPoints: [join(AKAR, 'library/sets/index.js')], outfile: join(sementara, 'latar.mjs'), bundle: true, format: 'esm', packages: 'external', jsx: 'transform', logLevel: 'error' });
await build({ entryPoints: [join(AKAR, 'engines/animation/src/rig/Character.jsx')], outfile: join(sementara, 'tokoh.mjs'), bundle: true, format: 'esm', packages: 'external', jsx: 'transform', logLevel: 'error' });
const kosong = () => new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : kosong()), set: () => true, apply: () => kosong() });
globalThis.document = { createElement: () => ({ getContext: kosong }), createElementNS: kosong };
const { default: LATAR } = await import(pathToFileURL(join(sementara, 'latar.mjs')).href);
delete globalThis.document;
function isi(id, suasana) {
  const elemen = [], { createElement } = React;
  globalThis.document = { createElement: () => ({ getContext: kosong }) };
  React.createElement = (jenis, props, ...anak) => { elemen.push({ jenis, ...props }); return typeof jenis === 'string' ? createElement(React.Fragment, { key: props?.key }, ...anak) : createElement(jenis, props, ...anak); };
  try {
    const { Belakang, Depan, Cahaya } = LATAR[id];
    for (const Bagian of [Belakang, Depan, Cahaya]) if (Bagian) renderToStaticMarkup(createElement(Bagian, { t: 1, suasana }));
  } finally { React.createElement = createElement; delete globalThis.document; }
  return elemen;
}
const warna = (id) => new Set(isi(id, latar.get(id).suasana[0]).flatMap((e) => [e.material?.color && `#${e.material.color.getHexString()}`, e.color, e.c]));

test('latar luar yang bertetangga memakai warna rumah yang sama', () => {
  const diluar = (id) => latar.get(dunia.get(id).latar).luar !== false && id !== 'ruang-tamu';
  for (const [pemilik, { luar, dalam }] of [['nek-ipah', RUMAH['nek-ipah']], ['bapak', RUMAH.keluarga]]) {
    const punya = [...dunia.values()].filter((d) => d.pemilik === pemilik), teras = punya.filter((d) => diluar(d.id));
    assert.equal(teras.length, 1);
    for (const id of [teras[0].id, ...teras[0].tetangga.filter(diluar)]) {
      const ada = warna(dunia.get(id).latar);
      for (const c of [luar.dinding, luar.atap, luar.tirai, ...luar.warnaPintu]) assert.ok(ada.has(c), `${id} tidak memakai ${c} milik ${pemilik}`);
    }
    for (const d of punya.filter((x) => !diluar(x.id))) assert.ok(warna(d.latar).has(dalam.dinding), `dinding ${d.id}`);
  }
});

test('setiap latar baru mengikuti kontrak cuaca: luar, lantai, genangan, atap, dan jendela', () => {
  for (const [id, m] of latar) {
    if (m.luar === undefined) continue;
    for (const s of m.suasana) assert.ok(isi(id, s).some((e) => e.name === 'lantai'), `${id} ${s} tanpa lantai`);
    assert.ok(m.luar ? m.cuaca.genangan.length : m.cuaca.jendela.length, id);
    for (const [bagian, kunci] of [['genangan', ['x', 'z', 'r']], ['atap', ['x1', 'x2', 'y', 'z']], ['jendela', ['x', 'y', 'z', 'lebar', 'tinggi']]]) {
      for (const b of m.cuaca[bagian] ?? []) assert.ok(kunci.every((k) => Number.isFinite(b[k])), `${id} ${bagian}`);
    }
  }
});

test('barang tetap selalu tampil walau storyboard tidak menyebutnya', () => {
  for (const d of dunia.values()) {
    const ada = bendaDi(d.latar);
    assert.deepEqual(ada.map((b) => b.properti), d.barangTetap);
    for (const b of ada) assert.ok([b.x, b.y, b.z, b.putar].every(Number.isFinite), `${d.id} ${b.properti}`);
  }
  // yang disebut storyboard pindah ke posisi itu, tidak menjadi dua
  const kursi = bendaDi('warung', { benda: [{ properti: 'kursi', posisi: 'kanan' }] }).filter((b) => b.properti === 'kursi');
  assert.equal(kursi.length, 1);
  assert.equal(kursi[0].x, latar.get('warung').titik.kanan.x);
  // semua shot, juga setelah barangnya dipegang
  const { shots } = susun('pos-ronda', { shot: [{ kamera: 'lebar', durasi: 2 }, { kamera: 'detail:senter', durasi: 2, aksi: [{ karakter: 'bimo', properti: 'senter' }] }] });
  for (const s of shots.filter((q) => q.adegan === 'a')) assert.deepEqual(s.benda.map((b) => b.properti), dunia.get('pos-ronda').barangTetap);
});

test('benda besar ditaruh di titik yang benar, dengan pesan yang bisa diikuti', () => {
  tolak([{ properti: 'moto', posisi: 'tengah' }], 'adegan[0].benda[0].properti', /Maksudmu "motor"\?/);
  tolak([{ properti: 'motor', posisi: 'tenga' }], 'adegan[0].benda[0].posisi', /Maksudmu "tengah"\?/);
  tolak([{ properti: 'payung', posisi: 'tengah' }], 'adegan[0].benda[0].properti', /benda kecil.*motor/);
  tolak([{ properti: 'motor', posisi: 'tiang' }], 'adegan[0].benda[0].posisi', /bukan tempat menaruh benda/);
  tolak([{ properti: 'motor', posisi: 'tengah' }, { properti: 'kursi', posisi: 'tengah' }], 'adegan[0].benda[1].posisi', /sudah dipakai "motor"/);
  tolak([{ properti: 'kursi', posisi: 'tengah' }, { properti: 'kursi', posisi: 'kanan' }], 'adegan[0].benda[1].properti', /sudah ditaruh/);
  tolak([{ properti: 'mobil', posisi: 'tengah' }], 'adegan[0].benda[0].properti', /tidak muat di latar "dapur"/, (a) => { a.latar = 'dapur'; });
  tolak([], 'adegan[0].shot[0].aksi[0].properti', /terlalu besar untuk dipegang/, (a) => { a.shot[0].aksi = [{ karakter: a.pemain[0].karakter, properti: 'motor' }]; });
  tolak([], 'adegan[0].shot[0].kamera', /terlalu besar untuk kamera/, (a) => { a.shot[0].kamera = 'detail:mobil'; });
  for (const [id, p] of properti) {
    assert.ok(!p.besar || (p.ukuran.panjang > 0 && p.ukuran.lebar > 0 && Number.isFinite(p.putar)), id);
    for (const l of p.latar ?? []) assert.ok(latar.has(l), `${id} ${l}`);
  }
});

test('tokoh duduk tepat di kursi dan motor yang ditaruh, dan menghadap arah motornya', () => {
  const look = baca('library/characters/bimo.json');
  for (const [benda, posisi] of [['kursi', 'kanan'], ['motor', 'tengah'], ['motor', 'kanan'], ['sepeda', 'kiri']]) {
    const tl = susun('gang-siang', { benda: [{ properti: benda, posisi }], pemain: [{ karakter: 'bimo', posisi: 'tengah' }], shot: [{ kamera: 'lebar', durasi: 6, aksi: [{ karakter: 'bimo', gerakan: 'jalan', ke: posisi }, { karakter: 'bimo', gerakan: 'duduk', pada: 'akhir' }] }, { kamera: 'lebar', durasi: 3 }] });
    const b = tl.shots[0].benda.find((q) => q.properti === benda), { duduk, menyamping } = properti.get(benda), p = poseAt(tl, 'bimo', 8.5, look);
    assert.ok(Math.abs(Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(duduk.x, duduk.z)) < 1e-6, benda);
    // sudah setinggi dudukan itu di shot kedatangannya, dan masih 1.4 selagi berjalan
    assert.deepEqual([0.1, 5.9, 8.5].map((t) => poseAt(tl, 'bimo', t, look).dudukan), [benda === 'motor' && posisi === 'tengah' ? duduk.y : 1.4, duduk.y, duduk.y], `${benda} ${posisi}`);
    if (menyamping) for (const t of [5.9, 8.5]) assert.equal(poseAt(tl, 'bimo', t, look).hadap, posisi === 'kanan' ? -1 : 1, `${benda} ${posisi} ${t}`);
  }
});

// kamera dan pemain dari detik ke-3 satu adegan dengan pemain di posisi itu
function gambar(id, posisi, { benda, kamera = 'lebar', gerakan } = {}) {
  const pemain = posisi.map((p, i) => ({ karakter: Object.keys(looks)[i], posisi: p }));
  const tl = susun(id, { benda, pemain, shot: [{ kamera, durasi: 6, aksi: pemain.map((p) => ({ karakter: p.karakter, gerakan: gerakan ?? (latar.get(id).titik[p.posisi].dudukan ? 'duduk' : 'diam') })) }] });
  const orang = pemainPada(tl, 3, looks);
  return { orang, benda: tl.shots[0].benda ?? [], cam: shotCamera(tl.shots[0], 0.5, orang, latar.get(id)) };
}

test('motor, sepeda, dan tas milik rumah itu terlihat di kamera lebar dan tidak menghalangi jalan', () => {
  for (const [id, barang, susunan] of [
    ['teras-rumah', 'sepeda', [['kiri'], ['tengah'], ['kanan'], ['kiri', 'kanan'], ['kursi-kiri', 'kursi-kanan'], ['kursi-kiri', 'kursi-kanan', 'kanan']]],
    ['teras-keluarga', 'motor', [['kiri'], ['tengah'], ['kanan'], ['kiri', 'kanan'], ['kursi-kiri', 'kursi-kanan'], ['kursi-kiri', 'kursi-kanan', 'kanan']]],
    ['kamar-keluarga', 'tas', [['tengah'], ['kanan'], ['kiri', 'kanan'], ['kasur-kiri', 'kasur-kanan'], ['kasur-kiri', 'kasur-kanan', 'kanan']]],
  ]) for (const posisi of susunan) {
    const { orang, benda, cam } = gambar(id, posisi), b = benda.find((q) => q.properti === barang);
    const xs = tapak({ ...b, ukuran: b.ukuran ?? { panjang: 1.3, lebar: 0.8 } }).map((q) => project(cam, q.x, q.z).x), [a, z] = [Math.min(...xs), Math.max(...xs)];
    const badan = orang.filter((p) => p.pose.z > b.z).map((p) => { const o = project(cam, p.pose.x, p.pose.z); return [o.x - 75 * o.s, o.x + 75 * o.s]; });
    const terlihat = Array.from({ length: 100 }, (_, i) => a + ((z - a) * (i + 0.5)) / 100).filter((x) => x > 0 && x < 1080 && !badan.some(([m, n]) => x > m && x < n)).length;
    assert.ok(terlihat >= 35, `${barang} di ${id} hanya terlihat ${terlihat}% saat pemain di ${posisi}`);
  }
  for (const d of dunia.values()) {
    const set = latar.get(d.latar), nama = Object.keys(set.titik);
    for (const b of bendaDi(d.latar).filter((q) => q.ukuran)) for (const m of nama) for (const n of nama) {
      const [p, q] = [m, n].map((i) => tempatTokoh(i, set, [], properti)), rute = [p, p.lewat, q.lewat, q].filter(Boolean);
      assert.ok(!rute.slice(1).some((v, i) => terlintas(b, rute[i], v)), `${d.id}: ${b.properti} menghalangi ${m} ke ${n}`);
    }
  }
});

test('benda yang diminta storyboard termuat utuh di kamera lebar, rendah, dan atas', () => {
  for (const id of ['gang-siang', 'jalan-kampung']) for (const properti of ['motor', 'sepeda', 'mobil', 'kursi']) for (const taruh of ['kiri', 'tengah', 'kanan']) {
    if (!(katalog.properti.get(properti).posisi ?? [taruh]).includes(taruh)) continue;
    for (const posisi of [['kiri'], ['kanan'], ['kiri', 'kanan']]) for (const kamera of ['lebar', 'rendah', 'atas']) {
      const { benda, cam } = gambar(id, posisi, { benda: [{ properti, posisi: taruh }], kamera });
      for (const q of tapak(benda.find((b) => b.posisi)).map((p) => project(cam, p.x, p.z))) assert.ok(q.x > 40 && q.x < 1040 && q.y < 1440, `${id} ${kamera}: ${properti} di ${taruh}, pemain ${posisi}: ${q.x.toFixed()}, ${q.y.toFixed()}`);
    }
  }
});

test('tokoh yang menutupi, menembus, atau berjalan menembus benda ditolak dengan saran posisi kosong', () => {
  const adegan = (idLatar, pemain, shot) => (a) => { a.latar = idLatar; a.pemain = pemain.map(([karakter, posisi]) => ({ karakter, posisi })); a.shot = shot; };
  const diam = [{ kamera: 'lebar', durasi: 3 }], jalan = (ke) => [{ kamera: 'lebar', durasi: 3, aksi: [{ karakter: 'bimo', gerakan: 'jalan', ke }] }];
  const motor = [{ properti: 'motor', posisi: 'kiri' }];
  tolak(motor, 'adegan[0].pemain[0].posisi', /"motor" di posisi "kiri" menutupi "bimo" di posisi "kursi-kiri"\. Sebaiknya pindahkan "bimo" ke posisi yang kosong: tengah/, adegan('teras-rumah', [['bimo', 'kursi-kiri']], diam));
  tolak(motor, 'adegan[0].pemain[0].posisi', /"bimo" berdiri menembus "motor".*"naik-motor" di shot ini, atau pindahkan "bimo" ke posisi yang kosong: kanan, tengah/, adegan('gang-siang', [['bimo', 'kiri']], diam));
  tolak([{ properti: 'motor', posisi: 'tengah' }], 'adegan[0].shot[0].aksi[0].ke', /"bimo" berjalan menembus "motor" di posisi "tengah"/, adegan('gang-siang', [['bimo', 'kiri']], jalan('kanan')));
  tolak([{ properti: 'mobil', posisi: 'kanan' }], 'adegan[0].benda[0].posisi', /"mobil" tidak muat di posisi "kanan"\. Pilihan: tengah\./, adegan('gang-siang', [['bimo', 'kiri']], diam));
  // turun dari motor tanpa pindah berarti berdiri di dalamnya
  const naik = { karakter: 'bimo', gerakan: 'naik-motor' }, lolos = (benda, ubah) => {
    const sb = structuredClone(contoh); sb.adegan[0].benda = benda; ubah(sb.adegan[0]);
    return validateStoryboard(sb, katalog, { episodeTerakhir: false }).kesalahan.filter((k) => k.lokasi.startsWith('adegan[0]') && /menembus|menutupi|menabrak/.test(k.pesan));
  };
  assert.equal(lolos(motor, adegan('gang-siang', [['bimo', 'kiri']], [{ kamera: 'lebar', durasi: 3, aksi: [naik] }, { kamera: 'lebar', durasi: 3, aksi: [{ karakter: 'bimo', gerakan: 'berdiri' }] }])).length, 1);
  assert.deepEqual(lolos(motor, adegan('gang-siang', [['bimo', 'kiri'], ['raka', 'kanan']], [{ kamera: 'lebar', durasi: 3, aksi: [naik] }, { kamera: 'lebar', durasi: 3 }])), []);
  assert.deepEqual(lolos(motor, adegan('gang-siang', [['bimo', 'tengah']], [{ kamera: 'lebar', durasi: 3, aksi: [{ karakter: 'bimo', gerakan: 'jalan', ke: 'kiri' }, { ...naik, pada: 'akhir' }] }])), []);
  // mobil diparkir di belakang titiknya, jadi berdiri dan lewat di depannya boleh
  assert.deepEqual(lolos([{ properti: 'mobil', posisi: 'tengah' }], adegan('gang-siang', [['bimo', 'kiri']], jalan('kanan'))), []);
  // saran untuk memeluk penunggang tidak menyuruhnya berdiri di dalam motor atau pergi ke tempat motor
  const peluk = [{ kamera: 'lebar', durasi: 3, aksi: [naik] }, { kamera: 'lebar', durasi: 3, aksi: [{ karakter: 'raka', gerakan: 'memeluk' }] }], diGang = (posisi, shot) => adegan('gang-siang', [['bimo', 'kiri'], ['raka', posisi]], shot);
  tolak(motor, 'adegan[0].shot[1].aksi[0].gerakan', /Jalankan "bimo" dulu ke posisi "tengah", lalu/, diGang('kanan', peluk));
  tolak(motor, 'adegan[0].shot[1].aksi[0].gerakan', /"bimo" masih dalam gerakan "naik-motor"\. Jalankan "bimo" dulu ke posisi "kanan", lalu/, diGang('tengah', peluk));
  assert.deepEqual(lolos(motor, diGang('tengah', peluk)), []);
  tolak([{ properti: 'motor', posisi: 'tengah' }], 'adegan[0].shot[0].aksi[0].gerakan', /Tidak ada dua posisi bersebelahan yang kosong dan bisa dicapai\. Taruh bendanya/, diGang('kanan', [{ kamera: 'lebar', durasi: 3, aksi: [{ karakter: 'raka', gerakan: 'memeluk' }] }]));
  for (const id of latar.keys()) assert.deepEqual(lolos(undefined, adegan(id, [['bimo', 'kiri']], jalan('kanan'))), [], id);
});

// kesalahan satu adegan; shot = [[karakter, gerakan, ke, pada], ...] per shot
const periksa = (latar, pemain, shot, benda) => {
  const sb = structuredClone(contoh);
  sb.adegan[0] = { id: 'a01', latar, benda, pemain: pemain.map(([karakter, posisi]) => ({ karakter, posisi })), shot: shot.map((s) => ({ kamera: 'lebar', durasi: 6, aksi: s.map(([karakter, gerakan, ke, pada]) => ({ karakter, gerakan, ke, pada })) })) };
  return validateStoryboard(sb, katalog, { episodeTerakhir: false }).kesalahan.filter((k) => k.lokasi.startsWith('adegan[0]'));
};
const titikDi = (id) => Object.keys(latar.get(id).titik);

test('naik-motor butuh motor atau sepeda di posisi itu, dan benda yang disarankan langsung diterima', () => {
  const naik = [[['bimo', 'naik-motor']]];
  for (const id of latar.keys()) for (const p of titikDi(id)) {
    const [k, ...lain] = periksa(id, [['bimo', p]], naik);
    assert.equal(k?.lokasi, 'adegan[0].shot[0].aksi[0].gerakan', `${id} ${p}`);
    assert.deepEqual(lain, []);
    const benda = k.pesan.match(/\{.*?\}/)?.[0], pindah = k.pesan.match(/pindahkan "bimo" ke posisi "([^"]+)"/i)?.[1];
    assert.equal(!!benda, properti.get('motor').latar.includes(id), k.pesan);
    if (benda) assert.deepEqual(periksa(id, [['bimo', pindah ?? p]], naik, [JSON.parse(benda)]), [], k.pesan);
    assert.equal(/selalu ada di latar ini hanya pajangan/.test(k.pesan), id.startsWith('teras'), k.pesan);
  }
  // kendaraannya ada di posisi lain, dan naik sesudah berjalan ke sana diterima
  const [k] = periksa('gang-siang', [['bimo', 'kiri']], naik, [{ properti: 'motor', posisi: 'kanan' }]);
  assert.match(k.pesan, /Pindahkan "bimo" ke posisi "kanan", tempat "motor" berada, atau tambahkan \{"properti":"sepeda","posisi":"kiri"\}/);
  assert.deepEqual(periksa('gang-siang', [['bimo', 'kiri']], [[['bimo', 'jalan', 'kanan'], ['bimo', 'naik-motor', undefined, 'akhir']]], [{ properti: 'motor', posisi: 'kanan' }]), []);
  // turun lalu pergi di shot yang sama tidak menyembunyikan kesalahannya
  assert.equal(periksa('gang-siang', [['bimo', 'kiri']], [[['bimo', 'naik-motor'], ['bimo', 'jalan', 'kanan']]]).length, 1);
});

test('duduk di kursi yang ditaruh lalu berdiri diterima', () => {
  assert.deepEqual(periksa('gang-siang', [['bimo', 'kiri'], ['raka', 'kanan']], [[['bimo', 'duduk']], [['bimo', 'berdiri']], [['bimo', 'bicara']]], [{ properti: 'kursi', posisi: 'kiri' }]), []);
});

test('saran untuk memeluk dan saran posisi kosong tidak ditolak lagi saat diikuti', () => {
  let berdua = 0, kosong = 0;
  for (const id of latar.keys()) for (const benda of [undefined, ...['kiri', 'tengah', 'kanan'].map((posisi) => [{ properti: 'motor', posisi }])]) {
    if (benda && !properti.get('motor').latar.includes(id)) continue;
    const semua = titikDi(id);
    for (const p of semua) for (const q of semua) for (const r of [undefined, ...semua]) {
      const pemain = [['bimo', p], ['raka', q], ...(r ? [['nek-ipah', r]] : [])], awal = periksa(id, pemain, [[]], benda);
      if (awal.length) continue;
      const jauh = periksa(id, pemain, [[['bimo', 'memeluk']]], benda)[0]?.pesan ?? '', m = jauh.match(/Jalankan "([^"]+)" ke posisi "([^"]+)" dan "([^"]+)" ke posisi "([^"]+)"/);
      if (m) {
        berdua++;
        assert.deepEqual(periksa(id, pemain, [[[m[1], 'jalan', m[2]], [m[3], 'jalan', m[4]]], [[m[1], 'memeluk']]], benda), [], `${id} ${JSON.stringify(benda)} ${pemain}: ${jauh}`);
      }
      for (const { pesan } of periksa(id, pemain, [[['bimo', 'jalan', q]]], benda)) for (const ke of pesan.match(/posisi yang kosong: ([^.]*)\./)?.[1].split(', ') ?? []) {
        kosong++;
        assert.deepEqual(periksa(id, pemain, [[['bimo', 'jalan', ke]]], benda), [], `${id} ${JSON.stringify(benda)} ${pemain}: ${pesan}`);
      }
    }
  }
  assert.ok(berdua > 20 && kosong > 100, `${berdua} ${kosong}`);
});

test('tokoh dan udara di bawah atap tidak kena hujan, dan pantulan tokoh juga digambar ulang tiap frame', async () => {
  assert.deepEqual([[0, 0.9], [0, 1.1], [-7, 0], [0, -20], [0, -3, 12]].map(([x, z, y]) => teduh(latar.get('teras-rumah').cuaca.atap, x, z, y)), [true, false, false, false, false]);
  const tiruan = { name: 'tiruan', setup: (b) => {
    b.onResolve({ filter: /^(remotion|@remotion\/three)$/ }, ({ path }) => ({ path, namespace: 'tiruan' }));
    b.onLoad({ filter: /.*/, namespace: 'tiruan' }, () => ({ loader: 'js', contents: "import React from 'react'; export const AbsoluteFill = (p) => React.createElement('div', p), ThreeCanvas = () => null, useCurrentFrame = () => 3, staticFile = String;", resolveDir: AKAR }));
  } };
  await build({ entryPoints: [join(AKAR, 'engines/animation/src/stage/Stage.jsx')], outfile: join(sementara, 'panggung.mjs'), bundle: true, format: 'esm', packages: 'external', plugins: [tiruan], jsx: 'transform', logLevel: 'error' });
  globalThis.document = { createElement: () => ({ getContext: kosong }) };
  const { Stage } = await import(pathToFileURL(join(sementara, 'panggung.mjs')).href);
  // 3.5 = tebal garis percikan di kepala
  const gambarHujan = (id, posisi, t, shot = {}, ke) => {
    const pemain = posisi.map((p, i) => ({ karakter: Object.keys(looks)[i], posisi: p }));
    const tl = susun(id, { pemain, cuaca: 'hujan', shot: [{ kamera: 'lebar', durasi: 6, ...shot, aksi: ke ? [{ karakter: 'bimo', gerakan: 'jalan', ke }] : [] }] }), orang = pemainPada(tl, t, looks);
    const html = renderToStaticMarkup(React.createElement(Stage, { shot: tl.shots[0], cam: shotCamera(tl.shots[0], t / 6, orang, latar.get(id)), t, pemain: orang }));
    return [html.match(/stroke-width="3.5"/g)?.length ?? 0, html.match(/fill-opacity="0.00004"/g)?.length ?? 0];
  };
  for (const [id, posisi, basah, shot] of [
    ['teras-rumah', ['kiri', 'kursi-kanan'], 0], ['teras-keluarga', ['kiri', 'kanan'], 0, { kamera: 'berdua' }], ['teras-rumah', ['kiri', 'kanan'], 0, { kamera: 'bahu:bimo' }],
    ['warung', ['balik-meja', 'kiri'], 1], ['pos-ronda', ['bale-kiri', 'kanan'], 1], ['gang-siang', ['kiri', 'kanan'], 2],
  ]) assert.equal(gambarHujan(id, posisi, 2, shot)[0], basah, `${id} ${posisi} ${shot?.kamera}`);
  assert.deepEqual([0.1, 5.9].map((t) => gambarHujan('warung', ['balik-meja'], t, {}, 'kiri')[0]), [0, 1]);
  assert.equal(gambarHujan('gang-siang', ['kiri', 'kanan'], 2)[1], 4);
  delete globalThis.document;
});

test('penunggang memegang setang dan kaki dekatnya digambar di depan kendaraan, untuk semua badan dan arah', async () => {
  const { Character } = await import(pathToFileURL(join(sementara, 'tokoh.mjs')).href), jalur = (html) => html.match(/<(path|circle|rect|ellipse|line|polyline)/g)?.length ?? 0;
  for (const benda of ['motor', 'sepeda']) for (const posisi of ['kiri', 'kanan']) for (const [i, o] of Object.keys(looks).entries()) {
    const { orang, benda: ada, cam } = gambar('gang-siang', [...Array(i).fill('tengah'), posisi], { benda: [{ properti: benda, posisi }], gerakan: 'naik-motor' });
    const p = orang[i], b = ada.find((q) => q.properti === benda), { pegangan, pijakan } = properti.get(benda), pose = kendarai(cam, p, b, pegangan, pijakan);
    const kaki = project(cam, p.pose.x, p.pose.z), dekat = p.pose.hadap > 0 ? 'R' : 'L', [s, c] = [Math.sin(b.putar), Math.cos(b.putar)];
    const setang = pegangan.map(([x, y, z]) => ({ z: b.z + z * c - x * s, q: project(cam, b.x + x * c + z * s, b.z + z * c - x * s, y) })).sort((m, n) => n.z - m.z)[0].q;
    const t = keRangka(p.look, pose, pose[`tangan${dekat}`]);
    assert.ok(Math.hypot(kaki.x + t.x * kaki.s - setang.x, kaki.y + t.y * kaki.s - setang.y) < 5 * kaki.s, `${o} ${benda} ${posisi}`);
    assert.equal(p.pose.hadap, posisi === 'kanan' ? -1 : 1);
    const [utuh, jauh, sisanya] = [undefined, 'jauh', 'dekat'].map((bagian) => jalur(renderToStaticMarkup(React.createElement('svg', null, React.createElement(Character, { look: p.look, pose, bagian })))));
    assert.ok(jauh > 0 && jauh < sisanya && Math.abs(utuh - jauh - sisanya) <= 2, `${o} ${utuh} ${jauh} ${sisanya}`);
  }
});

test('setiap latar lolos semua kamera dan cuaca tanpa error', async () => {
  // daftar cuaca ada setelah stage/langit.js bergabung; adegan tanpa cuaca tetap diuji
  const { CUACA = {} } = await import('../engines/animation/src/stage/langit.js').catch((e) => { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return {}; });
  const cuaca = [undefined, ...Object.keys(CUACA)], shots = [], aksi = [];
  const sasaran = { dekat: 'bimo', 'sangat-dekat': 'raka', bahu: 'raka', detail: 'dompet' };
  for (const [id, m] of latar) {
    const belakang = Object.keys(m.titik).filter((n) => m.titik[n].lapisan === 'belakang-benda');
    [...katalog.kamera.keys()].forEach((k, i) => {
      const tl = susun(id, {
        suasana: m.suasana[i % m.suasana.length], ...(cuaca[i % cuaca.length] && { cuaca: cuaca[i % cuaca.length] }),
        pemain: [{ karakter: 'bimo', posisi: belakang[i % belakang.length] }, { karakter: 'raka', posisi: 'kanan' }], benda: [{ properti: 'kursi', posisi: 'tengah' }],
        shot: [{ kamera: sasaran[k] ? `${k}:${sasaran[k]}` : k, durasi: 1, aksi: [{ karakter: 'raka', properti: [...properti.keys()].filter((q) => !properti.get(q).besar)[i] }] }],
      });
      const n = shots.length, adegan = `${id} ${k}`;
      shots.push({ ...tl.shots[0], adegan, dari: n / 30, sampai: (n + 1) / 30 });
      aksi.push(...tl.aksi.map((a) => ({ ...a, t: n / 30 })));
    });
  }
  const dasar = susun('gang-siang');
  const { detik } = await renderEpisode({ timeline: { ...dasar, shots, aksi, frames: shots.length }, mediaDir: hasil, out: join(hasil, 'dunia.mp4'), mutu: 'preview' });
  assert.equal(detik, (latar.size * katalog.kamera.size) / 30);
});
