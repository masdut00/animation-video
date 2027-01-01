import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCatalog } from '../library/catalog.mjs';
import { isiRegistri } from '../library/registri.mjs';
import { aturTempat, letak, pemainPada, project, shotCamera } from '../engines/animation/src/stage/camera.js';
import { keRangka, rangka, sisiKepala } from '../engines/animation/src/rig/pose.js';

const katalog = loadCatalog();
const looks = Object.fromEntries([...katalog.karakter].filter(([, k]) => !k.hanyaSuara));
const semuaLook = Object.keys(looks);
const TIGA = ['bimo', 'nek-ipah', 'raka'];
// anak dengan dewasa jangkung, dan kepala-kepala terlebar
const PASANGAN = [['balita', 'mas-jawa'], ['sosok', 'anak-laki'], ['pak-rt', 'bapak'], ['bimo', 'nek-ipah'], ['nek-ipah', 'raka'], ['raka', 'bimo']];
const GERAK = [...katalog.gerakKamera.keys()];
const LANGKAH = [0, 0.25, 0.5, 0.75, 1];

// orang: [karakter, posisi, aksi?]
function susun(latar, orang, shot = {}) {
  const meta = katalog.latar.get(latar);
  const pemain = orang.map(([karakter, posisi], i) => ({ karakter, posisi, ...meta.titik[posisi], hadap: i ? -1 : 1, tinggi: looks[karakter].badan.tinggi, kepala: rangka(looks[karakter]).kepalaRX, sisi: sisiKepala(looks[karakter]) }));
  const tl = {
    shots: [{ dari: 0, sampai: 4, adegan: 'a01', indeks: 0, latar, kamera: 'lebar', sasaran: null, gerakKamera: 'tetap', pembicara: null, efek: [], pemain, ...shot }],
    baris: [],
    aksi: orang.flatMap(([karakter, posisi, aksi]) => [{ t: 0, karakter, gerakan: posisi.startsWith('sofa') || meta.titik[posisi].dudukan ? 'duduk' : 'diam' }, ...(aksi ? [{ t: 0, karakter, ...aksi }] : [])]),
  };
  const pada = (u) => {
    const daftar = pemainPada(tl, u * 3.99, looks);
    const cam = shotCamera(tl.shots[0], u, daftar, meta);
    return { cam, meta, pemain: aturTempat(tl.shots[0], daftar) };
  };
  return { tl, pada };
}
// tempat kepala dan kaki persis seperti yang digambar panggung
function gambar(cam, p) {
  const { x, y, s } = project(cam, p.pose.x, p.pose.z), b = rangka(p.look), k = keRangka(p.look, p.pose, [0, b.kepalaY]);
  return { kakiY: y, x: x + k.x * s, y: y + k.y * s, rx: b.kepalaRX * s, ry: b.kepalaRY * s, s };
}
// jarak titik (rangka tokoh p) ke pusat kepala q pada layar; di bawah 1 = di dalam kepala
function keKepala(cam, p, titik, q) {
  const { x, y, s } = project(cam, p.pose.x, p.pose.z), k = keRangka(p.look, p.pose, titik), h = gambar(cam, q);
  return Math.hypot((x + k.x * s - h.x) / h.rx, (y + k.y * s - h.y) / h.ry);
}
const sapu = (fn) => { for (const gerakKamera of GERAK) for (const u of LANGKAH) fn(gerakKamera, u); };
const pasangan = (latar) => {
  const titik = Object.keys(katalog.latar.get(latar).titik);
  return titik.flatMap((a) => titik.filter((b) => b !== a).map((b) => [a, b]));
};

test('kamera dekat:<k> menaruh kepala k di 25-45% tinggi layar, untuk semua tinggi badan', () => {
  for (const latar of katalog.latar.keys()) for (const k of semuaLook) for (const posisi of Object.keys(katalog.latar.get(latar).titik)) {
    sapu((gerakKamera, u) => {
      const { cam, pemain } = susun(latar, [[k, posisi]], { kamera: 'dekat', sasaran: k, gerakKamera }).pada(u);
      const h = gambar(cam, pemain[0]), ket = `${latar} ${k} ${posisi} ${gerakKamera} u=${u}: ${h.y}`;
      assert.ok(h.y > 0.25 * 1920 && h.y < 0.45 * 1920, ket);
      assert.ok(h.x - h.rx > 0 && h.x + h.rx < 1080, ket);
      assert.ok(h.rx * 2 > 0.45 * 1080, `kepala terlalu kecil: ${ket}`);
    });
  }
});

test('kamera berdua memuat kedua kepala utuh di layar', () => {
  for (const latar of katalog.latar.keys()) for (const [a, b] of pasangan(latar)) for (const [i, [k, l]] of PASANGAN.entries()) {
    sapu((gerakKamera, u) => {
      const { cam, pemain } = susun(latar, [[k, a], [l, b]], { kamera: 'berdua', gerakKamera, indeks: i }).pada(u);
      for (const p of pemain) {
        const h = gambar(cam, p), ket = `${latar} ${p.karakter} di ${p.karakter === k ? a : b} (${a}/${b}) ${gerakKamera} u=${u}`;
        assert.ok(h.x - h.rx > 0 && h.x + h.rx < 1080 && h.y - h.ry > 0 && h.y + h.ry < 1500, ket);
      }
    });
  }
});

test('kamera berdua dengan 3 pemain memilih pembicara dan tetangganya; tanpa pembicara dua yang pertama', () => {
  const orang = [['bimo', 'kiri'], ['raka', 'kanan'], ['nek-ipah', 'tiang']];
  const tampak = (pembicara) => {
    const { cam, pemain } = susun('gang-malam', orang, { kamera: 'berdua', pembicara }).pada(0.5);
    return pemain.filter((p) => { const h = gambar(cam, p); return h.x - h.rx > 0 && h.x + h.rx < 1080; }).map((p) => p.karakter).sort();
  };
  assert.deepEqual(tampak('nek-ipah'), ['bimo', 'nek-ipah']);
  assert.deepEqual(tampak('raka'), ['bimo', 'raka']);
  assert.deepEqual(tampak('narrator'), ['bimo', 'raka']);
  assert.deepEqual(tampak(null), ['bimo', 'raka']);
});

test('kaki semua pemain di atas area subtitle pada kamera lebar', () => {
  for (const latar of katalog.latar.keys()) for (const kamera of ['lebar', 'rendah', 'atas']) for (const [a, b] of pasangan(latar)) {
    sapu((gerakKamera, u) => {
      const { cam, pemain } = susun(latar, [['bimo', a], ['nek-ipah', b]], { kamera, gerakKamera }).pada(u);
      for (const p of pemain) {
        const h = gambar(cam, p), ket = `${latar} ${kamera} ${p.karakter} ${a}/${b} ${gerakKamera} u=${u}`;
        assert.ok(h.kakiY < 1500 && h.y - h.ry > 100, `${ket}: kaki ${h.kakiY}, kepala ${h.y}`);
        assert.ok(h.x - h.rx > 0 && h.x + h.rx < 1080, ket);
      }
    });
  }
});

test('setiap latar punya titik kiri, kanan, tengah, dan minimal satu titik di balik benda', () => {
  assert.equal(katalog.latar.size, 13);
  for (const [id, { titik, permukaan }] of katalog.latar) {
    for (const n of ['kiri', 'kanan', 'tengah']) assert.ok(titik[n], `${id} ${n}`);
    assert.ok(titik.kiri.x < titik.tengah.x && titik.tengah.x < titik.kanan.x, id);
    assert.ok(Object.values(titik).some((t) => t.lapisan === 'belakang-benda'), id);
    for (const k of ['x', 'y', 'z']) assert.ok(Number.isFinite(permukaan[k]), `${id} permukaan.${k}`);
  }
});

test('kepala pemain di titik yang dipakai bersama tidak bertumpuk pada kamera lebar', () => {
  // semua gabungan 2-4 titik, kecuali yang ditolak validator lewat "menutupi"
  const susunan = [...katalog.latar].flatMap(([latar, { titik }]) => Object.keys(titik)
    .reduce((d, t) => [...d, ...d.map((s) => [...s, t])], [[]])
    .filter((s) => s.length > 1 && s.length < 5 && !s.some((a) => titik[a].menutupi?.some((b) => s.includes(b))))
    .map((s) => [latar, s]));
  for (const [latar, titik] of susunan) for (const tiga of [TIGA, ['pak-rt', 'bapak', 'bu-tetangga']]) for (let i = 0; i < 3; i++) for (const indeks of [0, 1]) {
    // empat tokoh: satu look dipakai dua kali dengan id berbeda
    looks.kembar = { ...looks[tiga[0]], id: 'kembar' };
    const orang = titik.map((t, j) => [[...tiga, 'kembar'][(i + j) % 4], t]);
    sapu((gerakKamera, u) => {
      const { cam, pemain } = susun(latar, orang, { gerakKamera, indeks }).pada(u);
      const h = pemain.map((p) => gambar(cam, p)).sort((a, b) => a.x - b.x);
      h.slice(1).forEach((b, j) => assert.ok((b.x - h[j].x) / (b.rx + h[j].rx) > 0.93, `${latar} ${titik} ${gerakKamera} u=${u} pasangan ${j}: ${(b.x - h[j].x) / (b.rx + h[j].rx)}`));
    });
  }
});

test('kamera berdua dengan satu pemain tidak gagal', () => {
  const { cam, pemain } = susun('gang-siang', [['bimo', 'kiri']], { kamera: 'berdua', pembicara: 'bimo' }).pada(0.5);
  const h = gambar(cam, pemain[0]);
  assert.ok(h.x - h.rx > 0 && h.x + h.rx < 1080 && h.y - h.ry > 0);
});

test('jalan ke balik pintu lewat bukaan pintu, di depan sofa dan tetangga yang duduk', () => {
  const { titik } = katalog.latar.get('ruang-tamu');
  for (const dari of ['sofa-kiri', 'sofa-kanan', 'kiri', 'tengah', 'kanan']) for (const [a, b] of [[dari, 'balik-pintu'], ['balik-pintu', dari]]) {
    const { tl } = susun('ruang-tamu', [['bimo', a]]);
    tl.shots[0].pemain[0].posisiBerikut = titik[b];
    tl.aksi = [{ t: 0, karakter: 'bimo', gerakan: 'jalan', ke: titik[b] }];
    const jejak = Array.from({ length: 180 }, (_, i) => pemainPada(tl, i / 30, looks)[0].pose);
    assert.ok(Math.hypot(jejak.at(-1).x - titik[b].x, jejak.at(-1).z - titik[b].z) < 1e-6, `${a} ke ${b} tidak sampai`);
    for (const { x, z } of jejak) {
      // bukaan pintu x 6.1..10.3 di dinding z -3.8; lengan kanan sofa x 1.8..2.9 sampai z -0.5
      if (z < -3.1) assert.ok(x > 7.1, `${a} ke ${b} menembus dinding di x ${x}`);
      if (x > 1.8 && x < 2.9) assert.ok(z > -0.5, `${a} ke ${b} menembus sofa di z ${z}`);
    }
  }
});

test('kamera bahu menaruh k besar di tepi depan dan lawan bicaranya di tengah', () => {
  for (const [latar, orang] of [['ruang-tamu', [['bimo', 'sofa-kiri'], ['raka', 'sofa-kanan'], ['nek-ipah', 'kanan']]], ['gang-siang', [['raka', 'kiri'], ['nek-ipah', 'kanan'], ['bimo', 'tiang']]]]) {
    for (const [k] of orang) sapu((gerakKamera, u) => {
      const { cam, pemain } = susun(latar, orang, { kamera: 'bahu', sasaran: k, gerakKamera }).pada(u);
      const dekat = pemain.find((p) => p.punggung), a = gambar(cam, dekat);
      assert.equal(dekat.karakter, k);
      const lawan = pemain.filter((p) => p !== dekat).map((p) => gambar(cam, p)).filter((h) => Math.abs(h.x - 540) < 300);
      assert.ok(lawan.some((h) => h.y > 400 && h.y < 1000 && h.x - h.rx > 0 && h.x + h.rx < 1080 && a.s > 1.4 * h.s && Math.abs(h.x - a.x) > a.rx + 0.4 * h.rx && Math.abs(a.x - 540) < 540 + 0.7 * a.rx), `${latar} ${k} ${gerakKamera} u=${u}`);
    });
  }
});

test('kamera detail memusatkan properti di tangan pemegangnya, atau di permukaan latar', () => {
  const shot = { kamera: 'detail', sasaran: 'surat' };
  for (const k of semuaLook) {
    const { cam, pemain } = susun('gang-siang', [[k, 'tiang', { properti: 'surat' }], ['raka', 'kanan']].slice(0, k === 'raka' ? 1 : 2), shot).pada(0.5);
    const p = pemain.find((q) => q.properti === 'surat'), { x, y, s } = project(cam, p.pose.x, p.pose.z);
    const [l, r] = [p.pose.tanganL, p.pose.tanganR].map((h) => keRangka(p.look, p.pose, h));
    assert.ok(Math.abs(x + ((l.x + r.x) / 2) * s - 540) < 60 && Math.abs(y + l.y * s - 800) < 60, k);
  }
  for (const k of semuaLook) sapu((gerakKamera, u) => {
    const { cam, pemain: [p] } = susun('ruang-tamu', [[k, 'kanan', { properti: 'surat' }]], { ...shot, gerakKamera }).pada(u);
    // tepi bawah mulut yang terbuka penuh, 140 satuan di bawah pusat kepala
    const { y, s } = project(cam, p.pose.x, p.pose.z), mulut = keRangka(p.look, p.pose, [0, rangka(p.look).kepalaY + 140]);
    assert.ok(y + mulut.y * s < 0, `mulut ${k} terlihat, ${gerakKamera} u=${u}: ${y + mulut.y * s}`);
  });
  const { cam, meta: { permukaan } } = susun('ruang-tamu', [['bimo', 'kiri']], shot).pada(1);
  const q = project(cam, permukaan.x, permukaan.z, permukaan.y);
  assert.ok(Math.abs(q.x - 540) < 60 && q.y > 700 && q.y < 1000 && q.s > 3.5);
});

test('properti dipegang pengambil terakhir di adegan itu', () => {
  const { tl } = susun('gang-siang', [['bimo', 'kiri'], ['raka', 'kanan']]);
  tl.aksi = [{ t: 0, karakter: 'bimo', properti: 'surat' }, { t: 2, karakter: 'raka', properti: 'surat' }];
  const pegang = (t) => pemainPada(tl, t, looks).map((p) => p.properti);
  assert.deepEqual(pegang(1), ['surat', undefined]);
  assert.deepEqual(pegang(3), [undefined, 'surat']);
});

test('kamera mengikuti tokoh yang berjalan dengan halus, dan kamera lebar tidak ikut bergerak', () => {
  for (const kamera of ['dekat', 'lebar']) {
    const { tiang } = katalog.latar.get('gang-siang').titik;
    const { tl, pada } = susun('gang-siang', [['bimo', 'kiri'], ['raka', 'kanan']], { kamera, sasaran: kamera === 'dekat' ? 'bimo' : null });
    tl.shots[0].pemain[0].posisiBerikut = { posisi: 'tiang', ...tiang };
    tl.aksi = [{ t: 0.3, karakter: 'bimo', gerakan: 'jalan', ke: { x: tiang.x, z: tiang.z } }];
    const cams = Array.from({ length: 120 }, (_, i) => pada(i / 119).cam);
    const geser = Math.abs(cams.at(-1).x - cams[0].x);
    assert.ok(kamera === 'dekat' ? geser > 200 : geser < 5, `${kamera}: ${geser}`);
    cams.slice(1).forEach((c, i) => assert.ok(Math.abs(c.x - cams[i].x) < 20 && Math.abs(c.zoom / cams[i].zoom - 1) < 0.03, `${kamera} frame ${i}`));
  }
});

test('kamera tidak melompat saat salah satu dari tiga tokoh berjalan, untuk semua kamera', () => {
  const { titik } = katalog.latar.get('gang-siang');
  for (const { id: kamera, target } of katalog.kamera.values()) for (const jalan of TIGA) for (const sasaran of target === 'karakter' ? TIGA : ['surat']) for (const pembicara of [null, ...TIGA]) {
    const { tl, pada } = susun('gang-siang', [['bimo', 'kiri'], ['raka', 'kanan'], ['nek-ipah', 'tengah', { properti: 'surat' }]], { kamera, sasaran, pembicara });
    const ke = titik[jalan === 'bimo' ? 'kanan' : 'tiang'];
    tl.shots[0].pemain.find((p) => p.karakter === jalan).posisiBerikut = ke;
    tl.aksi.push({ t: 0.3, karakter: jalan, gerakan: 'jalan', ke: { x: ke.x, z: ke.z } });
    const cams = Array.from({ length: 120 }, (_, i) => pada(i / 119).cam);
    cams.slice(1).forEach((c, i) => assert.ok(Math.abs(c.x - cams[i].x) < 30 && Math.abs(c.yaw - cams[i].yaw) < 0.01 && Math.abs(c.zoom / cams[i].zoom - 1) < 0.04, `${kamera}:${sasaran} ${jalan} berjalan, frame ${i}: ${JSON.stringify([cams[i], c])}`));
  }
});

test('kamera selalu di atas tanah dan rendah/atas berbeda sudut', () => {
  const y = {};
  for (const latar of katalog.latar.keys()) for (const kamera of ['lebar', 'rendah', 'atas', 'dekat', 'sangat-dekat']) sapu((gerakKamera, u) => {
    const { cam } = susun(latar, [['nek-ipah', 'kiri'], ['bimo', 'kanan']], { kamera, gerakKamera, sasaran: 'nek-ipah' }).pada(u);
    y[kamera] = letak(cam).posisi[1];
    assert.ok(y[kamera] > 0.4, `${latar} ${kamera}: ${y[kamera]}`);
  });
  assert.ok(y.rendah < 2.5 && y.atas > y.lebar + 4, JSON.stringify(y));
});

test('registri latar dan properti mutakhir', () => {
  for (const dir of ['sets', 'props']) assert.equal(readFileSync(new URL(`../library/${dir}/index.js`, import.meta.url), 'utf8'), isiRegistri(`${dir}/`));
});

test('menunjuk tidak menaruh tangan di wajah lawan, berdiri maupun duduk', () => {
  for (const [latar, a, b] of [['ruang-tamu', 'kiri', 'tengah'], ['ruang-tamu', 'kiri', 'kanan'], ['ruang-tamu', 'sofa-kiri', 'sofa-kanan'], ['ruang-tamu', 'sofa-kanan', 'kanan'], ['gang-siang', 'tengah', 'kanan']]) {
    for (const k of semuaLook) for (const l of semuaLook) for (const kiri of k === l ? [] : [true, false]) {
      const tunjuk = { t: 0.3, gerakan: 'menunjuk' }, [m, n] = kiri ? [0, 1] : [1, 0];
      const adegan = susun(latar, [[k, a, kiri && tunjuk], [l, b, !kiri && tunjuk]]);
      for (const kamera of ['berdua', 'lebar']) {
        adegan.tl.shots[0].kamera = kamera;
        const { cam, pemain } = adegan.pada(0.28), p = pemain[m], h = p.pose.hadap, tangan = p.pose[h > 0 ? 'tanganR' : 'tanganL'];
        assert.ok(p.pose.tunjuk > 0.9);
        for (const titik of [tangan, [tangan[0] + 40 * h, tangan[1] - 9]]) {
          const d = keKepala(cam, p, titik, pemain[n]);
          assert.ok(d > 1.05, `${kamera} ${latar} ${a}-${b}: ${p.look.id} menunjuk ${pemain[n].look.id}, jarak ${d.toFixed(2)}`);
        }
      }
    }
  }
});

test('kamera berdua memuat kuncir dan ikat kepala utuh', () => {
  for (const [latar, a, b] of [['ruang-tamu', 'kiri', 'tengah'], ['gang-siang', 'kiri', 'kanan']]) for (const [id, ujung] of [['anak-perempuan', 246], ['penjual-warung', 234]]) {
    for (const lain of ['ibu', 'balita']) for (const orang of [[[id, a], [lain, b]], [[lain, a], [id, b]]]) for (const indeks of [0, 1]) {
      const { cam, pemain } = susun(latar, orang, { kamera: 'berdua', indeks }).pada(0.5), p = pemain.find((q) => q.look.id === id), h = gambar(cam, p), r = (ujung / 158) * h.rx;
      assert.ok((id === 'penjual-warung' || h.x - r > 0) && h.x + r < 1080, `${id} dengan ${lain}: ${h.x - r}..${h.x + r}`);
    }
  }
});
