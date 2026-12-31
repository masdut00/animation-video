import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCatalog } from '../library/catalog.mjs';
import { isiRegistri } from '../library/registri.mjs';
import gerakan from '../library/gestures/index.js';
import { buildTimeline, idBaris } from '../mcp/lib/timeline.mjs';
import { blink } from '../engines/animation/src/motion.js';
import { EKSPRESI, RENTANG, benih, poseAt, posisiTangan, rangka, shotPada } from '../engines/animation/src/rig/pose.js';

const katalog = loadCatalog();
const looks = [...katalog.karakter.values()].filter((k) => !k.hanyaSuara);
const semuaGerakan = Object.keys(gerakan);
const F = 1 / 30;

const adegan = (karakter, aksi, lain = {}) => ({
  fps: 30,
  shots: [{
    dari: 0, sampai: 8, adegan: 'a01', indeks: 0,
    pemain: [{ karakter, posisi: 'kiri', x: -1.4, z: 0.3, lapisan: 'tengah', hadap: 1, ...lain.pemain }],
  }],
  baris: lain.baris ?? [],
  aksi: aksi.map((a) => ({ karakter, ...(['jalan', 'lari'].includes(a.gerakan) && { ke: { x: 2, z: 0 } }), ...a })),
});

// Lonjakan terbesar antar dua frame, sebagai bagian dari rentang kunci.
function periksaHalus(a, b, look, ket) {
  const berkedip = [a, b].some((p) => blink(p.t, benih(look.id)) > 0);
  for (const [kunci, r] of Object.entries(RENTANG)) {
    if (kunci === 'mata' && berkedip) continue;
    [a[kunci]].flat().forEach((v, i) => {
      const [bawah, atas] = Array.isArray(r[0]) ? r[i] : r;
      const ubah = Math.abs([b[kunci]].flat()[i] - v) / (atas - bawah);
      assert.ok(ubah < 0.25, `${ket}: ${kunci}[${i}] berubah ${(ubah * 100).toFixed(0)}% pada t=${b.t.toFixed(2)}`);
    });
  }
  const jangkau = 4 * rangka(look).lengan;
  for (const k of ['tanganL', 'tanganR']) {
    const ubah = Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]) / jangkau;
    assert.ok(ubah < 0.25, `${ket}: ${k} berubah ${(ubah * 100).toFixed(0)}% pada t=${b.t.toFixed(2)}`);
  }
}
const periksaAngka = (p, ket) => Object.entries(p).forEach(([k, v]) => [v].flat().forEach((n) =>
  assert.ok(typeof n === 'string' || Number.isFinite(n), `${ket}: ${k} bukan angka`)));
const jarakBahu = (p, look, k) => {
  const b = rangka(look);
  return Math.hypot(p[k][0] - (k === 'tanganL' ? -b.bahuX : b.bahuX), p[k][1] - b.bahuY);
};

test('pose murni: dua panggilan sama hasilnya sama', () => {
  for (const look of looks) {
    const tl = adegan(look.id, semuaGerakan.map((id, i) => ({ t: i * 0.6, gerakan: id, ekspresi: Object.keys(EKSPRESI)[i % 8] })));
    const beku = JSON.stringify(tl);
    const urut = Array.from({ length: 80 }, (_, i) => poseAt(tl, look.id, i * 0.1, look));
    const mundur = Array.from({ length: 80 }, (_, i) => poseAt(tl, look.id, (79 - i) * 0.1, look)).reverse();
    assert.deepEqual(urut, mundur);
    assert.equal(JSON.stringify(tl), beku);
  }
});

test('perpindahan gerakan tidak melompat', () => {
  // tiga tokoh per pasangan gerakan, bergiliran, sehingga semua tokoh ikut teruji;
  // UJI_LENGKAP=1 menguji semua tokoh pada semua pasangan (sekitar 7 menit)
  let giliran = 0;
  for (const duduk of [false, true]) for (const a of semuaGerakan) for (const b of semuaGerakan) {
    for (let n = 0; n < (process.env.UJI_LENGKAP ? looks.length : 3); n++) {
      const look = looks[giliran++ % looks.length];
      const ket = `${look.id} ${duduk ? 'duduk ' : ''}${a} -> ${b}`;
      const tl = adegan(look.id, [
        ...(duduk ? [{ t: 0, gerakan: 'duduk' }] : []),
        { t: 0.5, gerakan: a }, { t: 0.62, gerakan: b }, { t: 1.4, gerakan: a },
      ]);
      let lalu = poseAt(tl, look.id, 0, look);
      for (let i = 1; i < 105; i++) {
        const p = poseAt(tl, look.id, i * F, look);
        periksaAngka(p, ket);
        periksaHalus(lalu, p, look, ket);
        lalu = p;
      }
    }
  }
});

test('perpindahan ekspresi dan arah hadap tidak melompat', () => {
  const [look] = looks;
  for (const a of Object.keys(EKSPRESI)) for (const b of Object.keys(EKSPRESI)) {
    const tl = adegan(look.id, [{ t: 0, ekspresi: a }, { t: 1, ekspresi: b }]);
    tl.shots[0].sampai = 1.1;
    tl.shots.push({ ...tl.shots[0], dari: 1.1, sampai: 9, pemain: [{ ...tl.shots[0].pemain[0], hadap: -1 }] });
    for (let i = 1; i < 60; i++) {
      periksaHalus(poseAt(tl, look.id, (i - 1) * F, look), poseAt(tl, look.id, i * F, look), look, `${a} -> ${b}`);
    }
  }
});

test('tangan tidak pernah melebihi panjang lengan, semua gerakan x semua karakter', () => {
  for (const look of looks) {
    const b = rangka(look);
    for (const id of semuaGerakan) {
      const tl = adegan(look.id, [{ t: 0.3, gerakan: id }]);
      for (let i = 0; i < 90; i++) {
        const t = i * F;
        const p = poseAt(tl, look.id, t, look);
        const mentah = gerakan[id].pose(t, { t, badan: b, posisi: { x: 0, z: 0 }, posisiBerikut: { x: 2, z: 0 }, energi: 1, tempuh: t * 200, samping: 1 });
        for (const k of ['tanganL', 'tanganR']) {
          assert.ok(jarakBahu(p, look, k) <= 2 * b.lengan + 1e-6, `${look.id} ${id} ${k}`);
          assert.ok(jarakBahu(mentah, look, k) <= 2 * b.lengan, `sasaran ${look.id} ${id} ${k} di luar jangkauan`);
        }
      }
    }
  }
});

test('tangan tidak menutupi wajah', () => {
  for (const look of looks) for (const id of semuaGerakan) for (const duduk of [false, true]) {
    const b = rangka(look);
    const tl = adegan(look.id, [...(duduk ? [{ t: 0, gerakan: 'duduk' }] : []), { t: 0.3, gerakan: id }]);
    for (let i = 0; i < 90; i++) {
      const p = poseAt(tl, look.id, i * F, look);
      for (const k of ['tanganL', 'tanganR']) {
        const jauh = Math.hypot((p[k][0] - p.toleh * 40 * b.kepala) / (92 * b.kepala), (p[k][1] - b.kepalaY - 10) / (90 * b.kepala));
        assert.ok(jauh > 1, `${look.id} ${id} ${k} di wajah pada t=${(i * F).toFixed(2)}`);
      }
    }
  }
});

test('hanya karakter yang bicara membuka mulut', () => {
  const tl = adegan('bimo', [{ t: 0, gerakan: 'tertawa', ekspresi: 'panik' }], {
    baris: [{ dari: 1, sampai: 3, karakter: 'raka', rms: Array(60).fill(0.8) }],
  });
  tl.shots[0].pemain.push({ karakter: 'raka', posisi: 'kanan', x: 2, z: 0, lapisan: 'tengah', hadap: -1 });
  const [bimo, raka] = ['bimo', 'raka'].map((id) => katalog.karakter.get(id));
  for (let t = 1; t <= 3; t += F) assert.equal(poseAt(tl, 'bimo', t, bimo).mulut, 0);
  assert.ok(poseAt(tl, 'raka', 2, raka).mulut > 0.5);
  assert.equal(poseAt(tl, 'raka', 0.5, raka).mulut, 0);
  assert.equal(poseAt(tl, 'raka', 3.5, raka).mulut, 0);
  assert.ok(poseAt(tl, 'bimo', 0.5, bimo).mulut > 0.1, 'saat tidak ada dialog, panik boleh menganga');
});

test('mulut tidak berkedut di jeda antar baris', () => {
  const rms = Array(60).fill(0.8);
  const tl = adegan('bimo', [{ t: 0, ekspresi: 'panik' }], {
    baris: [{ dari: 1, sampai: 3, karakter: 'raka', rms }, { dari: 3.35, sampai: 5.35, karakter: 'raka', rms }],
  });
  for (let t = 3; t < 3.35; t += F) assert.equal(poseAt(tl, 'bimo', t, katalog.karakter.get('bimo')).mulut, 0);
});

test('gerakan sekali pakai di awal adegan tetap berangkat dari diam', () => {
  const [look] = looks;
  const tangan = (aksi, t) => poseAt(adegan(look.id, aksi), look.id, t, look).tanganR;
  const kaget = [{ t: 0, gerakan: 'kaget' }];
  assert.deepEqual(tangan(kaget, 0), tangan([], 0));
  assert.ok(tangan(kaget, 0.3)[1] < tangan([], 0.3)[1] - 150);
});

test('jalan memindahkan karakter dari posisi ke posisiBerikut', () => {
  const [look] = looks;
  const tl = adegan(look.id, [{ t: 1, gerakan: 'jalan', ke: { x: -3, z: -0.9 } }], {
    pemain: { posisiBerikut: { posisi: 'tiang', x: -3, z: -0.9, lapisan: 'belakang-benda' } },
  });
  tl.shots[0].sampai = 4;
  tl.shots.push({ ...tl.shots[0], dari: 4, sampai: 8, pemain: [{ karakter: look.id, posisi: 'tiang', x: -3, z: -0.9, lapisan: 'belakang-benda', hadap: 1 }] });
  const di = (t) => poseAt(tl, look.id, t, look);
  assert.deepEqual([di(1).x, di(1).z, di(1).lapisan], [-1.4, 0.3, 'tengah']);
  for (const t of [4 - F, 4, 6, 9]) assert.deepEqual([di(t).x, di(t).z, di(t).lapisan], [-3, -0.9, 'belakang-benda']);
  let x = di(1).x;
  for (let t = 1; t < 4; t += F) { assert.ok(di(t).x <= x + 1e-9); x = di(t).x; }
  assert.equal(di(1.5).hadap, -1);
  assert.ok(di(1.5).toleh < -0.4 && di(5.5).toleh > 0, 'menghadap arah jalan, lalu kembali ke arah shot');
  const angkat = Array.from({ length: 30 }, (_, i) => di(1 + i * F).kakiL[1]);
  assert.ok(Math.min(...angkat) < -15, 'kaki terangkat');
});

test('telapak yang menapak tidak bergeser saat berjalan', () => {
  for (const look of looks) for (const x of [2, -4]) {
    const tl = adegan(look.id, [{ t: 0, gerakan: 'jalan', ke: { x, z: 0.3 } }]);
    const di = (t) => poseAt(tl, look.id, t, look);
    for (let t = 0.3; t < 1.1; t += F) {
      const [a, b] = [di(t), di(t + F)];
      const geser = ['kakiL', 'kakiR'].filter((k) => a[k][1] === 0 && b[k][1] === 0)
        .map((k) => Math.abs((b.x - a.x) * 100 + b[k][0] - a[k][0]));
      assert.ok(geser.every((g) => g < 1), `${look.id} bergeser ${geser}`);
    }
  }
});

test('jalan yang mulai di ujung shot tetap sampai, tanpa melompat', () => {
  const [look] = looks;
  const tl = adegan(look.id, [{ t: 1.6, gerakan: 'jalan', ke: { x: 3, z: 0.3 } }, { t: 1.9, gerakan: 'bicara' }]);
  tl.shots[0].sampai = 2;
  tl.shots.push({ ...tl.shots[0], dari: 2, sampai: 8, pemain: [{ ...tl.shots[0].pemain[0], x: 3 }] });
  let lalu = poseAt(tl, look.id, 1.5, look);
  for (let t = 1.5 + F; t < 5; t += F) {
    const p = poseAt(tl, look.id, t, look);
    assert.ok(Math.abs(p.x - lalu.x) < 0.25);
    periksaHalus(lalu, p, look, 'jalan di ujung shot');
    lalu = p;
  }
  assert.equal(lalu.x, 3);
});

test('duduk bertahan melewati gerakan lain sampai jalan atau adegan baru', () => {
  const [look] = looks;
  const tl = adegan(look.id, [{ t: 0, gerakan: 'duduk' }, { t: 1, gerakan: 'menunjuk' }, { t: 3, gerakan: 'bersandar' }, { t: 5, gerakan: 'jalan' }]);
  tl.shots.push({ ...tl.shots[0], adegan: 'a02', dari: 8, sampai: 12 });
  tl.aksi.push({ t: 7.5, karakter: look.id, gerakan: 'duduk' });
  const duduk = (t) => poseAt(tl, look.id, t, look).duduk;
  for (const t of [0, 0.5, 1.5, 2.8, 4.9]) assert.ok(duduk(t) > 0.95, `duduk pada ${t}`);
  assert.ok(duduk(6) < 0.05);
  assert.equal(duduk(8), 0);
});

test('duduk di tengah jalan menunggu sampai tiba, gerakan lain tetap pada waktunya', () => {
  const jalan = (t, x) => ({ t, gerakan: 'jalan', ke: { x, z: 0.3 } });
  const duduk = (t) => ({ t, gerakan: 'duduk' });
  const menunjuk = (t) => ({ t, gerakan: 'menunjuk' });
  const kasus = [
    { nama: 'gerakan saat berjalan', aksi: [jalan(0.5, 3), duduk(1), menunjuk(1.2)], tunjuk: 1.8, dudukPada: 4 },
    { nama: 'jalan baru membatalkan duduk', aksi: [jalan(0.5, 6), duduk(1), menunjuk(1.2), jalan(2.5, -3)], tunjuk: 1.8 },
    { nama: 'tiba setelah adegan habis', aksi: [jalan(6.5, 7.6), duduk(7), menunjuk(7.1)], tunjuk: 7.7 },
    { nama: 'dua gerakan sesudah duduk', aksi: [jalan(0.5, 6), duduk(1), menunjuk(1.2), { t: 2, gerakan: 'bersandar' }], tunjuk: 1.8, dudukPada: 5.5 },
  ];
  for (const look of looks) for (const { nama, aksi, tunjuk, dudukPada } of kasus) {
    const di = (t) => poseAt(adegan(look.id, aksi), look.id, t, look);
    const ket = `${look.id}: ${nama}`;
    assert.ok(di(tunjuk).tunjuk > 0.9, `${ket}: menunjuk tidak terlihat`);
    let lalu = di(0);
    for (let i = 1; i < 240; i++) {
      const p = di(i * F);
      periksaHalus(lalu, p, look, ket);
      if (p.x !== lalu.x || !dudukPada) assert.equal(lalu.duduk, 0, `${ket}: duduk sebelum tiba pada t=${lalu.t.toFixed(2)}`);
      lalu = p;
    }
    if (dudukPada) assert.ok(di(dudukPada).duduk > 0.95, `${ket}: tidak duduk setelah tiba`);
  }
  const [look] = looks;
  const akhir = (aksi) => poseAt(adegan(look.id, aksi), look.id, 7, look);
  // sisa ayunan pegas 1e-6 boleh berbeda
  akhir(kasus[3].aksi).tanganL.forEach((v, i) => assert.ok(Math.abs(v - akhir([duduk(0), { t: 2, gerakan: 'bersandar' }]).tanganL[i]) < 0.01, 'bersandar bertahan setelah duduk'));
});

test('jalan tanpa jarak di awal adegan kembali diam', () => {
  const [look] = looks;
  const tl = adegan(look.id, [{ t: 0, gerakan: 'jalan', ke: { x: -1.4, z: 0.3 } }]);
  assert.deepEqual(poseAt(tl, look.id, 3, look), poseAt(adegan(look.id, []), look.id, 3, look));
});

test('jalan yang digantikan jalan baru tidak terus melangkah di tempat', () => {
  const [look] = looks;
  const tl = adegan(look.id, [
    { t: 0, gerakan: 'jalan', ke: { x: 6, z: 0.3 } }, { t: 1, gerakan: 'jalan', ke: { x: 1, z: 0.3 } },
  ]);
  let lalu = poseAt(tl, look.id, 0, look);
  for (let i = 1; i < 110; i++) {
    const p = poseAt(tl, look.id, i * F, look);
    periksaHalus(lalu, p, look, 'jalan digantikan');
    if (p.t > 2) assert.ok(p.x === 1 && p.kakiL[1] === 0 && p.kakiR[1] === 0, `melangkah di tempat pada t=${p.t.toFixed(2)}`);
    lalu = p;
  }
});

test('gerakan sekali pakai kembali diam, gerakan tahan tetap', () => {
  const [look] = looks;
  const beda = (id, t) => {
    const a = poseAt(adegan(look.id, [{ t: 0.5, gerakan: id }]), look.id, t, look);
    const b = poseAt(adegan(look.id, []), look.id, t, look);
    return Math.hypot(a.tanganR[0] - b.tanganR[0], a.tanganR[1] - b.tanganR[1]);
  };
  assert.ok(beda('menunjuk', 1.3) > 60 && beda('menunjuk', 3.5) < 2);
  assert.ok(beda('lipat-tangan', 7) > 60);
});

test('aksi hanya berpengaruh sejak waktunya, ekspresi tidak memotong gerakan', () => {
  const [look] = looks;
  const tanpa = adegan(look.id, [{ t: 0, gerakan: 'bicara' }]);
  const dengan = adegan(look.id, [{ t: 0, gerakan: 'bicara' }, { t: 2, ekspresi: 'marah' }]);
  assert.deepEqual(poseAt(tanpa, look.id, 1.99, look), poseAt(dengan, look.id, 1.99, look));
  assert.deepEqual(poseAt(tanpa, look.id, 3, look).tanganR, poseAt(dengan, look.id, 3, look).tanganR);
});

test('alis marah menukik ke dalam, panik dan sedih naik di dalam', () => {
  const [look] = looks;
  const alis = (ekspresi) => poseAt(adegan(look.id, [{ t: 0, ekspresi }]), look.id, 0, look).alisMiring;
  assert.ok(alis('marah') > 8);
  assert.ok(alis('panik') < -8 && alis('sedih') < -8);
});

test('kedipan dan ayunan berbeda tiap karakter', () => {
  const jejak = looks.map((l) => {
    const p = Array.from({ length: 90 }, (_, i) => poseAt(adegan(l.id, []), l.id, i * F, l));
    return [p.map((q) => q.mata < 0.3), p.map((q) => q.pinggulX.toFixed(1))].map(String);
  });
  for (const i of [0, 1]) assert.equal(new Set(jejak.map((j) => j[i])).size, looks.length);
});

test('posisi tangan mengikuti badan yang miring dan bergeser', () => {
  const [look] = looks;
  const p = { ...poseAt(adegan(look.id, []), look.id, 0, look), udara: 0, tekan: 0, pinggulX: 20, miring: 90, tanganR: [100, 0] };
  const { x, y } = posisiTangan(look, p);
  assert.ok(Math.abs(x - 20) < 1e-9 && Math.abs(y + rangka(look).kaki - 100) < 1e-9);
});

test('episode contoh utuh: semua frame berisi angka dan mulus di dalam adegan', () => {
  const sb = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
  const suara = new Map(sb.adegan.flatMap((a) => a.shot.flatMap((s, i) => (s.dialog
    ? [[idBaris(a.id, i), { file: 'x.wav', durasi: 4.2, hening: [], rms: Array.from({ length: 126 }, (_, f) => 0.4 - 0.4 * Math.cos((2 * Math.PI * f) / 21)) }]] : []))));
  const tl = buildTimeline(sb, suara, katalog);
  for (const look of looks) {
    let lalu = null;
    let adeganLalu;
    for (let f = 0; f < tl.frames; f++) {
      const p = poseAt(tl, look.id, f * F, look);
      const { adegan: ini } = shotPada(tl, f * F);
      if (p) periksaAngka(p, look.id);
      if (p && lalu && ini === adeganLalu) periksaHalus(lalu, p, look, look.id);
      [lalu, adeganLalu] = [p, ini];
    }
  }
});

test('registri gerakan mutakhir dan cocok dengan gerakan.json serta expressions.json', () => {
  assert.equal(readFileSync(new URL('../library/gestures/index.js', import.meta.url), 'utf8'), isiRegistri('gestures/'));
  assert.deepEqual(semuaGerakan.toSorted(), [...katalog.gerakan.keys()].toSorted());
  for (const [id, meta] of katalog.gerakan) {
    assert.equal(gerakan[id].id, id);
    assert.equal(gerakan[id].durasi, meta.durasi, id);
  }
  assert.deepEqual(Object.keys(EKSPRESI).toSorted(), [...katalog.ekspresi.keys()].toSorted());
});
