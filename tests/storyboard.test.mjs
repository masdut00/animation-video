import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync, rmSync, rmdirSync } from 'node:fs';
import { loadCatalog } from '../library/catalog.mjs';
import GERAKAN from '../library/gestures/index.js';
import { validateStoryboard, EMOSI, GAYA, normalKata } from '../mcp/lib/storyboard.mjs';

const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const katalog = loadCatalog();
const cek = (ubah = () => {}, episodeTerakhir = false) => {
  const sb = structuredClone(contoh);
  ubah(sb);
  return validateStoryboard(sb, katalog, { episodeTerakhir });
};
const lokasi = (h) => h.kesalahan.map((k) => k.lokasi);
const pesan = (h) => h.kesalahan.map((k) => k.pesan).join('\n');
const tolak = (ubah, di, teks) => {
  const h = cek(ubah);
  assert.equal(h.ok, false);
  assert.ok(lokasi(h).includes(di), `${di} tidak ada di ${JSON.stringify(h.kesalahan)}`);
  if (teks) assert.match(pesan(h), teks);
};
const shot = (sb, a = 0, s = 0) => sb.adegan[a].shot[s];

test('episode contoh lolos', () => {
  const h = cek();
  assert.deepEqual(h, { ok: true, kesalahan: [], peringatan: [] });
  const semua = contoh.adegan.flatMap((a) => a.shot);
  const dialog = semua.filter((s) => s.dialog);
  const aksi = semua.flatMap((s) => s.aksi ?? []);
  assert.ok(dialog.length >= 11 && dialog.length <= 16);
  assert.equal(new Set(contoh.adegan.map((a) => a.latar)).size, 3);
  for (const g of ['jalan', 'duduk']) assert.ok(aksi.some((x) => x.gerakan === g), g);
  assert.ok(aksi.some((x) => x.properti));
  for (const k of ['bimo', 'raka', 'nek-ipah', 'narrator']) assert.ok(dialog.some((s) => s.dialog.karakter === k), k);
});

test('gerakan salah ketik diberi saran', () => {
  tolak((sb) => { shot(sb).aksi[0].gerakan = 'tepuk-tanga'; }, 'adegan[0].shot[0].aksi[0].gerakan', /Maksudmu "tepuk-tangan"\?/);
});

test('posisi harus ada di latar', () => {
  tolak((sb) => { sb.adegan[0].pemain[1].posisi = 'atap'; }, 'adegan[0].pemain[1].posisi');
  tolak((sb) => { sb.adegan[0].pemain[1].posisi = 'constructor'; }, 'adegan[0].pemain[1].posisi');
  tolak((sb) => { shot(sb, 0, 4).aksi[0].ke = 'atap'; }, 'adegan[0].shot[4].aksi[0].ke');
  tolak((sb) => { delete shot(sb, 0, 4).aksi[0].ke; }, 'adegan[0].shot[4].aksi[0].ke');
});

test('tokoh yang menutupi tokoh lain ditolak, mengikuti perpindahan tiap shot', () => {
  // adegan[1]: bimo di sofa-kiri, raka di sofa-kanan, nek-ipah masuk dari balik-pintu
  const diam = (sb) => { sb.adegan[1].shot.forEach((s) => { s.aksi = s.aksi?.filter((a) => a.gerakan !== 'jalan'); }); };
  const jalan = (sb, s, karakter, ke) => { (shot(sb, 1, s).aksi ??= []).push({ karakter, gerakan: 'jalan', ke }); };
  const teks = /"nek-ipah" di posisi "kiri" menutupi "bimo" di posisi "sofa-kiri".*kosong: kanan, balik-pintu\./;
  tolak((sb) => { diam(sb); sb.adegan[1].pemain[2].posisi = 'kiri'; }, 'adegan[1].pemain[2].posisi', teks);
  tolak((sb) => { diam(sb); jalan(sb, 2, 'nek-ipah', 'kiri'); }, `adegan[1].shot[2].aksi[${contoh.adegan[1].shot[2].aksi.length}].ke`, teks);
  // yang datang ke kursi di belakang orang berdiri juga ditolak
  tolak((sb) => { diam(sb); sb.adegan[1].pemain[0].posisi = 'kiri'; jalan(sb, 1, 'nek-ipah', 'sofa-kiri'); }, 'adegan[1].shot[1].aksi[1].ke', /"bimo" di posisi "kiri" menutupi "nek-ipah"/);
  // kursinya sudah ditinggalkan, di shot sebelumnya atau di shot yang sama
  for (const s of [1, 2]) assert.deepEqual(cek((sb) => { diam(sb); jalan(sb, 1, 'bimo', 'kanan'); jalan(sb, s, 'nek-ipah', 'kiri'); }).kesalahan, []);
  // satu bentrokan dilaporkan sekali, di tempat terjadinya
  assert.equal(cek((sb) => { diam(sb); jalan(sb, 1, 'nek-ipah', 'kiri'); }).kesalahan.length, 1);
});

test('memeluk hanya diterima bila ada lawan yang terjangkau', () => {
  // satu adegan di gang-siang: kiri dan kanan 6.6 satuan, kiri dan tengah 3.3
  const cekAksi = (posisi, shots, latar = 'gang-siang') => cek((sb) => {
    sb.adegan[0] = {
      id: 'a01', latar, pemain: ['bimo', 'raka', 'nek-ipah'].slice(0, posisi.length).map((karakter, i) => ({ karakter, posisi: posisi[i] })),
      shot: shots.map((s) => ({ kamera: 'lebar', durasi: 3, aksi: s.map(([karakter, gerakan, lain]) => ({ karakter, gerakan, ...lain })) })),
    };
  }).kesalahan;
  const boleh = (...a) => assert.deepEqual(cekAksi(...a), []);
  const ditolak = (di, pesan, ...a) => {
    const [k, ...sisa] = cekAksi(...a);
    assert.deepEqual(sisa, []);
    assert.equal(k?.lokasi, `adegan[0].shot[${di[0]}].aksi[${di[1]}].gerakan`);
    assert.match(k.pesan, pesan);
  };
  const peluk = ['bimo', 'memeluk'], balas = ['raka', 'memeluk'], ke = (posisi, pada) => ({ ke: posisi, ...(pada && { pada }) });
  boleh(['kiri', 'tengah'], [[peluk]]);
  boleh(['kiri', 'tengah'], [[peluk, balas]]);
  ditolak([0, 0], /terlalu jauh.*"bimo".*"tengah"/, ['kiri', 'kanan'], [[peluk]]);
  ditolak([0, 0], /tidak ada tokoh lain/i, ['kiri'], [[peluk]]);
  ditolak([0, 0], /di balik benda.*"tengah"/, ['tiang', 'kiri'], [[peluk]]);
  ditolak([0, 0], /di balik benda/, ['kiri', 'sofa-kanan'], [[peluk]], 'ruang-tamu');
  // yang duduk di balik benda atau terlalu jauh langsung disuruh berjalan; berjalan sudah mengakhiri duduknya
  const duduk = ['raka', 'duduk'], jalanKe = (p) => [['raka', 'jalan', ke(p)]];
  ditolak([1, 0], /di balik benda.*Jalankan "raka" dulu ke posisi "tengah", lalu/, ['kiri', 'sofa-kanan'], [[duduk], [peluk]], 'ruang-tamu');
  boleh(['kiri', 'sofa-kanan'], [[duduk], jalanKe('tengah'), [peluk]], 'ruang-tamu');
  ditolak([1, 0], /terlalu jauh.*Jalankan "raka" dulu ke posisi "tengah", lalu/, ['kiri', 'kanan'], [[duduk], [peluk]]);
  // keduanya duduk: yang tidak berjalan disuruh berdiri dalam pesan yang sama
  ditolak([1, 0], /Jalankan "bimo" dulu.*"raka" gerakan "berdiri"/, ['kiri', 'kanan'], [[duduk, ['bimo', 'duduk']], [peluk]]);
  // sikap duduk dan jatuh bertahan sampai berdiri atau berpindah; penunggang motor diuji di dunia.test.mjs
  for (const g of ['duduk', 'jatuh']) {
    ditolak([1, 0], /"raka".*berdiri/, ['kiri', 'tengah'], [[['raka', g]], [peluk]]);
    ditolak([1, 0], /"bimo".*berdiri/, ['kiri', 'tengah'], [[['bimo', g]], [peluk]]);
    boleh(['kiri', 'tengah'], [[['raka', g]], [['raka', 'berdiri']], [peluk]]);
    boleh(['kiri', 'kanan'], [[['raka', g]], [['raka', 'lari', ke('tengah')]], [peluk]]);
    // lawan yang duduk selagi dipeluk ditolak seperti lawan yang pergi
    ditolak([1, 0], new RegExp(`"raka".*"${g}" selagi.*"bimo"`), ['kiri', 'tengah'], [[peluk], [['raka', g]]]);
    boleh(['kiri', 'tengah'], [[peluk], [['raka', g], ['bimo', 'diam']]]);
    boleh(['kiri', 'tengah'], [[peluk], [['bimo', g]]]);
  }
  // masih di jalan saat pelukan mulai, di shot yang sama atau menyeberang ke shot berikutnya
  ditolak([0, 1], /masih berjalan/, ['kiri', 'kanan'], [[['raka', 'jalan', ke('tengah')], peluk]]);
  ditolak([0, 1], /masih berjalan/, ['kiri', 'kanan'], [[['bimo', 'jalan', ke('tengah')], balas]]);
  ditolak([1, 0], /masih berjalan/, ['kiri', 'kanan'], [[['raka', 'jalan', ke('tengah', 'akhir')]], [peluk]]);
  boleh(['kiri', 'kanan'], [[['raka', 'jalan', ke('tengah')], ['bimo', 'memeluk', { pada: 'akhir' }]]]);
  boleh(['kiri', 'kanan'], [[['raka', 'jalan', ke('tengah')]], [peluk]]);
  // lawan pergi selagi dipeluk; boleh kalau pemeluknya melepas paling lambat pada saat yang sama
  ditolak([1, 0], /"raka".*selagi.*"bimo"/, ['kiri', 'tengah'], [[peluk], [['raka', 'jalan', ke('kanan')]]]);
  boleh(['kiri', 'tengah'], [[peluk], [['raka', 'jalan', ke('kanan')], ['bimo', 'diam']]]);
  boleh(['kiri', 'tengah'], [[peluk], [['bimo', 'bicara']], [['raka', 'jalan', ke('kanan')]]]);
  // bertiga: cukup satu lawan yang terjangkau, dan yang pergi bukan lawannya
  boleh(['kiri', 'tengah', 'kanan'], [[peluk], [['nek-ipah', 'jalan', ke('tiang')]]]);
  // posisi atau gerakan tak dikenal dilaporkan sekali, tanpa menjatuhkan validator
  assert.equal(cekAksi(['kiri', 'atap'], [[peluk]]).length, 1);
  assert.equal(cekAksi(['kiri', 'tengah'], [[peluk, ['raka', 'jalan', ke('atap')]]]).length, 1);
});

test('penanda postur di gerakan.json sama dengan kode gerakannya', () => {
  for (const [id, g] of katalog.gerakan) assert.equal(!!g.postur, !!GERAKAN[id].postur, id);
});

test('narator tidak boleh jadi pemain di layar', () => {
  tolak((sb) => { sb.adegan[0].pemain.push({ karakter: 'narrator', posisi: 'tengah' }); }, 'adegan[0].pemain[2].karakter', /suara/);
});

test('emosi di luar daftar mesin suara ditolak', () => {
  assert.equal(EMOSI.length, 16);
  assert.equal(GAYA.length, 15);
  tolak((sb) => { shot(sb).dialog.emosi = 'galau'; }, 'adegan[0].shot[0].dialog.emosi');
  tolak((sb) => { shot(sb).dialog.gaya = 'opera'; }, 'adegan[0].shot[0].dialog.gaya');
});

test('bukan episode terakhir wajib punya akhir menggantung', () => {
  for (const jenis of ['terpotong', 'rahasia', 'pilihan', 'pertanyaan']) assert.equal(cek((sb) => { sb.akhir.jenis = jenis; }).ok, true, jenis);
  tolak((sb) => { sb.akhir.jenis = 'tuntas'; }, 'akhir.jenis');
  tolak((sb) => { delete sb.akhir; }, 'akhir');
});

test('episode terakhir wajib akhir.jenis === "tuntas"', () => {
  assert.deepEqual(lokasi(cek(undefined, true)), ['akhir.jenis']);
  assert.equal(cek((sb) => { sb.akhir.jenis = 'tuntas'; }, true).ok, true);
});

test('shot tanpa dialog dan tanpa durasi ditolak', () => {
  tolak((sb) => { delete shot(sb, 0, 4).durasi; }, 'adegan[0].shot[4]', /durasi/);
  tolak((sb) => { shot(sb, 0, 4).durasi = 7; }, 'adegan[0].shot[4].durasi');
});

test('bentuk salah ditolak dengan pesan Indonesia', () => {
  tolak((sb) => { shot(sb).dialog.tekana = []; }, 'adegan[0].shot[0].dialog', /Kunci tidak dikenali/);
  tolak((sb) => { shot(sb).sfx = [5]; }, 'adegan[0].shot[0].sfx[0]', /nama efek suara/);
  assert.equal(validateStoryboard(null, katalog, { episodeTerakhir: false }).ok, false);
});

test('pemain, kamera, dan id adegan diperiksa', () => {
  tolak((sb) => { sb.adegan[1].id = 'a01'; }, 'adegan[1].id');
  tolak((sb) => { sb.adegan[0].id = 'a 01/..'; }, 'adegan[0].id');
  tolak((sb) => { sb.adegan[0].pemain[1].karakter = 'bimo'; }, 'adegan[0].pemain[1].karakter');
  tolak((sb) => { shot(sb).aksi[0].karakter = 'nek-ipah'; }, 'adegan[0].shot[0].aksi[0].karakter');
  tolak((sb) => { shot(sb, 0, 1).dialog.karakter = 'nek-ipah'; }, 'adegan[0].shot[1].dialog.karakter');
  tolak((sb) => { shot(sb).kamera = 'dekat:nek-ipah'; }, 'adegan[0].shot[0].kamera');
  tolak((sb) => { shot(sb).kamera = 'dekat'; }, 'adegan[0].shot[0].kamera');
  tolak((sb) => { shot(sb).kamera = 'lebar:bimo'; }, 'adegan[0].shot[0].kamera');
  tolak((sb) => { shot(sb).kamera = 'detail:gitar'; }, 'adegan[0].shot[0].kamera');
  tolak((sb) => { shot(sb).kamera = 'tetap'; }, 'adegan[0].shot[0].kamera');
  tolak((sb) => { sb.adegan[0].pemain.pop(); shot(sb).kamera = 'berdua'; }, 'adegan[0].shot[0].kamera', /minimal 2 pemain/);
  tolak((sb) => { sb.adegan[0].suasana = 'malam'; }, 'adegan[0].suasana');
});

test('pada "kata:" harus cocok dengan satu kata utuh di dialog', () => {
  const di = 'adegan[0].shot[1].aksi[1].pada';
  assert.equal(cek((sb) => { shot(sb, 0, 1).aksi[1].pada = 'kata:GAWAT!'; }).ok, true);
  for (const pada of ['kata:Gawa', 'kata:', 'kata:!!', 'tengah']) tolak((sb) => { shot(sb, 0, 1).aksi[1].pada = pada; }, di);
  tolak((sb) => { shot(sb, 0, 4).sfx = [{ id: 'wus', pada: 'kata:dompet' }]; }, 'adegan[0].shot[4].sfx[0].pada');
  assert.equal(normalKata('Jalan-jalan...'), 'jalanjalan');
});

test('baris lebih dari 90 huruf hanya peringatan', () => {
  const h = cek((sb) => { shot(sb).dialog.teks += ' lagi'.repeat(10); });
  assert.equal(h.ok, true);
  assert.equal(h.peringatan[0].lokasi, 'adegan[0].shot[0].dialog.teks');
});

test('katalog lengkap dan setiap emosi punya tepat satu ekspresi bawaan', () => {
  const ukuran = Object.fromEntries(Object.entries(katalog).map(([k, v]) => [k, v.size]));
  assert.deepEqual(ukuran, { karakter: 22, latar: 13, gerakan: 24, ekspresi: 8, kamera: 8, gerakKamera: 6, properti: 15, sfx: 12, musik: 4, dunia: 13 });
  assert.deepEqual([...katalog.ekspresi.values()].flatMap((e) => e.emosi).sort(), [...EMOSI].sort());
  for (const [id, latar] of katalog.latar) {
    for (const t of ['kiri', 'kanan', 'tengah']) assert.ok(latar.titik[t], `${id} ${t}`);
    assert.ok(Object.values(latar.titik).some((t) => t.lapisan === 'belakang-benda'), id);
  }
  for (const map of Object.values(katalog)) for (const [id, m] of map) if (map !== katalog.karakter && map !== katalog.dunia) assert.ok(m.keterangan, id);
});

test('draft hanya ikut dengan includeDrafts dan tidak menimpa aset lama', () => {
  const dirs = ['uji-draf', 'dompet'].map((id) => new URL(`../library/drafts/props/${id}/`, import.meta.url));
  const dibuat = [];
  try {
    for (const dir of dirs) {
      // Draf asli dengan nama sama tidak boleh tertimpa atau terhapus oleh test.
      if (!mkdirSync(dir, { recursive: true })) continue;
      dibuat.push(dir);
      writeFileSync(new URL('meta.json', dir), '{"keterangan":"draf"}');
    }
    assert.equal(loadCatalog().properti.has('uji-draf'), false);
    const k = loadCatalog({ includeDrafts: true });
    assert.equal(k.properti.get('uji-draf').draft, true);
    assert.equal(k.properti.get('dompet').draft, undefined);
  } finally {
    for (const dir of dibuat) {
      rmSync(new URL('meta.json', dir), { force: true });
      rmdirSync(dir);
    }
    try { rmdirSync(new URL('../library/drafts/props/', import.meta.url)); } catch { /* masih ada draf lain */ }
  }
});

test('dua pemain di posisi yang sama ditolak, di awal adegan dan sesudah "ke"', () => {
  // adegan[1]: bimo di sofa-kiri, raka di sofa-kanan, nek-ipah masuk dari balik-pintu
  const diam = (sb) => { sb.adegan[1].shot.forEach((sh) => { sh.aksi = sh.aksi?.filter((a) => a.gerakan !== 'jalan'); }); };
  const jalan = (sb, s, karakter, ke) => { (shot(sb, 1, s).aksi ??= []).push({ karakter, gerakan: 'jalan', ke }); };
  const teks = /"raka" dan "nek-ipah" sama-sama di posisi "sofa-kanan".*kosong: /;
  tolak((sb) => { diam(sb); sb.adegan[1].pemain[2].posisi = 'sofa-kanan'; }, 'adegan[1].pemain[2].posisi', teks);
  tolak((sb) => { diam(sb); jalan(sb, 2, 'nek-ipah', 'sofa-kanan'); }, `adegan[1].shot[2].aksi[${contoh.adegan[1].shot[2].aksi.length}].ke`, teks);
  // bertukar tempat di shot yang sama boleh
  assert.deepEqual(cek((sb) => { diam(sb); jalan(sb, 1, 'bimo', 'sofa-kanan'); jalan(sb, 1, 'raka', 'sofa-kiri'); }).kesalahan, []);
  // latar tak dikenal tidak membuat validator jatuh
  const { kesalahan } = cek((sb) => { sb.adegan[1].latar = 'tak-ada'; sb.adegan[1].pemain[2].posisi = 'sofa-kanan'; });
  assert.ok(kesalahan.length && !kesalahan.some((k) => k.lokasi === 'adegan[1].pemain[2].posisi'));
});
