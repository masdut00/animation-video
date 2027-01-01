import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from '../library/catalog.mjs';
import { SIAP, antisipasi } from '../engines/animation/src/motion.js';
import { benih, keRangka, poseAt, rangka, tinggiPinggul } from '../engines/animation/src/rig/pose.js';
import { lambai, lentur, susulan } from '../engines/animation/src/rig/susulan.js';

const katalog = loadCatalog();
const looks = [...katalog.karakter.values()].filter((k) => !k.hanyaSuara);
const F = 1 / 30;

// orang: [{ look, aksi, x, z, hadap, ... }], satu shot 9 detik
const panggung = (...orang) => ({
  shots: [{ dari: 0, sampai: 9, adegan: 'a01', indeks: 0, pemain: orang.map(({ look, aksi, ...o }) => ({ karakter: look.id, x: 0, z: 0, lapisan: 'tengah', hadap: 1, ...o })) }],
  baris: [],
  aksi: orang.flatMap(({ look, aksi = [] }) => aksi.map((a) => ({ karakter: look.id, ...a }))).sort((a, b) => a.t - b.t),
});
const rekam = (tl, look, dari, n) => Array.from({ length: n }, (_, i) => poseAt(tl, look.id, (dari + i) * F, look));
// Selisih terhadap adegan yang sama tanpa aksi itu, karena napas dan ayunan diam tidak pernah berhenti. Aksi mulai di detik 1.
function akibat(look, aksi, ukur, { awal = [], n = 60, ...tempat } = {}) {
  const [a, b] = [[...awal, { t: 1, ...aksi }], awal].map((d) => rekam(panggung({ look, aksi: d, ...tempat }), look, 30, n).map((p) => ukur(p, look)));
  return a.map((v, i) => v - b[i]);
}
const tinggi = (p, look) => tinggiPinggul(rangka(look), p);
const puncak = (v, arah = 1) => v.reduce((m, x, i) => (x * arah > v[m] * arah ? i : m), 0);

test('gerakan besar diawali gerak berlawanan 2-5 frame', () => {
  const miring = (p) => p.miring;
  const kasus = {
    kaget: [{}, tinggi, 1, 8],
    menunjuk: [{}, (p, look) => keRangka(look, p, p[p.hadap > 0 ? 'tanganR' : 'tanganL']).x, 1, 15],
    lari: [{ ke: { x: 6, z: 0 } }, miring, 1, 4],
    // bangkit dimulai dengan membungkuk ke depan sebelum badan tegak lagi
    berdiri: [{}, miring, -1, 5],
    jatuh: [{}, miring, -1, 4],
  };
  for (const look of looks) for (const [gerakan, [lain, ukur, arah, minimal]] of Object.entries(kasus)) for (const hadap of [1, -1]) {
    const kanan = ukur === tinggi ? 1 : hadap, ket = `${look.id} ${gerakan} hadap ${hadap}`;
    const batas = ukur === tinggi ? minimal * Math.min(1, look.badan.tinggi) : minimal;
    const ke = lain.ke && { x: lain.ke.x * hadap, z: 0 };
    const v = akibat(look, { gerakan, ...lain, ...(ke && { ke }) }, ukur, { hadap, awal: gerakan === 'berdiri' ? [{ t: 0, gerakan: 'duduk' }] : [], n: 20 }).map((x) => x * arah * kanan);
    const balik = puncak(v.slice(0, 10), -1);
    assert.ok(v[0] === 0, ket);
    assert.ok(balik >= 2 && balik <= 5 && v[balik] < -batas, `${ket}: ${v.slice(0, 10).map((x) => x.toFixed(1))}`);
    // tempat duduk setinggi setengah kaki, karena sofa lebih tinggi daripada pinggul balita
    const kakinya = rangka(look).kaki;
    if (gerakan === 'berdiri') assert.ok(akibat(look, { gerakan }, tinggi, { hadap, dudukan: kakinya / 200, awal: [{ t: 0, gerakan: 'duduk' }] })[15] > 0.4 * kakinya, ket);
    else assert.ok(v[balik + 8] > 0, `${ket}: gerak utama tidak berangkat`);
  }
  assert.ok(antisipasi(SIAP, 10, 0.5) === -5 && antisipasi(0, 10, 1) + antisipasi(0.5, 10, 1) === 0);
});

test('saat jalan, pinggul berada di atas kaki tumpu', () => {
  // selisih <= 25% lebar langkah, saat kaki ayun melewati kaki tumpu
  for (const look of looks) for (const ke of [{ x: 6, z: 0 }, { x: -6, z: 0 }, { x: 0.01, z: 6 }]) {
    const p = rekam(panggung({ look, aksi: [{ t: 0, gerakan: 'jalan', ke }] }), look, 12, 45);
    const lebar = Math.max(...p.map((q) => Math.abs(q.kakiL[0] - q.kakiR[0])));
    let tumpuan = 0;
    p.slice(1, -1).forEach((q, i) => {
      const [k, a] = q.kakiL[1] === 0 ? ['kakiL', 'kakiR'] : ['kakiR', 'kakiL'];
      if (q[k][1] !== 0 || q[a][1] > p[i][a][1] || q[a][1] > p[i + 2][a][1] || q[a][1] > -20 * Math.min(1, look.badan.tinggi)) return;
      tumpuan++;
      assert.ok(Math.abs(q.pinggulX - q[k][0]) <= 0.25 * lebar, `${look.id} ke ${ke.x},${ke.z} t=${q.t.toFixed(2)}: ${q.pinggulX} di atas ${q[k][0]}, langkah ${lebar}`);
    });
    assert.ok(tumpuan >= 3, `hanya ${tumpuan} langkah`);
  }
});

test('telapak kaki tumpu tidak bergeser di lantai saat jalan dan lari', () => {
  for (const look of looks) for (const [gerakan, x] of [['jalan', 5], ['jalan', -3], ['lari', 8], ['lari', -5]]) {
    const p = rekam(panggung({ look, aksi: [{ t: 0.5, gerakan, ke: { x, z: 0 } }] }), look, 0, 120);
    let menapak = 0;
    p.slice(1).forEach((q, i) => {
      for (const k of ['kakiL', 'kakiR']) {
        if (p[i][k][1] || q[k][1] || p[i].udara > 0.01 || q.udara > 0.01) continue;
        const geser = Math.abs((q.x - p[i].x) * 100 + q[k][0] - p[i][k][0]);
        if (Math.abs(q.x - p[i].x) > 0.03) menapak++;
        assert.ok(geser < 1, `${look.id} ${gerakan} ${x} ${k} t=${q.t.toFixed(2)} bergeser ${geser.toFixed(1)}`);
      }
    });
    assert.ok(menapak > 12, `${gerakan} hanya menapak ${menapak} frame`);
    assert.equal(p.at(-1).x, x);
    if (gerakan === 'lari') assert.ok(p.some((q) => q.udara > 8), 'lari punya saat melayang');
  }
});

test('rambut, kerudung, rok, dan tangan mencapai puncak setelah badan', () => {
  for (const look of looks) for (const arah of [1, -1]) {
    // berhenti berjalan: badan tiba, lalu rambut, tepi kerudung (rambut) dan ujung kain (kain) masih terlempar ke depan
    const jalan = { gerakan: 'jalan', ke: { x: 3 * arah, z: 0 } };
    const badan = puncak(akibat(look, jalan, (p) => p.x * 100 + p.pinggulX), arah);
    for (const k of ['kain', 'rambut']) {
      const v = akibat(look, jalan, (p) => p[k], { n: 90 }), sesudah = badan - 4 + puncak(v.slice(badan - 4), arah), jeda = sesudah - badan;
      assert.ok(jeda >= 2 && jeda <= 6, `${look.id} ${k} ${jeda} frame setelah badan`);
      assert.ok(v[sesudah] * arah > 1.5, `${look.id} ${k} hampir tidak terayun`);
      // berlawanan dengan percepatan saat berangkat
      assert.ok(Math.min(...v.slice(0, 14).map((x) => x * arah)) < -2, `${look.id} ${k} tidak tertinggal saat berangkat`);
    }
    const tunjuk = (ukur) => akibat(look, { gerakan: 'menunjuk' }, ukur, { hadap: arah, n: 30 });
    const jeda = puncak(tunjuk((p) => p[arah > 0 ? 'tanganR' : 'tanganL'][1]), -1) - puncak(tunjuk((p) => p.miring), arah);
    assert.ok(jeda >= 2 && jeda <= 6, `${look.id} tangan ${jeda} frame setelah badan`);
  }
});

test('kain berhenti berayun <= 1.2 detik setelah badan diam', () => {
  for (const look of looks) for (const aksi of [{ gerakan: 'jalan', ke: { x: 3, z: 0 } }, { gerakan: 'lari', ke: { x: 5, z: 0 } }, { gerakan: 'kaget' }]) {
    const ukur = (f) => akibat(look, aksi, f, { n: 200 });
    const badan = [(p) => p.x * 100 + p.pinggulX - (aksi.ke?.x ?? 0) * 100 * (p.x !== 0), (p) => p.miring, (p) => p.kepala, (p) => tinggi(p, look)].map(ukur);
    const diam = badan[0].findLastIndex((_, i) => badan.some((v) => Math.abs(v[i]) > 1)) + 1;
    for (const k of ['kain', 'rambut', 'kembang']) {
      const v = ukur((p) => p[k]), batas = k === 'kembang' ? 0.02 : 0.5;
      assert.ok(Math.max(...v.map(Math.abs)) > 2 * batas, `${look.id} ${aksi.gerakan} ${k} tidak terayun`);
      assert.ok(v.slice(diam + 36).every((x) => Math.abs(x) < batas), `${look.id} ${aksi.gerakan} ${k} masih berayun`);
    }
  }
});

test('diam tetap hidup: napas, kedip, dan pindah tumpuan tiap 3-6 detik', () => {
  for (const look of looks) for (const gerakan of ['diam', 'lipat-tangan']) {
    const tl = panggung({ look, aksi: [{ t: 0, gerakan }] });
    tl.shots[0].sampai = 40;
    const p = rekam(tl, look, 0, 1200), acak = benih(look.id);
    const rentang = (v) => Math.max(...v) - Math.min(...v);
    // jarak dua kedipan paling lama 3.8 detik
    for (let i = 0; i + 120 < p.length; i += 120) {
      const s = p.slice(i, i + 120);
      assert.ok(rentang(s.map((q) => q.tekan)) > 0.015, `${look.id} ${gerakan} menahan napas`);
      assert.ok(s.some((q) => q.mata < 0.3), `${look.id} (${acak}) tidak berkedip`);
    }
    p.slice(1).forEach((q, i) => assert.ok(q.tanganR[1] !== p[i].tanganR[1] || q.tekan !== p[i].tekan, `membeku pada t=${q.t}`));
    const pindah = p.slice(1).flatMap((q, i) => (Math.sign(q.berat) !== Math.sign(p[i].berat) ? [q.t] : []));
    assert.ok(pindah.length >= 6);
    pindah.slice(1).forEach((t, i) => assert.ok(t - pindah[i] > 2.8 && t - pindah[i] < 6.2, `pindah tumpuan setelah ${t - pindah[i]} detik`));
    const kiri = p.filter((q) => q.berat < -0.4), kanan = p.filter((q) => q.berat > 0.4), rata = (d) => d.reduce((n, q) => n + q.pinggulX, 0) / d.length;
    assert.ok(rata(kanan) - rata(kiri) > 10, 'pinggul ikut ke kaki tumpu');
  }
});

test('pose murni dan bebas urutan frame', () => {
  for (const look of looks) {
    const lawan = looks.find((l) => l !== look);
    const tl = () => panggung(
      { look, aksi: [{ t: 0.4, gerakan: 'lari', ke: { x: 4, z: 1 } }, { t: 2, gerakan: 'jatuh' }, { t: 3.5, gerakan: 'berdiri' }, { t: 5, gerakan: 'memeluk' }, { t: 7.013, gerakan: 'kaget', ekspresi: 'panik' }] },
      { look: lawan, x: 7, hadap: -1 },
    );
    const urut = rekam(tl(), look, 0, 270), acakan = tl(), acak = [];
    for (let i = 0; i < 270; i++) { const f = (i * 101) % 270; acak[f] = poseAt(acakan, look.id, f * F, look); }
    assert.deepEqual(acak, urut);
    assert.deepEqual(poseAt(tl(), look.id, 200 * F, look), urut[200]);
  }
});

test('susulan mengikuti sinyal: tetap saat diam, melewati lalu tenang setelah lonjakan', () => {
  const pegas = { tunda: 2, w: 14, z: 0.4 };
  assert.ok(Math.abs(susulan(() => [7], 3, pegas)[0] - 7) < 1e-9);
  const v = Array.from({ length: 60 }, (_, i) => susulan((t) => [t > 1 ? 1 : 0], 1 + i * F, pegas)[0]);
  assert.ok(v[1] === 0 && Math.max(...v) > 1.1 && v.slice(36).every((x) => Math.abs(x - 1) < 1e-9));
});

test('kain tanpa ayunan sama dengan gambar aslinya, pangkalnya tidak pernah lepas', () => {
  const d = 'M-10 0C-10 50 -20 100 0 100L10 0Z';
  assert.equal(lentur(d, lambai(0, 100, 0)), d);
  assert.match(lentur(d, lambai(0, 100, 30, 1)), /^M-10 0C.*L10 0Z$/);
  assert.ok(lambai(0, 100, 20)(0, 100)[0] > 30 && lambai(0, -100, 20)(0, -100)[0] > 30, 'sudut positif = ujung ke kanan, ke atas maupun ke bawah');
});

test('jalan ke balik pintu: tidak keluar masuk, dan jalan yang dibelokkan tetap lewat bukaan pintu', () => {
  const { titik } = katalog.latar.get('ruang-tamu'), [look] = looks, pintu = titik['balik-pintu'];
  const jejak = (dari, ...jalan) => rekam(panggung({ look, ...titik[dari], aksi: jalan.map(([t, ke]) => ({ t, gerakan: 'jalan', ke: titik[ke] })) }), look, 0, 269);
  for (const { x, z } of jejak('balik-pintu', [0.5, 'balik-pintu'])) assert.deepEqual([x, z], [pintu.x, pintu.z]);
  // bukaan pintu x 6.1..10.3 di dinding z -3.8
  const aman = (p, ket) => { for (const { x, z, t } of p) if (z < -3.1) assert.ok(x > 7.1, `${ket}: menembus dinding di x ${x.toFixed(2)} pada t=${t.toFixed(2)}`); };
  for (const belok of [0.8, 1.2, 1.6, 2, 2.6, 3.2]) {
    const keluar = jejak('balik-pintu', [0.2, 'kanan'], [belok, 'kiri']), masuk = jejak('kanan', [0.2, 'balik-pintu'], [belok, 'tengah']);
    const urung = jejak('balik-pintu', [0.2, 'kanan'], [belok, 'balik-pintu']);
    aman(keluar, `keluar lalu belok ${belok}`);
    aman(masuk, `masuk lalu belok ${belok}`);
    aman(urung, `urung keluar ${belok}`);
    assert.ok(Math.abs(keluar.at(-1).x - titik.kiri.x) < 1e-6 && Math.abs(masuk.at(-1).x - titik.tengah.x) < 1e-6 && Math.abs(urung.at(-1).x - pintu.x) < 1e-6);
    if (belok < 1.2) assert.ok(Math.min(...urung.map((p) => p.z)) === pintu.z && Math.max(...urung.map((p) => p.z)) < -3, 'urung keluar tidak perlu sampai ke luar pintu');
  }
});

test('memeluk mendekat ke lawan, bertemu di tengah bila dibalas, dan mundur lagi sesudahnya', () => {
  const [a, b] = looks;
  const jarak = (aksiB, t, x = 3.3) => {
    const tl = panggung({ look: a, aksi: [{ t: 0.5, gerakan: 'memeluk' }, { t: 4, gerakan: 'bicara' }] }, { look: b, x, hadap: -1, aksi: aksiB });
    return [poseAt(tl, a.id, t, a), poseAt(tl, b.id, t, b)];
  };
  const [p, q] = jarak([], 3);
  assert.ok(Math.abs(q.x - p.x - 2.8) < 0.01 && p.hadap === 1 && q.x === 3.3);
  const [r, s] = jarak([{ t: 0.6, gerakan: 'memeluk' }, { t: 4, gerakan: 'bicara' }], 3);
  assert.ok(Math.abs(s.x - r.x - 2.8) < 0.01 && Math.abs(r.x + s.x - 3.3) < 0.01 && r.z !== s.z);
  const [u] = jarak([], 7);
  assert.ok(Math.abs(u.x) < 1e-9 && u.hadap === 1, 'mundur ke tempat semula tanpa berbalik badan');
  assert.equal(jarak([], 3, 7)[0].x, 0, 'lawan terlalu jauh');
  assert.equal(jarak([{ t: 0, gerakan: 'duduk' }], 3)[0].x, 0, 'lawan yang duduk dipeluk di tempat');
  // tidak pernah bergeser sambil duduk
  for (const aksi of [...['duduk', 'jatuh', 'naik-motor'].map((id) => [[0.5, 'memeluk'], [4, id]]), [[0, 'duduk'], [1, 'memeluk']]]) {
    const p = rekam(panggung({ look: a, aksi: aksi.map(([t, gerakan]) => ({ t, gerakan })) }, { look: b, x: 3.3, hadap: -1 }), a, 0, 240);
    assert.ok(p.at(-1).duduk > 0.99);
    p.slice(1).forEach((q, i) => assert.ok(q.duduk < 0.1 || Math.abs(q.x - p[i].x) < 0.005, `${aksi} bergeser sambil duduk pada t=${q.t.toFixed(2)}`));
  }
});

test('jatuh dan naik motor bertahan sampai berdiri, lalu berdiri tegak', () => {
  for (const look of looks) for (const [gerakan, tinggiDuduk] of [['jatuh', 36], ['naik-motor', 140]]) {
    const tl = panggung({ look, aksi: [{ t: 0.5, gerakan }, { t: 2, gerakan: 'bicara' }, { t: 4, gerakan: 'berdiri' }] });
    for (const t of [1.8, 3.5]) assert.ok(Math.abs(tinggi(poseAt(tl, look.id, t, look), look) - tinggiDuduk) < 3, `${look.id} ${gerakan} t=${t}`);
    assert.ok(poseAt(tl, look.id, 6, look).duduk < 0.01);
  }
});

test('pelukan yang selesai dilepas tanpa sentakan', () => {
  const pasangan = looks.flatMap((a) => looks.filter((b) => b !== a).map((b) => [a, b]));
  const titikDunia = (p, look) => [[0, rangka(look).kepalaY], p.tanganL, p.tanganR].map((v) => { const { x, y } = keRangka(look, p, v); return [p.x * 100 + x, y]; });
  for (const [a, b] of pasangan) for (const balas of [null, 0.6, 2]) for (const [gerakan, ke] of [[null], ['bicara'], ['diam'], ['duduk'], ['jalan', { x: -3, z: 0 }], ['jalan', { x: 6, z: 0.5 }]]) {
    const akhir = gerakan ? [{ t: 4, gerakan, ...(ke && { ke }) }] : [];
    const tl = panggung({ look: a, aksi: [{ t: 0.5, gerakan: 'memeluk' }, ...akhir] }, { look: b, x: 3.3, hadap: -1, aksi: balas ? [{ t: balas, gerakan: 'memeluk' }, { t: 4, gerakan: 'diam' }] : [] });
    for (const look of balas ? [a, b] : [a]) {
      const p = rekam(tl, look, 117, 40).map((q) => titikDunia(q, look));
      p.slice(1).forEach((q, i) => q.forEach(([x, y], k) => {
        const pindah = Math.hypot(x - p[i][k][0], y - p[i][k][1]);
        // frame pertama sesudah detik 4 baru berangkat; kepala baru boleh cepat lagi saat turun ke kursi
        assert.ok(pindah < (i < 4 || (!k && i < 18) ? 25 : 70), `${a.id}+${b.id} balas ${balas} lalu ${gerakan}: ${look.id} ${['kepala', 'tanganL', 'tanganR'][k]} melompat ${pindah.toFixed(0)} pada frame ${118 + i}`);
      }));
    }
  }
});

test('memeluk memilih orang dan tempat yang benar', () => {
  const peluk = (t) => [{ t, gerakan: 'memeluk' }];
  for (const [a, b, c] of [looks, looks.toReversed()]) {
    // dibalas belakangan: lawan sudah berdiri di depannya, jadi tidak ada yang melangkah lagi
    for (const t of [1.6, 2.5]) for (const sisi of [1, -1]) {
      const tl = panggung({ look: a, hadap: sisi, aksi: peluk(0.5) }, { look: b, x: 3.3 * sisi, hadap: -sisi, aksi: peluk(t) });
      const [p, q] = [a, b].map((l) => poseAt(tl, l.id, 5, l));
      assert.ok(Math.abs(q.x - 3.3 * sisi) < 0.01 && Math.abs(q.x - p.x - 2.8 * sisi) < 0.01, `balas t=${t}: ${p.x} dan ${q.x}`);
      assert.ok(p.hadap === sisi && q.hadap === -sisi && p.z !== q.z);
    }
    // bertiga: yang ikut memeluk pada detik yang sama didahulukan dari yang sekadar paling dekat
    for (const [ta, tb] of [[0.5, 0.5], [0.5, 1.2], [1.2, 0.5]]) {
      const tl = panggung({ look: c, x: -2.8 }, { look: a, hadap: -1, aksi: peluk(ta) }, { look: b, x: 3.6, hadap: -1, aksi: peluk(tb) });
      const [p, q, r] = [a, b, c].map((l) => poseAt(tl, l.id, 5, l));
      assert.ok(Math.abs(q.x - p.x - 2.8) < 0.01 && r.x === -2.8, `${ta}/${tb}: ${p.x} dan ${q.x}`);
      assert.ok(p.hadap === 1 && q.hadap === -1, 'berhadapan');
    }
    // kiri, tengah, kanan di ruang-tamu: c memeluk b yang sudah melangkah menjauh untuk memeluk a
    const rantai = panggung({ look: a, x: -3.3, z: 0.4 }, { look: b, x: 0.4, z: 0.4, hadap: -1, aksi: peluk(0.5) }, { look: c, x: 4.2, z: 0.3, hadap: -1, aksi: peluk(3.5) });
    const [kiri, tengah, kanan] = [a, b, c].map((l) => poseAt(rantai, l.id, 7, l).x);
    assert.ok(Math.abs(tengah - kiri - 2.8) < 0.01 && Math.abs(kanan - tengah - 2.8) < 0.01, `berantai: ${kiri}, ${tengah}, ${kanan}`);
    // bertiga serentak: urutan pemain tidak boleh menyisakan celah
    for (const urutan of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const orang = [a, b, c].map((look, i) => ({ look, x: [-3.3, 0.4, 4.2][i], aksi: peluk(0.5) }));
      const tl = panggung(...urutan.map((i) => orang[i])), x = [a, b, c].map((l) => poseAt(tl, l.id, 5, l).x);
      assert.ok(Math.abs(x[1] - x[0] - 2.8) < 0.01 && Math.abs(x[2] - x[1] - 2.8) < 0.01, `serentak ${urutan}: ${x}`);
    }
    // memeluk lalu pergi ke balik benda di shot yang sama: selama memeluk tetap di depan
    const pamit = panggung({ look: a, posisiBerikut: { x: -7, z: -1.6, lapisan: 'belakang-benda' }, aksi: [...peluk(0.5), { t: 4, gerakan: 'jalan', ke: { x: -7, z: -1.6 } }] }, { look: b, x: 3.3, hadap: -1 });
    assert.deepEqual([2, 8.9].map((t) => poseAt(pamit, a.id, t, a).lapisan), ['tengah', 'belakang-benda']);
    // lawan yang sudah melangkah ke tempat lain dicari di tempat barunya
    const tl = panggung({ look: a, aksi: peluk(4) }, { look: b, x: 7, hadap: -1, aksi: [{ t: 0.5, gerakan: 'jalan', ke: { x: 3.5, z: 0 } }] });
    assert.ok(Math.abs(poseAt(tl, a.id, 7, a).x - 0.7) < 0.01);
  }
});

test('kaget cepat: ancang-ancang 2-3 frame, puncak paling lambat frame 8', () => {
  for (const look of looks) for (const hadap of [1, -1]) {
    const v = akibat(look, { gerakan: 'kaget' }, tinggi, { hadap, n: 25 });
    assert.ok(puncak(v) <= 8 && v[puncak(v)] > 50, `${look.id} puncak frame ${puncak(v)}: ${v.map((x) => x.toFixed(0))}`);
    assert.ok(v[3] > v[2], 'sudah naik pada frame 3');
    // kedua tangan sudah di kepala pada frame 8, bukan menyusul sesudah badan mendarat
    const p = poseAt(panggung({ look, hadap, aksi: [{ t: 1, gerakan: 'kaget' }] }), look.id, 1 + 8 * F, look), b = rangka(look);
    for (const [x, y] of [p.tanganL, p.tanganR]) assert.ok(Math.hypot(Math.abs(x) - 1.05 * b.kepalaRX, y - b.kepalaY - 0.27 * b.kepalaRY) < 45, `${look.id} tangan masih di ${x.toFixed(0)},${y.toFixed(0)}`);
  }
});

test('mengetuk pintu dan menunjuk dari balik benda menjangkau penuh bila orang lain jauh', () => {
  // kamera berdua hanya merapatkan dua tokoh yang sama-sama di tengah, jadi tetangga di balik pintu tetap jauh
  for (const look of looks) for (const gerakan of ['mengetuk', 'menunjuk']) {
    const lawan = katalog.karakter.get(look.id === 'bimo' ? 'raka' : 'bimo'), aksi = [{ t: 0.5, gerakan }], pintu = { look, x: 9.35, z: -4.8, lapisan: 'belakang-benda', hadap: -1, aksi };
    const [ramai, sendiri] = [panggung(pintu, { look: lawan, x: 4.2, z: 0.3 }), panggung(pintu)].map((tl) => rekam(tl, look, 15, 45).map((p) => p.tanganL));
    // menunjuk boleh sedikit lebih pendek: ujung jarinya tetap berhenti sebelum kepala lawan
    const beda = Math.max(...ramai.map((v, i) => Math.hypot(v[0] - sendiri[i][0], v[1] - sendiri[i][1])));
    assert.ok(beda <= (gerakan === 'mengetuk' ? 0 : 0.75 * rangka(look).lengan), `${look.id} ${gerakan}: ${beda.toFixed(0)}`);
  }
});

test('tangan yang menunjuk atau mengetuk tidak melompat saat orang lewat di depannya', () => {
  const lewat = katalog.karakter.get('raka');
  for (const id of ['balita', 'bimo', 'mas-jawa', 'hansip']) for (const gerakan of ['menunjuk', 'mengetuk']) for (const cepat of ['jalan', 'lari']) for (const t of [0.4, 1.3]) {
    const look = katalog.karakter.get(id), p = rekam(panggung({ look, aksi: [{ t: 0.5, gerakan }] }, { look: lewat, x: 3.4, z: 0.4, hadap: -1, aksi: [{ t, gerakan: cepat, ke: { x: -4, z: 0.5 } }] }), look, 0, 110);
    p.slice(1).forEach((q, i) => assert.ok(Math.hypot(q.tanganR[0] - p[i].tanganR[0], q.tanganR[1] - p[i].tanganR[1]) < rangka(look).lengan, `${id} ${gerakan}, raka ${cepat} mulai ${t}, frame ${i + 1}`));
  }
});
