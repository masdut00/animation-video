import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { poseAt } from '../engines/animation/src/rig/pose.js';
import { loadCatalog } from '../library/catalog.mjs';
import { renderEpisode } from '../mcp/lib/render.mjs';
import { validateStoryboard } from '../mcp/lib/storyboard.mjs';
import { buildTimeline } from '../mcp/lib/timeline.mjs';

const AKAR = fileURLToPath(new URL('../', import.meta.url));
const baca = (path) => JSON.parse(readFileSync(join(AKAR, path), 'utf8'));
const contoh = baca('tests/fixtures/episode-contoh.json'), RUMAH = baca('library/sets/rumah.json');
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
