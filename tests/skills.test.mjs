import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { CUACA } from '../engines/animation/src/stage/langit.js';
import { loadCatalog } from '../library/catalog.mjs';
import { CONTOH_RASA, LULUS, nilaiNaskah } from '../mcp/lib/penilai.mjs';
import { EFEK, EMOSI, GAYA, validateStoryboard } from '../mcp/lib/storyboard.mjs';
import { ALAT } from '../mcp/server.mjs';

const baca = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const SKILL = ['buat-episode', 'ide-cerita', 'lanjut', 'pilih-gaya', 'pilih-pemain', 'tambah-aset'];
const TOPIK = readdirSync(new URL('../panduan', import.meta.url)).map((f) => basename(f, '.md')).sort();
const dokumen = [...TOPIK.map((t) => `panduan/${t}.md`), ...SKILL.map((s) => `skills/${s}/SKILL.md`)].map((path) => ({ path, teks: baca(path) }));
const catalog = loadCatalog();
const salin = (x) => JSON.parse(JSON.stringify(x));
const fixture = JSON.parse(baca('tests/fixtures/episode-contoh.json'));

const blokJson = (teks) => [...teks.matchAll(/([^\n]*)\n\n```json\n([\s\S]*?)```/g)].map(([, pengantar, isi]) => ({ pengantar, isi: JSON.parse(isi) }));
const contohNaskah = (nama) => blokJson(baca(`panduan/contoh-${nama}.md`)).map((b) => b.isi).find((b) => b.adegan);
const OPSI = { episodeTerakhir: false, adeganLama: [{ episode: 1, adegan: 'a02' }] };
const CONTOH = Object.fromEntries(['lucu', 'horor', 'kisah'].map((n) => [n, contohNaskah(n)]));
const periksa = (sb) => validateStoryboard(sb, catalog, OPSI);

test('tiap SKILL.md punya name yang sama dengan foldernya dan description berbahasa Indonesia', () => {
  assert.deepEqual(readdirSync(new URL('../skills', import.meta.url)).sort(), SKILL);
  for (const s of SKILL) {
    const [, depan] = baca(`skills/${s}/SKILL.md`).match(/^---\n([\s\S]*?)\n---\n/) ?? assert.fail(`${s}: frontmatter`);
    assert.equal(depan.match(/^name: (.*)$/m)?.[1], s);
    const uraian = depan.match(/^description: (.*)$/m)?.[1];
    assert.match(uraian, /^Pakai (saat|setelah|untuk) /, s);
    assert.ok(uraian.length < 400 && !uraian.includes(': '), `${s}: description harus satu nilai YAML polos`);
  }
});

test('setiap alat yang disebut memang ada di server, dan setiap contoh panggilannya sah', () => {
  const dipakai = new Set();
  let n = 0;
  const sah = (path, alat, isi) => {
    n++;
    // TODO tugas 20: ingat_cerita menerima "naskah" (membaca naskah tersimpan); hapus baris ini sesudah digabung
    if (alat === 'ingat_cerita' && 'naskah' in isi && !ALAT.ingat_cerita.skema.shape.naskah) return;
    const args = JSON.parse(JSON.stringify(isi).replace(/<[^>"]*>/g, 'iya setuju'));
    const hasil = ALAT[alat].skema.safeParse(args);
    assert.ok(hasil.success, `${path}: ${alat} ${JSON.stringify(isi)}\n${hasil.error}`);
  };
  for (const { path, teks } of dokumen) {
    for (const [, nama] of teks.matchAll(/`([a-z]+_[a-z]+)`/g)) if (Object.hasOwn(ALAT, nama)) dipakai.add(nama);
    for (const { pengantar, isi } of blokJson(teks)) {
      const alat = [...pengantar.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]).findLast((x) => Object.hasOwn(ALAT, x));
      if (/anggil|^\d\. /.test(pengantar) && alat) sah(path, alat, isi);
    }
    // bentuk pendek di dalam kalimat: `alat` dengan isi `{...}`
    for (const [, alat, isi] of teks.matchAll(/`([a-z_]+)` (?:dengan )?isi `(\{[^`]*\})`/g)) {
      assert.ok(Object.hasOwn(ALAT, alat), `${path}: alat "${alat}" tidak ada`);
      sah(path, alat, JSON.parse(isi));
    }
  }
  assert.ok(n > 30, `hanya ${n} panggilan ditemukan`);
  assert.deepEqual([...dipakai].sort(), Object.keys(ALAT).sort().filter((a) => a !== 'panduan'), 'semua alat dijelaskan di panduan');
});

test('potongan shot dan adegan di panduan lolos validateStoryboard', () => {
  let n = 0;
  for (const { path, teks } of dokumen) for (const { isi } of blokJson(teks)) {
    const potongan = isi.naskah?.adegan[0] ?? (isi.kamera || (isi.shot && !isi.adegan) ? isi : null);
    if (!potongan) continue;
    n++;
    const pemain = [{ karakter: 'bimo', posisi: 'kiri' }, { karakter: 'raka', posisi: 'kanan' }];
    const adegan = potongan.kamera ? { id: 'p01', latar: 'gang-malam', pemain, shot: [potongan] } : { ...potongan, id: 'p01' };
    const { kesalahan } = periksa({ ...salin(fixture), episode: 2, latar_default: isi.naskah?.latar_default ?? 'gang-siang', adegan: [adegan, ...salin(fixture.adegan)] });
    assert.deepEqual(kesalahan, [], `${path}: ${JSON.stringify(potongan)}`);
  }
  assert.ok(n >= 9, `hanya ${n} potongan`);
});

test('tidak ada id karangan: setiap kata bertanda kutip kode dikenal server atau pustaka', () => {
  const kunci = new Set();
  const kumpul = (x) => { if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (!Array.isArray(x)) kunci.add(k); kumpul(v); } };
  for (const { teks } of dokumen) blokJson(teks).forEach((b) => kumpul(b.isi));
  const latar = [...catalog.latar.values()];
  const dikenal = new Set([
    ...Object.keys(ALAT), ...TOPIK, ...SKILL, ...kunci, ...EMOSI, ...GAYA, ...EFEK, ...Object.keys(CUACA),
    ...Object.values(catalog).flatMap((m) => [...m.keys()]), ...latar.flatMap((l) => [...l.suasana, ...Object.keys(l.titik)]),
    'lebar', 'berdua', 'rendah', 'atas', 'dekat', 'bahu', 'detail', 'sangat-dekat', 'tetap', 'maju-pelan', 'mundur-pelan', 'geser-kiri', 'geser-kanan', 'memutar',
    'terpotong', 'rahasia', 'pilihan', 'pertanyaan', 'tuntas', 'awal', 'akhir', 'konsep', 'gaya', 'pemain', 'naskah', 'preview', 'aset',
    'kuning', 'jingga', 'hijau', 'biru', 'merah-muda', 'sedang', 'kecil', 'besar', 'latar', 'properti', 'gerakan', 'karakter',
    // bagian jawaban server
    'langkah_berikutnya', 'alat', 'contoh', 'tanya_pemilik', 'pesan', 'kesalahan', 'lokasi', 'perbaikan', 'potong', 'nilai', 'periksa_cerita', 'sebaiknya_diperbaiki', 'boleh_dibiarkan', 'gaya_bicara', 'contoh_dialog', 'perkiraan_detik', 'huruf',
    'status', 'tugas', 'selesai', 'gagal', 'file', 'hanya_suara', 'dunia', 'sifat', 'keterangan', 'posisi', 'ke', 'pertanyaan_menggantung', 'gantungTerbuka', 'garis_besar_berikutnya',
    'memajukan', 'ulang', 'cari', 'mencekam', 'studio-animasi',
    // panduan aset-baru: kode, bukan isi naskah
    'react', 'three', 'drafts', 'parts.jsx', 'fetch', 'http', 'id', 'u', 'b', 't', 'y', 'null', 'true', 'pose', 'durasi',
    'tanganL', 'tanganR', 'kepala', 'miring', 'toleh', 'lihatX', 'lihatY', 'tekan', 'udara', 'siang', 'kerudung', 'rambut', 'baju', 'aksesori', 'badan', 'warna', 'profil',
  ]);
  for (const { path, teks } of dokumen) {
    for (const [, kata] of teks.replace(/```[\s\S]*?```/g, '').matchAll(/`([a-zA-Z][\w.-]*)`/g)) {
      if (/^[a-z]+(-[a-z]+)*$|_/.test(kata)) assert.ok(dikenal.has(kata), `${path}: \`${kata}\` tidak dikenal`);
    }
    for (const [, kamera, sasaran] of teks.matchAll(/`(dekat|sangat-dekat|bahu|detail):([a-z-]+)`/g)) {
      assert.ok((kamera === 'detail' ? catalog.properti : catalog.karakter).has(sasaran), `${path}: ${kamera}:${sasaran}`);
    }
  }
});

test('setiap panduan bisa dipakai agent kecil: ringkas, ada daftar periksa, dan menunjuk panduan berikutnya yang ada', () => {
  for (const { path, teks } of dokumen) {
    for (const [, topik] of teks.matchAll(/[Pp]anduan `([a-z-]+)`/g)) assert.ok(TOPIK.includes(topik), `${path}: panduan ${topik}`);
    for (const [, topik] of teks.matchAll(/"topik": "([a-z-]+)"/g)) assert.ok(TOPIK.includes(topik), `${path}: panduan ${topik}`);
    for (const [, s] of teks.matchAll(/skill `([a-z-]+)`/g)) assert.ok(SKILL.includes(s), `${path}: skill ${s}`);
    if (!path.startsWith('panduan/')) continue;
    assert.match(teks, /^# .+\n\n\S/, path);
    if (path.endsWith('/mulai.md')) continue;
    assert.match(teks.split('\n')[2], /^Baca ini /, `${path}: kalimat pertama menyebut kapan dibaca`);
    assert.match(teks, /Berikutnya: /, path);
    if (!path.includes('/contoh-')) assert.match(teks, /## Daftar periksa|- \[ \]/, path);
  }
  const mulai = baca('panduan/mulai.md');
  assert.ok(mulai.length < 5000, `mulai.md ikut di setiap sesi, jadi harus pendek: ${mulai.length}`);
  for (const t of TOPIK.filter((x) => x !== 'mulai' && !x.startsWith('contoh-'))) {
    assert.ok(dokumen.some((d) => !d.path.endsWith(`/${t}.md`) && d.teks.includes(`\`${t}\``)), `panduan ${t} tidak ditunjuk siapa pun`);
  }
});

test('persetujuan dan izin kredit tidak pernah dicontohkan sebagai jawaban agent', () => {
  for (const { path, teks } of dokumen) {
    for (const [, kata] of teks.matchAll(/"kata_pemilik": "([^"]*)"/g)) assert.match(kata, /^<.*>$/, `${path}: kata pemilik harus disalin, bukan dicontohkan`);
    if (path.startsWith('skills/')) assert.match(teks, /Jangan pernah meminta kunci API lewat chat/, path);
  }
  for (const s of SKILL) assert.match(baca(`skills/${s}/SKILL.md`), /setelah pemilik (menyatakan )?setuju di chat/, s);
  assert.match(baca('panduan/suara.md'), /Jangan pernah mengulang panggilan `buat_suara` yang sudah berisi `konfirmasi_huruf`/);
});

test('contoh storyboard di buat-episode lolos validateStoryboard', () => {
  for (const [nama, sb] of Object.entries(CONTOH)) {
    assert.ok(baca('skills/buat-episode/SKILL.md').includes(`\`contoh-${nama}\``), nama);
    assert.deepEqual(periksa(sb), { ok: true, kesalahan: [], peringatan: [] }, nama);
  }
});

test('penilai: fixture dan ketiga contoh lulus dengan jelas', () => {
  for (const [nama, sb] of Object.entries({ fixture, ...CONTOH })) {
    const { nilai, masalah, saran } = nilaiNaskah(sb, catalog);
    assert.ok(nilai >= 95, `${nama}: ${nilai} ${JSON.stringify(masalah)}`);
    assert.deepEqual(saran, [], nama);
  }
});

// Pancingan dan akhir yang diajarkan panduan harus diterima penilai, dengan emosi yang dianjurkan panduan suara.
test('penilai: kalimat pembuka dan penutup di panduan penulis-cerita tidak ditolak', () => {
  const teks = baca('panduan/penulis-cerita.md'), tabel = (judul) => teks.split(`## ${judul}`)[1].split('\n## ')[0].split('\n').filter((b) => /^\|.*"/.test(b)).map((b) => b.match(/"([^"]+)" \|$/)[1]);
  const pembuka = tabel('Pancingan'), penutup = tabel('Akhir yang menggantung');
  assert.ok(pembuka.length === 5 && penutup.length === 4, JSON.stringify([pembuka, penutup]));
  for (const [asal, sb] of Object.entries(CONTOH)) for (const emosi of EMOSI) {
    const uji = (kalimat, ubah) => {
      const naskah = salin(sb);
      ubah(naskah, { karakter: 'bimo', teks: kalimat, emosi });
      const { nilai, masalah } = nilaiNaskah(naskah, catalog);
      assert.ok(nilai >= LULUS, `${asal}, ${emosi}, "${kalimat}": ${nilai} ${JSON.stringify(masalah)}`);
    };
    for (const k of pembuka) uji(k, (n, dialog) => { const [s] = n.adegan[0].shot; Object.assign(s, { dialog, aksi: [{ karakter: 'bimo', gerakan: 'bicara' }], sfx: [], efek: [] }); });
    // berakhir di dialog itu sendiri, atau dengan wajah datar sesudahnya
    for (const k of penutup) for (const senyap of [false, true]) uji(k, (n, dialog) => {
      const a = n.adegan.at(-1), i = a.shot.findLastIndex((s) => s.dialog);
      a.shot = [...a.shot.slice(0, i), { kamera: 'rendah', dialog, aksi: [{ karakter: 'bimo', gerakan: 'bicara' }] }];
      if (senyap) a.shot.push({ kamera: 'lebar', durasi: 1.5, aksi: [{ karakter: 'bimo', gerakan: 'diam', ekspresi: 'datar' }] });
    });
  }
});

const tiapShot = (sb, fn) => { sb.adegan.forEach((a) => a.shot.forEach((s) => fn(s, a))); return sb; };
const LEMAH = {
  'semua shot berdua': [/monoton/, (sb) => { sb.adegan = sb.adegan.filter((a) => a.pemain.length > 1); return tiapShot(sb, (s) => { s.kamera = 'berdua'; }); }],
  'semua tokoh datar': [/Emosi datar/, (sb) => tiapShot(sb, (s) => {
    if (s.dialog) s.dialog.emosi = 'confident';
    s.aksi?.forEach((x) => { x.ekspresi = 'datar'; });
  })],
  'emosi dikosongkan': [/Emosi datar/, (sb) => tiapShot(sb, (s) => { delete s.dialog?.emosi; })],
  'tanpa gerakan': [/kurang bergerak/, (sb) => tiapShot(sb, (s) => s.aksi?.forEach((x) => { if (x.gerakan !== 'duduk') { x.gerakan = 'bicara'; delete x.ke; } }))],
  'tanpa pancingan': [/pancingan|sapaan/, (sb) => {
    Object.assign(sb.adegan[0].shot[0], { dialog: { karakter: 'bimo', teks: 'Halo semuanya, perkenalkan, nama gue Bimo dari gang ini.', emosi: 'happy' }, aksi: [{ karakter: 'bimo', gerakan: 'bicara', ekspresi: 'senang' }], sfx: [], efek: [] });
    return sb;
  }],
  'pembuka tanpa masalah': [/basa-basi/, (sb) => {
    Object.assign(sb.adegan[0].shot[0], { dialog: { karakter: 'bimo', teks: 'Hari ini cuacanya cerah, enak buat jalan-jalan di gang.', emosi: 'happy' }, aksi: [{ karakter: 'bimo', gerakan: 'bicara', ekspresi: 'senang' }], sfx: [], efek: [] });
    return sb;
  }],
  'akhir tanpa pertanyaan': [/menggantung/, (sb) => {
    const semua = sb.adegan.flatMap((a) => a.shot), bicara = semua.filter((s) => s.dialog).slice(-2);
    for (const s of semua.slice(semua.indexOf(bicara[0]))) {
      s.efek = [];
      s.sfx = [];
      for (const x of s.aksi ?? []) { x.ekspresi = 'senang'; if (x.pada?.startsWith('kata:')) x.pada = 'akhir'; if (x.gerakan === 'kaget') x.gerakan = 'bicara'; }
      if (s.dialog) Object.assign(s.dialog, { teks: s === bicara[0] ? 'Ya sudah, semuanya sudah beres.' : 'Akhirnya ketemu juga, ayo kita pulang.', emosi: 'relieved', tekanan: [] });
    }
    return sb;
  }],
  'terlalu sedikit dialog': [/baris dialog/, (sb) => { sb.adegan = sb.adegan.slice(0, 1); sb.adegan[0].shot = sb.adegan[0].shot.slice(0, 6); return sb; }],
};
for (const [nama, [pola, rusak]] of Object.entries(LEMAH)) {
  test(`penilai menolak naskah lemah: ${nama}`, () => {
    for (const [asal, sb] of Object.entries(CONTOH)) {
      const lemah = rusak(salin(sb)), sah = periksa(lemah);
      // cacat ini lolos pemeriksaan bentuk, jadi hanya penilai yang bisa menahannya
      if (nama !== 'terlalu sedikit dialog') assert.deepEqual(sah.kesalahan, [], asal);
      const { nilai, masalah } = nilaiNaskah(lemah, catalog);
      assert.ok(nilai < LULUS, `${asal}: ${nilai}`);
      assert.match(masalah.map((m) => m.pesan).join('\n'), pola, asal);
      for (const m of masalah) {
        assert.match(m.lokasi, /^adegan(\[\d+\](\.\w+(\[\d+\])?)*)?$/, m.lokasi);
        assert.ok(m.perbaikan.length > 20 && m.potong > 0 && !/undefined|null|NaN|</.test(m.pesan + m.perbaikan), JSON.stringify(m));
      }
      assert.deepEqual(masalah.map((m) => m.potong), masalah.map((m) => m.potong).sort((a, b) => b - a), 'yang terbesar di atas');
    }
  });
}

// Naskah buatan agent kecil yang memakai panduan ini sendirian. Tiga episode ini baik dan harus tetap lulus.
const uji = (nama) => JSON.parse(baca(`tests/fixtures/uji-${nama}.json`));
const pesanDari = ({ masalah, saran }) => [...masalah, ...saran].map((m) => `${m.lokasi}: ${m.pesan} ${m.perbaikan}`).join('\n');
test('penilai: naskah uji horor dan kisah tetap lulus', () => {
  for (const nama of ['horor-1', 'horor-2', 'kisah-1', 'kisah-2']) {
    const { nilai, masalah } = nilaiNaskah(uji(nama), catalog);
    assert.ok(nilai >= LULUS, `${nama}: ${nilai} ${JSON.stringify(masalah)}`);
  }
});

test('penilai: ceramah tanya jawab di satu tempat ditolak, dan pesannya mengajari cara membuat kejadian', () => {
  const sb = uji('edukasi-1'), h = nilaiNaskah(sb, catalog), m = h.masalah.find((x) => /peristiwa/i.test(x.pesan));
  assert.ok(h.nilai < LULUS, String(h.nilai));
  assert.match(m.pesan, /satu tempat.*(berdiri|bicara).*benda.*(datang|pergi)/);
  assert.match(m.perbaikan, /ingin.*akibat/s);
  assert.match(m.perbaikan, /penulis-cerita/);
  assert.match(m.perbaikan, /hanya dihitung bila mengubah sesuatu/);
  // yang bisa disalin adalah perbuatan dan akibatnya, bukan benda atau langkah kaki
  assert.doesNotMatch(m.perbaikan, /"properti"|"ke"|"gerakan": "jalan"/);
  const [perbuatan, akibat] = [...m.perbaikan.matchAll(/(\{"kamera".*?\}\]\})/g)].map((x) => JSON.parse(x[1]));
  const salinan = salin(sb);
  salinan.adegan[0].shot.splice(4, 0, perbuatan);
  salinan.adegan.push({ id: 'a02', latar: 'ruang-tamu', suasana: 'malam', pemain: salin(sb.adegan[0].pemain), shot: [akibat] });
  assert.deepEqual(periksa(salinan).kesalahan, []);
  assert.ok(perbuatan.dialog && akibat.dialog && perbuatan.dialog.teks !== akibat.dialog.teks);
  assert.ok(!nilaiNaskah(salinan, catalog).masalah.some((x) => /peristiwa/i.test(x.pesan)), 'contohnya menghilangkan keluhannya sendiri');
  // menambah kejadian saja sudah menghilangkan masalah ini
  sb.adegan.push({ id: 'a02', latar: 'gang-malam', suasana: 'malam', pemain: [{ karakter: 'bimo', posisi: 'kiri' }], shot: [{ kamera: 'detail:surat', durasi: 1.5, aksi: [{ karakter: 'bimo', gerakan: 'jalan', ke: 'tengah', properti: 'surat' }] }] });
  sb.adegan[1].shot.push({ kamera: 'dekat:bimo', dialog: { karakter: 'bimo', teks: 'Surat ini... kenapa ada namaku?', emosi: 'scared' } });
  assert.doesNotMatch(pesanDari(nilaiNaskah(sb, catalog)), /peristiwa/i);
});

test('penilai: benda yang tidak dibicarakan atau satu langkah kaki tidak menyulap ceramah menjadi cerita', () => {
  const awal = nilaiNaskah(uji('edukasi-1'), catalog).nilai;
  uji('edukasi-1').adegan[0].shot.forEach((_, i) => {
    const sisip = (x) => { const sb = uji('edukasi-1'); Object.assign(sb.adegan[0].shot[i].aksi[0], x); return nilaiNaskah(sb, catalog).nilai; };
    assert.equal(sisip({ properti: 'dompet' }), awal, `dompet di shot ${i}`);
    // jalan adalah satu tanda, bukan dua
    assert.ok(sisip({ gerakan: 'jalan', ke: 'tengah' }) <= awal + 10, `jalan di shot ${i}`);
  });
});

test('penilai: benda besar di adegan dihitung bila dibicarakan', () => {
  const nilai = (teks) => { const sb = uji('edukasi-1'); sb.adegan[0].benda = [{ properti: 'surat', posisi: 'tengah' }]; if (teks) sb.adegan[0].shot[3].dialog.teks = teks; return nilaiNaskah(sb, catalog).nilai; };
  assert.equal(nilai('Bersih menurut mata, belum tentu menurut suratnya.') - nilai(), 10);
});

test('penilai: cerita tenang di satu tempat tetap lulus walau semua tanda peristiwa tidak ada', () => {
  for (const nama of ['telepon', 'bawang', 'piring']) {
    const sb = JSON.parse(baca(`tests/fixtures/sunyi-${nama}.json`)), { nilai, masalah } = nilaiNaskah(sb, catalog);
    assert.deepEqual(periksa(sb), { ok: true, kesalahan: [], peringatan: [] }, nama);
    assert.ok(nilai >= LULUS, `${nama}: ${nilai} ${JSON.stringify(masalah)}`);
    const m = masalah.find((x) => /peristiwa/i.test(x.pesan));
    assert.equal(m.potong, 20, nama);
    assert.match(m.perbaikan, /tenang.*biarkan/s);
  }
});

test('penilai: cuaca yang aneh dan mimpi yang disangkal bukan kesalahan', () => {
  const pembuka = (teks) => { const sb = salin(CONTOH.lucu); Object.assign(sb.adegan[0].shot[0], { dialog: { karakter: 'bimo', teks, emosi: 'nervous' } }); return pesanDari(nilaiNaskah(sb, catalog)); };
  for (const teks of ['Cuacanya aneh, hujannya cuma di atas rumah kita.', 'Cuaca di gang ini berubah tiap ada yang berbohong.']) assert.doesNotMatch(pembuka(teks), /basa-basi/, teks);
  for (const teks of ['Cuacanya cerah ya.', 'Hari ini cuaca sangat bagus.', 'Cuaca hari ini panas sekali.']) assert.match(pembuka(teks), /basa-basi/, teks);
  const penutup = (teks) => { const sb = salin(CONTOH.lucu); Object.assign(sb.adegan.at(-1).shot.findLast((s) => s.dialog).dialog, { teks, tekanan: [] }); return pesanDari(nilaiNaskah(sb, catalog)); };
  for (const teks of ['Kalau itu mimpi, kenapa bajuku basah?', 'Kalau cuma mimpi, kenapa bajuku basah?', 'Itu bukan cuma mimpi. Lihat tanganku.']) assert.doesNotMatch(penutup(teks), /mimpi" membatalkan/, teks);
  for (const teks of ['Syukurlah, ternyata itu mimpi.', 'Untung cuma mimpi.', 'Ternyata semuanya hanya mimpi.']) assert.match(penutup(teks), /mimpi" membatalkan/, teks);
});

test('penilai: edukasi yang ditulis menurut tabel rencana panduan lulus dengan jelas', () => {
  const sb = JSON.parse(baca('tests/fixtures/edukasi-kejadian.json')), { nilai, masalah } = nilaiNaskah(sb, catalog);
  assert.deepEqual(periksa(sb).kesalahan, []);
  assert.ok(nilai >= 95, `${nilai} ${JSON.stringify(masalah)}`);
});

test('penilai: anak tidak memakai gue atau lu kepada orang tua', () => {
  assert.match(pesanDari(nilaiNaskah(uji('edukasi-1'), catalog)), /"gue".*Nek.*"(aku|saya)"/s);
  // logat Betawi memang memakai gue kepada siapa saja; bahasa gaul Jakarta tidak
  for (const [gaya_bicara, kena] of [['Logat Betawi: gue, lu, aje.', false], ['Bahasa gaul Jakarta: gue, lu.', true]]) {
    const c = { ...catalog, karakter: new Map(catalog.karakter).set('bimo', { ...catalog.karakter.get('bimo'), gaya_bicara }) };
    assert.equal(/lebih tua/.test(pesanDari(nilaiNaskah(uji('edukasi-1'), c))), kena, gaya_bicara);
  }
  const sb = salin(CONTOH.lucu);
  sb.adegan[0].shot[1].dialog.teks = 'Rak, gue dimarahin Nenek! Lu sih, Pak RT jadi tahu!';
  assert.doesNotMatch(pesanDari(nilaiNaskah(sb, catalog)), /orang yang lebih tua/);
});

test('penilai: label emosi saja paling banyak 15, dan perbaikannya mengikuti rasa cerita', () => {
  for (const sb of Object.values(CONTOH)) {
    const n = salin(sb);
    Object.assign(n.adegan[0].shot[0], { dialog: { karakter: 'bimo', teks: 'Jam tangan Bapak berhenti di angka yang sama.', emosi: 'confident' }, aksi: [{ karakter: 'bimo', gerakan: 'bicara' }], sfx: [], efek: [] });
    const m = nilaiNaskah(n, catalog).masalah.find((x) => /pancingan/.test(x.pesan));
    assert.ok(m.potong >= 5 && m.potong <= 15, String(m.potong));
  }
  const saranBuka = Object.values(CONTOH).map((sb) => LEMAH['tanpa pancingan'][1](salin(sb))).map((sb) => nilaiNaskah(sb, catalog).masalah.find((x) => /sapaan|pancingan/.test(x.pesan)).perbaikan);
  assert.ok(new Set(saranBuka).size > 1, saranBuka[0]);
  assert.ok(saranBuka.some((x) => !/panik|deg/.test(x)), 'ada juga pembuka yang tenang');
});

const tiga = (kamera, bicara) => {
  const sb = salin(CONTOH.lucu), a = sb.adegan[0];
  a.pemain = [{ karakter: 'bimo', posisi: 'kiri' }, { karakter: 'nek-ipah', posisi: 'tengah' }, { karakter: 'raka', posisi: 'kanan' }];
  a.shot = a.shot.map((s) => ({ ...s, aksi: s.aksi.map(({ ke, ...x }) => (x.gerakan === 'jalan' ? { ...x, gerakan: 'bicara' } : x)) }));
  a.shot[3] = { kamera, dialog: { karakter: bicara, teks: 'Nggak mungkin! Itu punya siapa?', emosi: 'angry' }, aksi: [{ karakter: bicara, gerakan: 'bicara', ekspresi: 'marah' }] };
  return sb;
};
test('penilai: bahu hanya disarankan bila pembicara dan pendengar bersebelahan', () => {
  assert.deepEqual(periksa(tiga('bahu:raka', 'bimo')).kesalahan, []);
  const kena = (kamera, bicara) => nilaiNaskah(tiga(kamera, bicara), catalog).masalah.find((m) => m.lokasi === 'adegan[0].shot[3].kamera');
  // yang terlihat dari balik raka adalah nek-ipah di tengah, bukan bimo
  assert.match(kena('bahu:raka', 'bimo').pesan, /nek-ipah/);
  assert.match(kena('bahu:raka', 'bimo').perbaikan, /"dekat:bimo"/);
  assert.doesNotMatch(kena('bahu:raka', 'bimo').perbaikan, /"bahu:raka"/);
  assert.match(kena('bahu:bimo', 'bimo').perbaikan, /"bahu:nek-ipah"|"dekat:bimo"/);
  assert.equal(kena('bahu:nek-ipah', 'bimo'), undefined);
});

test('penilai: reaksi di luar gambar tidak dihitung', () => {
  const sb = salin(CONTOH.lucu);
  sb.adegan.forEach((a) => {
    a.shot = a.shot.filter((s) => s.dialog);
    a.shot.forEach((s) => { s.kamera = `dekat:${s.dialog.karakter}`; s.aksi = [{ karakter: a.pemain.find((p) => p.karakter !== s.dialog.karakter).karakter, ekspresi: 'takut', pada: 'akhir' }]; });
  });
  const m = nilaiNaskah(sb, catalog).masalah.find((x) => /patung/.test(x.pesan));
  assert.match(m.pesan, /hanya 0 dari.*di luar gambar/s);
  assert.match(m.perbaikan, /berdua|lebar/);
});

test('penilai: kamera monoton dan emosi datar menyebut berapa dan yang mana yang diubah', () => {
  for (const [cacat, medan] of [['semua shot berdua', 'kamera'], ['semua tokoh datar', 'emosi']]) for (const sb of Object.values(CONTOH)) {
    const lemah = LEMAH[cacat][1](salin(sb)), m = nilaiNaskah(lemah, catalog).masalah.find((x) => /monoton|Emosi datar/.test(x.pesan));
    const [, n] = m.perbaikan.match(/^Ubah minimal (\d+) /), semua = lemah.adegan.flatMap((a) => a.shot).filter((s) => medan === 'kamera' || s.dialog).length;
    // setelah sebanyak itu diubah, yang sama tidak lagi lebih dari 60%
    assert.ok((semua - n) / semua <= 0.6 && (semua - n + 1) / semua > 0.6, `${n} dari ${semua}`);
    assert.match(m.perbaikan, /adegan\[\d+\]\.shot\[\d+\]/);
  }
});

test('penilai: pertanyaan kosong, cuma mimpi, dan baris yang hampir sama mengurangi nilai', () => {
  const ujung = (teks) => { const sb = salin(CONTOH.lucu); Object.assign(sb.adegan.at(-1).shot.findLast((s) => s.dialog).dialog, { teks, tekanan: [] }); return sb; };
  const potong = (sb, pola) => nilaiNaskah(sb, catalog).masalah.find((m) => pola.test(m.pesan))?.potong ?? 0;
  assert.ok(potong(ujung('Apa yang akan terjadi selanjutnya?'), /kosong/) >= 10);
  assert.ok(potong(ujung('Ternyata semua itu cuma mimpi.'), /mimpi/) >= 10);
  const mirip = salin(CONTOH.lucu), [a, b] = mirip.adegan[0].shot.filter((s) => s.dialog).slice(1);
  Object.assign(b.dialog, { teks: a.dialog.teks.replace('Rak, ', 'Raka, '), tekanan: [] });
  assert.ok(potong(mirip, /hampir sama/) >= 4);
  assert.equal(potong(CONTOH.lucu, /hampir sama|mimpi|kosong/), 0);
});

test('penilai: kilas balik boleh mengulang dialog adegan aslinya', () => {
  const sb = salin(CONTOH.lucu), kenangan = { ...salin(sb.adegan[0]), id: 'a03', kilas_balik: { episode: 1, adegan: 'a01' } };
  kenangan.shot = kenangan.shot.slice(1, 4);
  sb.adegan.splice(1, 0, kenangan);
  assert.deepEqual(periksa(sb).kesalahan, []);
  assert.doesNotMatch(pesanDari(nilaiNaskah(sb, catalog)), /sama persis dengan dialog|hampir sama/);
  delete kenangan.kilas_balik;
  assert.match(pesanDari(nilaiNaskah(sb, catalog)), /sama persis dengan dialog/);
});

test('penilai: contoh pembuka dan penutup yang disarankannya menghilangkan keluhannya sendiri', () => {
  for (const [[teks, emosi, gerakan, ekspresi], penutup] of Object.values(CONTOH_RASA)) {
    const awal = salin(CONTOH.lucu);
    Object.assign(awal.adegan[0].shot[0], { dialog: { karakter: 'bimo', teks, emosi }, aksi: [{ karakter: 'bimo', gerakan, ekspresi }], sfx: [], efek: [] });
    assert.doesNotMatch(pesanDari(nilaiNaskah(awal, catalog)), /pancingan|sapaan/, teks);
    for (const e of EMOSI) {
      const akhir = salin(CONTOH.lucu), a = akhir.adegan.at(-1);
      a.shot = [...a.shot.slice(0, -2), { kamera: 'dekat:bimo', dialog: { karakter: 'bimo', teks: penutup, emosi: e } }, { kamera: 'lebar', durasi: 1.5, aksi: [{ karakter: 'bimo', gerakan: 'diam', ekspresi: 'datar' }] }];
      assert.doesNotMatch(pesanDari(nilaiNaskah(akhir, catalog)), /harus menggantung/, `${penutup} ${e}`);
    }
  }
});
