import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Semua dikerjakan pada salinan repo, jadi library/ yang asli tidak pernah disentuh.
// Salinannya di build/ supaya node_modules tetap ditemukan.
const AKAR = fileURLToPath(new URL('../', import.meta.url));
mkdirSync(join(AKAR, 'build'), { recursive: true });
const salinan = mkdtempSync(join(AKAR, 'build', 'aset-'));
for (const f of ['package.json', 'package-lock.json', 'engines/animation', 'engines/audio/voice_engine/emotion_controller.py', 'library', 'mcp/lib']) {
  cpSync(join(AKAR, f), join(salinan, f), { recursive: true, filter: (dari) => basename(dari) !== 'drafts' });
}
after(() => rmSync(salinan, { recursive: true, force: true, maxRetries: 5 }));

const muat = (path) => import(pathToFileURL(join(salinan, path)).href);
const { submitAsset, approveAsset } = await muat('mcp/lib/assets.mjs');
const { loadCatalog } = await muat('library/catalog.mjs');
const { validateStoryboard } = await muat('mcp/lib/storyboard.mjs');

const lib = (path) => join(salinan, 'library', path);
const baca = (path) => readFileSync(lib(path), 'utf8');
const draf = (jenisDir, id, files) => {
  mkdirSync(lib(`drafts/${jenisDir}/${id}`), { recursive: true });
  for (const [nama, isi] of Object.entries(files)) writeFileSync(lib(`drafts/${jenisDir}/${id}/${nama}`), typeof isi === 'string' ? isi : JSON.stringify(isi));
};
const pesan = (hasil) => hasil.kesalahan.map((k) => `${k.lokasi} ${k.pesan}`).join('\n');
const lolos = async (arg) => {
  const hasil = await submitAsset(arg);
  assert.equal(hasil.ok, true, pesan(hasil));
  return hasil;
};
// lebar dan tinggi dari kepala PNG
const ukuran = (path) => { const b = readFileSync(path); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const PARTS = '../../../engines/animation/src/stage/parts.jsx';
const LATAR = `import React from 'react';
import { Kotak } from '${PARTS}';

export const SUASANA = {
  siang: { cahaya: { warna: '#fff1dc', kuat: 0.2 }, kabut: ['#f1dcc0', 60, 220], tebal: '#efe4d2' },
};
export const Cahaya = () => <><hemisphereLight args={['#fff8ee', '#806050', 1.6]} /><directionalLight position={[-6, 14, 12]} intensity={1.6} castShadow /></>;
export const Belakang = () => (
  <group>
    <color attach="background" args={['#8fd0f0']} />
    <Kotak s={[80, 1, 80]} c="#b98d62" position={[0, -0.5, 0]} />
    <Kotak s={[30, 12, 1]} c="#e8c896" position={[0, 6, -6]} />
    <Kotak s={[2.4, 4, 1.4]} c="#2f8f7a" position={[-7.2, 2, -0.2]} />
  </group>
);
export const Depan = () => <Kotak s={[2.4, 4, 1.4]} c="#2f8f7a" position={[-7.2, 2, -0.2]} />;
`;
const META_LATAR = {
  keterangan: 'Halaman sederhana dengan lemari untuk bersembunyi.', suasana: ['siang'], luar: true,
  titik: {
    kiri: { x: -3, z: 0.1, lapisan: 'tengah' }, kanan: { x: 3.6, z: 0.2, lapisan: 'tengah' },
    tengah: { x: 0.3, z: 0.1, lapisan: 'tengah' }, lemari: { x: -7.2, z: -1.6, lapisan: 'belakang-benda' },
  },
  permukaan: { x: -1.2, y: 0, z: 1.8 },
};
const RAKA = JSON.parse(readFileSync(join(AKAR, 'library/characters/raka.json'), 'utf8'));
const JOKO = { ...RAKA, id: 'joko', nama: 'Joko', badan: { tinggi: 1.15, lebar: 0.9, kepala: 0.95 }, warna: { ...RAKA.warna, baju: '#c0392b', baju2: '#7d241b' } };
const LAMBAI = `export default {
  id: 'lambai',
  durasi: 1.5,
  pose: (u, { badan: b }) => ({ tanganR: [b.bahuX + 0.9 * b.lengan + 20 * Math.sin(u * 10), b.bahuY - 1.2 * b.lengan] }),
};
`;
const BENDA = `import React from 'react';
import { Kotak } from '${PARTS}';
export const Benda = () => <Kotak s={[0.8, 0.3, 0.5]} c="#3b6fd4" position={[0, 0.15, 0]} />;
export const Tangan = ({ cat }) => <rect x="-24" y="0" width="48" height="34" fill={cat('#3b6fd4')} />;
`;

test('draft dengan Math.random, Date, fetch, atau import di luar three/react/parts ditolak dengan nomor baris', async () => {
  const kode = `import React from 'react';
import fs from 'node:fs';
import { useFrame } from '@react-three/fiber';
export * from '../gang.jsx';
export const Benda = () => <group scale={Math.random()} />;
export const Tangan = () => { const d = new Date(); return fetch('x'); };
const { random } = Math;
const jam = new THREE.Clock();
const gaya = <div style={{ animation: 'x 1s' }} />;
`;
  draf('props', 'nakal', { 'index.jsx': kode, 'meta.json': { keterangan: 'x' } });
  const hasil = await submitAsset({ jenis: 'properti', id: 'nakal' });
  assert.equal(hasil.ok, false);
  assert.equal(hasil.contoh, null);
  const baris = new Set(hasil.kesalahan.map((k) => k.lokasi));
  for (const n of [2, 3, 4, 5, 6, 7, 8, 9]) assert.ok(baris.has(`index.jsx:${n}`), `baris ${n}:\n${pesan(hasil)}`);
  assert.ok(!baris.has('index.jsx:1'), pesan(hasil));
  assert.throws(() => approveAsset({ jenis: 'properti', id: 'nakal' }), /ajukan_aset/);
});

test('latar tanpa titik wajib ditolak; jenis, id, dan isi draf yang salah dijelaskan', async () => {
  const { kiri, ...titik } = META_LATAR.titik;
  delete titik.lemari;
  draf('sets', 'kurang', { 'index.jsx': LATAR, 'meta.json': { ...META_LATAR, titik } });
  const p = pesan(await submitAsset({ jenis: 'latar', id: 'kurang' }));
  assert.match(p, /Titik wajib belum ada: kiri/);
  assert.match(p, /belakang-benda/);

  for (const id of ['../props', 'Besar', 'a@2', 'index', '']) assert.match(pesan(await submitAsset({ jenis: 'latar', id })), /tidak sah/);
  assert.match(pesan(await submitAsset({ jenis: 'musik', id: 'a' })), /Pilihan: latar/);
  assert.match(pesan(await submitAsset({ jenis: 'latar', id: 'belum-ada' })), /File belum ada/);
  assert.match(pesan(await submitAsset({ jenis: 'gerakan', id: 'jalan' })), /tidak bisa diganti/);

  draf('characters', 'salah', { 'meta.json': { ...JOKO, rambut: 'botak', warna: { kulit: 'merah' } } });
  const k = pesan(await submitAsset({ jenis: 'karakter', id: 'salah' }));
  assert.match(k, /rambut/);
  assert.match(k, /warna/);
});

const gerak = (pose) => `export default { id: 'lambai', durasi: 1.5, pose: (u, { badan: b }) => { ${pose} } };\n`;
const META_LAMBAI = { durasi: 1.5, keterangan: 'Melambaikan tangan.' };
const ajukanGerak = async (kode) => {
  draf('gestures', 'lambai', { 'index.js': kode, 'meta.json': META_LAMBAI });
  const hasil = await submitAsset({ jenis: 'gerakan', id: 'lambai' });
  assert.equal(hasil.ok, false);
  return pesan(hasil);
};

test('nilai pose yang bentuknya salah ditolak dengan bentuk yang diminta', async () => {
  for (const [isi, harap] of [
    ['return { tanganR: 5 };', /"tanganR" harus 2 angka/],
    ['return { tanganL: [b.bahuX] };', /"tanganL" harus 2 angka/],
    ['return { kakiL: [0, 0] };', /"kakiL" harus 3 angka/],
    ['return { toleh: [1] };', /"toleh" harus satu angka/],
    ['return { miring: "5" };', /"miring" harus satu angka/],
  ]) assert.match(await ajukanGerak(gerak(isi)), harap);
});

test('gerakan dengan loop tanpa akhir ditolak tanpa membekukan server', async () => {
  let detak = 0;
  const jam = setInterval(() => detak++, 500);
  try {
    assert.match(await ajukanGerak(gerak('while (true) {}')), /loop tanpa akhir/);
  } finally {
    clearInterval(jam);
  }
  assert.ok(detak > 10, `detak ${detak}`);
});

test('suasana di meta.json yang tidak ada di SUASANA disebut namanya', async () => {
  draf('sets', 'suasana-beda', { 'index.jsx': LATAR, 'meta.json': { ...META_LATAR, suasana: ['siang', 'malam', 'senja'] } });
  assert.match(pesan(await submitAsset({ jenis: 'latar', id: 'suasana-beda' })), /SUASANA belum punya: malam, senja/);
});

test('draf rusak tidak mematikan katalog', async () => {
  draf('props', 'rusak', { 'index.jsx': BENDA, 'meta.json': '{' });
  assert.equal(loadCatalog({ includeDrafts: true }).properti.has('rusak'), false);
  assert.ok(loadCatalog({ includeDrafts: true }).properti.has('nakal'));
  assert.match(pesan(await submitAsset({ jenis: 'properti', id: 'rusak' })), /Bukan JSON/);
});

const naskah = (pemain) => ({
  episode: 1, judul: 'Uji', latar_default: 'gang-siang',
  adegan: [{ id: 'a01', pemain: [{ karakter: pemain, posisi: 'kiri' }], shot: [{ kamera: 'lebar', durasi: 2 }] }],
  akhir: { jenis: 'tuntas' },
});
const sah = () => validateStoryboard(naskah('joko'), loadCatalog(), { episodeTerakhir: true }).ok;

test('aset draft tidak bisa dipakai di storyboard sebelum disetujui; draf yang berubah harus diajukan lagi', async () => {
  draf('characters', 'joko', { 'meta.json': JOKO });
  assert.equal(sah(), false);
  const { contoh } = await lolos({ jenis: 'karakter', id: 'joko' });
  // berdiri dan dekat
  assert.deepEqual(ukuran(contoh), [1080, 960]);
  assert.equal(sah(), false);
  draf('characters', 'joko', { 'meta.json': { ...JOKO, nama: 'Joko Lain' } });
  assert.throws(() => approveAsset({ jenis: 'karakter', id: 'joko' }), /berubah/);

  await lolos({ jenis: 'karakter', id: 'joko' });
  // pemasangan gagal di tengah: registri latar tidak bisa ditulis
  const registri = baca('sets/index.js'), karakter = baca('characters/index.js');
  rmSync(lib('sets/index.js'));
  mkdirSync(lib('sets/index.js'));
  assert.throws(() => approveAsset({ jenis: 'karakter', id: 'joko' }), /Pustaka lama tidak berubah/);
  rmSync(lib('sets/index.js'), { recursive: true });
  writeFileSync(lib('sets/index.js'), registri);
  assert.equal(existsSync(lib('characters/joko.json')), false);
  assert.equal(baca('characters/index.js'), karakter);
  assert.ok(existsSync(lib('drafts/characters/joko/meta.json')));
  assert.equal(sah(), false);

  assert.equal(approveAsset({ jenis: 'karakter', id: 'joko' }), 'joko');
  assert.equal(sah(), true);
  assert.match(baca('characters/index.js'), /'joko'/);
  assert.equal(existsSync(lib('drafts/characters/joko')), false);
});

test('id yang sudah ada menjadi versi baru (gang-malam@2) dan versi lama tidak berubah', async () => {
  const lama = () => readdirSync(lib('sets/gang-malam')).map((f) => baca(`sets/gang-malam/${f}`));
  const sebelum = lama();
  draf('sets', 'gang-malam', { 'index.jsx': LATAR, 'meta.json': META_LATAR });
  const { contoh } = await lolos({ jenis: 'latar', id: 'gang-malam' });
  // lebar, dekat, dan di balik benda
  assert.deepEqual(ukuran(contoh), [1620, 960]);
  assert.equal(approveAsset({ jenis: 'latar', id: 'gang-malam' }), 'gang-malam@2');
  assert.deepEqual(lama(), sebelum);
  assert.equal(loadCatalog().latar.get('gang-malam@2').keterangan, META_LATAR.keterangan);
  assert.match(baca('sets/index.js'), /'gang-malam@2'/);
});

test('gerakan baru diuji, digambar beberapa saat, lalu masuk gerakan.json dan registri', async () => {
  draf('gestures', 'lambai', { 'index.js': LAMBAI.replace('0.9 * b.lengan', '9 * b.lengan'), 'meta.json': { durasi: 1.5, keterangan: 'Melambaikan tangan.' } });
  assert.match(pesan(await submitAsset({ jenis: 'gerakan', id: 'lambai' })), /di luar jangkauan/);

  // console.log di draf tidak boleh mengacaukan pemeriksaan
  draf('gestures', 'lambai', { 'index.js': LAMBAI.replace('pose: (u, { badan: b }) => (', 'pose: (u, { badan: b }) => console.log(u) || ('), 'meta.json': META_LAMBAI });
  const { contoh } = await lolos({ jenis: 'gerakan', id: 'lambai' });
  assert.deepEqual(ukuran(contoh), [2160, 960]);
  // pemasangan gagal di tengah: gerakan.json dipulihkan
  const sebelum = ['gestures/gerakan.json', 'gestures/index.js'].map(baca), registri = baca('sets/index.js');
  rmSync(lib('sets/index.js'));
  mkdirSync(lib('sets/index.js'));
  assert.throws(() => approveAsset({ jenis: 'gerakan', id: 'lambai' }), /Pustaka lama tidak berubah/);
  rmSync(lib('sets/index.js'), { recursive: true });
  writeFileSync(lib('sets/index.js'), registri);
  assert.deepEqual(['gestures/gerakan.json', 'gestures/index.js'].map(baca), sebelum);
  assert.equal(existsSync(lib('gestures/lambai.js')), false);
  assert.ok(existsSync(lib('drafts/gestures/lambai/index.js')));

  assert.equal(approveAsset({ jenis: 'gerakan', id: 'lambai' }), 'lambai');
  assert.equal(loadCatalog().gerakan.get('lambai').durasi, 1.5);
  assert.match(baca('gestures/index.js'), /'lambai'/);
});

test('contoh yang butuh > 2 detik per frame ditolak', async () => {
  const lambat = BENDA.replace('({ cat }) => ', '({ cat }) => { let n = 0; for (let i = 0; i < 1e9; i++) n = (n + i) % 1000003; return n < 0 ? null : ')
    .replace("'#3b6fd4')} />;\n", "'#3b6fd4')} />; };\n");
  draf('props', 'lambat', { 'index.jsx': lambat, 'meta.json': { keterangan: 'Terlalu berat.' } });
  const hasil = await submitAsset({ jenis: 'properti', id: 'lambat' });
  assert.equal(hasil.ok, false);
  assert.match(pesan(hasil), /detik per frame, batasnya 2/);
  assert.throws(() => approveAsset({ jenis: 'properti', id: 'lambat' }), /ajukan_aset/);
});
