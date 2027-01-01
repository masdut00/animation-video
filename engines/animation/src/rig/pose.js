import GERAKAN from '../../../../library/gestures/index.js';
import { JANGKAUAN } from '../../../../library/gestures/memeluk.js';
import { lamaJalan } from '../../../../library/gestures/jalan.js';
import { SIAP, antisipasi, blink, clamp, ease, hentak, lerp, spr, tumpuan } from '../motion.js';
import { susulan } from './susulan.js';

// 1 satuan dunia panggung = 100 satuan rangka
const DUNIA = 100;
const DUDUKAN = 1.4;
const EPS = 1e-6;

// Rentang tiap kunci pose. tanganL/tanganR dibatasi panjang lengan, bukan kotak.
// Telapak: x, y, arah jari kaki, dan putar (derajat, positif = tumit terangkat).
const TELAPAK = [[-150, 150], [-110, 0], [-1, 1], [-50, 50]];
export const RENTANG = {
  udara: [0, 90], tekan: [-0.12, 0.2], pinggulX: [-60, 60], miring: [-20, 20], kepala: [-20, 20],
  toleh: [-1, 1], lihatX: [-1, 1], lihatY: [-1, 1], mata: [0, 1.35], pupil: [0.25, 0.55],
  alis: [-12, 24], alisMiring: [-20, 20], senyum: [-1, 1], serong: [-1, 1], mulut: [0, 1],
  kakiL: TELAPAK, kakiR: TELAPAK, keringat: [0, 1], pipi: [0, 1], duduk: [0, 1], tunjuk: [0, 1],
  // berat = kaki tumpu (-1 kiri layar, 1 kanan), angguk = kepala menunduk, siku = siku mendahului tangan [Lx, Ly, Rx, Ry]
  berat: [-1, 1], angguk: [-1, 1], airmata: [0, 1], dudukan: [0, 3], siku: Array(4).fill([-40, 40]),
  // sudut ujung rambut dan ujung kain, positif = ke kanan layar; kembang 1 = ujung kain terangkat
  rambut: [-25, 25], kain: [-30, 30], kembang: [-1, 1],
};

// alisMiring positif = ujung dalam turun (marah), negatif = ujung dalam naik (panik, sedih)
const NETRAL = {
  mata: 0.85, pupil: 0.52, alis: 0, alisMiring: 0, senyum: 0, serong: 0, mulut: 0,
  keringat: 0, pipi: 0, lihatX: 0.45, lihatY: 0,
};
export const EKSPRESI = {
  datar: { mata: 0.84, senyum: -0.06 },
  senang: { mata: 1.02, alis: 9, alisMiring: -3, senyum: 0.95, mulut: 0.35, pipi: 0.3 },
  panik: { mata: 1.27, pupil: 0.4, alis: 14, alisMiring: -16, senyum: -0.6, mulut: 0.45, keringat: 1, lihatX: 0.2 },
  sedih: { mata: 0.62, alis: 6, alisMiring: -18, senyum: -0.95, lihatX: 0.1, lihatY: 0.7 },
  marah: { mata: 0.68, alis: -8, alisMiring: 18, senyum: -0.8, lihatX: 0.6 },
  takut: { mata: 0.95, pupil: 0.28, alis: 13, alisMiring: -13, senyum: -0.45, keringat: 0.6, lihatX: 0.5 },
  sinis: { mata: 0.42, alis: 2, alisMiring: 5, senyum: 0.4, serong: 1, lihatX: 0.75 },
  malu: { mata: 0.62, alis: 10, alisMiring: -9, senyum: 0.4, pipi: 1, lihatX: -0.7, lihatY: 0.6 },
};

// [w, z] pegas dan jeda (detik) per kunci
const PEGAS = {
  tanganL: [12, 0.65, 0.01], tanganR: [12, 0.65, 0.01], kakiL: [15, 0.8], kakiR: [15, 0.8, 0.1],
  udara: [26, 0.95], tekan: [20, 0.5], pinggulX: [11, 0.6], miring: [14, 0.55], kepala: [13, 0.55, 0.05], angguk: [12, 0.6, 0.04],
  berat: [9, 0.8], dudukan: [14, 0.8], airmata: [6, 0.95],
  toleh: [16, 0.8], lihatX: [22, 0.9], lihatY: [22, 0.9], mata: [17, 0.7], pupil: [20, 0.9],
  alis: [14, 0.65], alisMiring: [16, 0.65], senyum: [18, 0.8], serong: [16, 0.8], mulut: [20, 0.9],
  keringat: [10, 0.95], pipi: [8, 0.95], duduk: [12, 0.8], tunjuk: [18, 0.95],
};

// [w, z] pegas dan tunda (frame) untuk bagian yang terseret badan
const SERET = { kain: { w: 13, z: 0.4, tunda: 1 }, rambut: { w: 20, z: 0.4, tunda: 1 }, tangan: { w: 20, z: 0.6, tunda: 1 } };
// wajah bereaksi lebih dulu, tidak ikut menunggu ancang-ancang badan
const WAJAH = new Set(['lihatX', 'lihatY', 'mata', 'pupil', 'alis', 'alisMiring', 'senyum', 'serong', 'mulut', 'keringat', 'pipi', 'airmata']);

const kali = (id, n) => [...id].reduce((h, c) => (h * n + c.charCodeAt(0)) % 9973, 7);
export const benih = (id) => kali(id, 31);

// Ukuran tubuh; koordinat lokal badan berpusat di pinggul, y negatif ke atas.
// muka = lebar wajah: di atas 1 bulat melebar, di bawah 1 lonjong.
// tanganLepas = saat diam tangan menggantung, bukan di pinggang.
export function rangka({ tanganLepas = false, badan: { tinggi, lebar, kepala, muka = 1 } }) {
  return {
    tinggi, lebar, kepala, muka, tanganLepas,
    kaki: 250 * tinggi,
    lengan: 118 * Math.sqrt(tinggi),
    bahuX: 70 * lebar,
    bahuY: -172 * tinggi,
    leherY: -215 * tinggi,
    kepalaY: -215 * tinggi - 128 * kepala,
    kepalaRX: 158 * kepala * muka,
    kepalaRY: (146 * kepala) / muka,
  };
}

// Setengah lebar kepala beserta rambut terluarnya; kuncir dan simpul ikat kepala menonjol jauh dari kepala
const RAMBUT_LEBAR = { kuncir: 252, iket: 238 };
export const sisiKepala = ({ rambut, badan: { kepala, muka = 1 } }) => Math.max(178 * kepala, (RAMBUT_LEBAR[rambut] ?? 0) * kepala * muka);
// kamera berdua merapatkan dua tokoh sampai jarak ini, sesudah pose dihitung
export const JARAK_BERDUA = 3.7;

export const tinggiPinggul = (b, p) =>
  lerp(b.kaki * (1 - p.tekan), p.dudukan * DUNIA, p.duduk) + p.udara;

// Titik lokal badan -> koordinat rangka (kaki di 0,0)
export function keRangka(look, p, [x, y]) {
  const r = (p.miring * Math.PI) / 180, lx = x * (1 + p.tekan * 0.7), ly = y * (1 - p.tekan);
  return {
    x: p.pinggulX + lx * Math.cos(r) - ly * Math.sin(r),
    y: -tinggiPinggul(rangka(look), p) + lx * Math.sin(r) + ly * Math.cos(r),
  };
}

// Kebalikan keRangka
export function dariRangka(look, p, { x, y }) {
  const r = (p.miring * Math.PI) / 180, dx = x - p.pinggulX, dy = y + tinggiPinggul(rangka(look), p);
  return [(dx * Math.cos(r) + dy * Math.sin(r)) / (1 + p.tekan * 0.7), (dy * Math.cos(r) - dx * Math.sin(r)) / (1 - p.tekan)];
}

// Tangan depan (sisi arah hadap) adalah tangan yang memegang properti.
export const posisiTangan = (look, p, sisi = p.hadap > 0 ? 'R' : 'L') => keRangka(look, p, p[`tangan${sisi}`]);

export const shotPada = (timeline, t) =>
  timeline.shots.findLast((s) => s.dari <= t + EPS) ?? timeline.shots[0];

export function adeganPada({ shots }, shot) {
  const i = shots.indexOf(shot);
  let a = i, b = i;
  while (shots[a - 1]?.adegan === shot.adegan) a--;
  while (shots[b + 1]?.adegan === shot.adegan) b++;
  return shots.slice(a, b + 1);
}

// Tangan berayun mengitari bahu, jadi lintasannya melengkung. Sudut diukur dari arah luar badan;
// sambungannya di dalam-atas, tempat wajah berada, supaya tangan tidak pernah memotong wajah.
const keBusur = ([x, y], sx, sy) => {
  const dx = (x - sx) * Math.sign(sx), dy = y - sy, a = Math.atan2(dy, dx);
  return [a < -2.6 ? a + 2 * Math.PI : a, Math.hypot(dx, dy)];
};
function busur(dari, ke, dt, [w, z], sx, sy, jauh) {
  const [a, r] = keBusur(dari, sx, sy), [b, q] = keBusur(ke, sx, sy);
  // makin panjang lintasannya makin lama tangannya di jalan
  const u = spr(dt, Math.min(w, jauh / (Math.abs(b - a) * (r + q) * 0.5 + 1)), z), sudut = lerp(a, b, u), jari = lerp(r, q, u);
  return [sx + Math.sign(sx) * jari * Math.cos(sudut), sy + jari * Math.sin(sudut)];
}

function campur(daftar, t, nilai, badan) {
  const p = { ...nilai(daftar[0]) };
  for (const s of daftar.slice(1)) {
    const q = nilai(s), u = t - s.t, turun = Math.abs(q.duduk - p.duduk);
    for (const k in p) {
      const [w, z, jeda = 0] = PEGAS[k], dt = u - jeda - (WAJAH.has(k) ? 0 : s.siap), maju = spr(dt, w, z);
      if (k === 'tanganL' || k === 'tanganR') {
        // refleks: tangan melesat tanpa menunggu ancang-ancang badan
        const mundur = s.siap && !s.refleks ? p[k].map((v, i) => clamp(antisipasi(u, q[k][i] - v, 0.16, s.siap), -26, 26)) : [0, 0];
        p[k] = busur(p[k], q[k], s.refleks ? u : dt, [w, z], k === 'tanganL' ? -badan.bahuX : badan.bahuX, badan.bahuY, (s.refleks ? 45 : 27.5) * badan.lengan).map((v, i) => v + mundur[i]);
      } else if (Array.isArray(p[k])) {
        // telapak yang pindah tempat diangkat bergantian, bukan digeser di lantai; saat duduk dan bangkit keduanya menahan badan
        const angkat = Math.min(26, 0.6 * Math.abs(q[k][0] - p[k][0])) * (1 - 0.85 * clamp(turun)) * 4 * clamp(maju) * (1 - clamp(maju));
        p[k] = p[k].map((v, i) => lerp(v, q[k][i], maju) - (i === 1 ? angkat : 0));
      } else p[k] = lerp(p[k], q[k], maju);
    }
    for (const k in s.ancang) p[k] += antisipasi(u, s.ancang[k], 1, s.siap);
  }
  return p;
}

function cermin(p) {
  const q = { ...p };
  for (const k of ['pinggulX', 'miring', 'kepala', 'toleh', 'lihatX', 'serong', 'berat']) if (k in p) q[k] = -p[k];
  if (p.tanganL) [q.tanganL, q.tanganR] = [p.tanganR, p.tanganL].map(([x, y]) => [-x, y]);
  if (p.kakiL) [q.kakiL, q.kakiR] = [p.kakiR, p.kakiL].map(([x, y, arah, putar]) => [-x, y, -arah, putar]);
  return q;
}

const jauhnya = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Memeluk butuh lawan yang dekat: tokoh melangkah sendiri sampai RAPAT satuan di depannya, dan mundur lagi pada gerakan
// berikutnya. Dua tokoh yang saling memeluk bertemu di tengah. Lawan terlalu jauh, duduk, atau di balik benda: peluk di tempat.
const RAPAT = 2.8;
// rambut yang menonjol, misalnya kuncir, butuh tempat supaya tidak menutup mulut lawan
const rapat = (a, b) => RAPAT + Math.max(0, a.sisi - 178, b.sisi - 178) / 80;
// yang jauh lebih tinggi memeluk dari belakang, supaya lengannya tidak menutup wajah yang pendek
const jauhLebihTinggi = (a, b) => b.tinggi < 0.8 * a.tinggi;
const tujuanAkhir = (o) => o.daftar.at(-1)?.ke ?? o.awal;
function tempatPeluk(orang, aksi, a, dari) {
  const aku = orang.get(a.karakter);
  if (aku.postur) return null;
  const hadapi = (lawan, tempat) => ({ lawan, hadap: Math.sign(tempat.x - dari.x) || 1 });
  // sudah dipeluk: cukup berdiri di depan pemeluknya, yang mungkin sudah melangkah ke sini
  const pemelukDari = (siapa) => [...orang].find(([, o]) => o.peluk?.lawan === siapa)?.[0], pemeluk = pemelukDari(a.karakter);
  if (pemeluk) {
    const lawan = orang.get(pemeluk), di = tujuanAkhir(lawan), h = hadapi(pemeluk, di);
    return { ...h, ke: { x: di.x - h.hadap * rapat(aku, lawan), z: di.z + (jauhLebihTinggi(lawan, aku) ? 0.04 : -0.04) } };
  }
  const ikut = (k) => !orang.get(k).peluk && aksi.some((b) => b.karakter === k && b.gerakan === 'memeluk' && b.t >= a.t && b.t < a.t + 1);
  const [calon] = [...orang].filter(([k, o]) => k !== a.karakter && !o.postur)
    // jangkauan diukur dari tempat asal lawan sebelum ia melangkah untuk memeluk, sama dengan pemeriksa storyboard
    .map(([k, o]) => ({ k, di: tujuanAkhir(o), ikut: ikut(k), jauh: jauhnya(o.peluk?.asal ?? tujuanAkhir(o), dari) }))
    .filter(({ di, jauh }) => di.lapisan === 'tengah' && jauh <= JANGKAUAN)
    .sort((p, q) => q.ikut - p.ikut || p.jauh - q.jauh);
  if (!calon || dari.lapisan !== 'tengah') return null;
  const { k } = calon;
  // lawan yang sudah dipeluk orang lain akan membalas pemeluknya, bukan datang ke tengah
  const balasLain = calon.ikut && pemelukDari(k) && tempatPeluk(orang, aksi, { karakter: k }, calon.di).ke;
  const lawan = orang.get(k), di = balasLain || calon.di, h = hadapi(k, di), depan = jauhLebihTinggi(aku, lawan) ? -0.04 : 0.04;
  return { ...h, ke: calon.ikut && !balasLain
    ? { x: (dari.x + di.x) / 2 - (h.hadap * rapat(aku, lawan)) / 2, z: (dari.z + di.z) / 2 + depan }
    : { x: di.x - h.hadap * rapat(aku, lawan), z: di.z + depan } };
}

// Makin cepat makin lebar langkahnya, supaya kaki tidak berkedip; dibulatkan ke putaran penuh supaya tiba dengan sikap berdiri.
const lebar = (jarak, langkah) => jarak / (2 * Math.max(1, Math.round(jarak / (2 * langkah))));

// Perpindahan semua pemain satu adegan sekaligus, karena pemeluk perlu tahu di mana lawannya benar-benar berdiri.
// Hasil per karakter: daftar jalan, dan pelukan = kapan ia memeluk dan menghadap ke mana.
function susunJalan(adegan, aksi) {
  const orang = new Map(adegan[0].pemain.map(({ karakter, x, z, lapisan, lewat, tinggi = 1, kepala = 158, sisi = 178 }) => [karakter, { tinggi, kepala, sisi, awal: { x, z, lapisan, lewat }, daftar: [], pelukan: [] }]));
  for (const a of aksi) {
    const o = orang.get(a.karakter), { daftar } = o, dari = tempatPada(daftar, o.awal, a.t);
    let { ke } = a, hadap;
    if (a.gerakan === 'memeluk') {
      const p = !o.peluk && tempatPeluk(orang, aksi, a, dari);
      if (p) {
        ({ ke, hadap } = p);
        o.peluk = { asal: dari, hadap, lawan: p.lawan, mulai: a.t, selesai: Infinity };
        o.pelukan.push(o.peluk);
      }
    } else if (a.gerakan && o.peluk) {
      if (!ke) [ke, hadap] = [o.peluk.asal, o.peluk.hadap];
      o.peluk.selesai = a.t;
      o.peluk = null;
    }
    const g = GERAKAN[a.gerakan];
    if (g?.postur || g?.pindah || a.gerakan === 'berdiri') o.postur = !!g.postur;
    if (!ke || jauhnya(dari, ke) < 0.05) continue;
    // titik seperti balik pintu punya titik singgah, supaya jalannya tidak menembus dinding dan perabot;
    // kembali ke titik yang belum lepas dari singgahnya tidak perlu keluar dulu
    const sisi = dari.lewat && ke.lewat && jauhnya(dari.lewat, ke.lewat) < 0.05 ? [] : [dari.lewat, ke.lewat];
    const rute = [dari, ...sisi, ke].filter(Boolean);
    const dx = ke.x - dari.x, jarak = rute.slice(1).reduce((n, p, i) => n + jauhnya(p, rute[i]), 0);
    const { pindah, ancang } = GERAKAN[ke === a.ke ? a.gerakan : 'jalan'];
    const shot = adegan.findLast((s) => s.dari <= a.t + EPS), siap = ancang ? SIAP : 0;
    const tujuan = shot.pemain.find((p) => p.karakter === a.karakter)?.posisiBerikut;
    const lama = lamaJalan(jarak, shot.sampai - a.t - siap, pindah), selesai = a.t + siap + lama;
    // langkah kaki jalan yang digantikan memudar selagi jalan baru mulai
    if (daftar.length) daftar.at(-1).padam = Math.min(daftar.at(-1).selesai, a.t + 0.3);
    daftar.push({
      id: ke === a.ke ? a.gerakan : 'jalan', mulai: a.t, siap, selesai, padam: selesai, lama, dari, rute, jarak,
      ke: { ...ke, lapisan: (ke === a.ke && tujuan?.lapisan) || dari.lapisan },
      hadap: hadap ?? (Math.sign(dx) || 1),
      mundur: hadap === -Math.sign(dx),
      samping: Math.abs(dx) / jarak,
      langkah: lebar(jarak * DUNIA, Math.max(pindah.langkah, (DUNIA * pindah.tempo * jarak) / (lama - 0.25))),
    });
  }
  return orang;
}

// Bagian jarak yang sudah ditempuh, dengan awal dan akhir yang dihaluskan
function porsi({ mulai, siap, lama }, t) {
  const u = clamp(t - mulai - siap, 0, lama), a = Math.min(0.25, lama / 2), v = 1 / (lama - a);
  if (u < a) return (v * u * u) / (2 * a);
  if (u > lama - a) return 1 - (v * (lama - u) ** 2) / (2 * a);
  return v * (u - a / 2);
}

function tempatPada(jalan, awal, t) {
  const j = jalan.findLast((w) => w.mulai <= t);
  if (!j) return awal;
  const k = porsi(j, t);
  if (k >= 1) return j.ke;
  // tetap di balik benda selama badan belum lepas dari benda itu
  const sisa = (tempat, d) => tempat.lapisan === 'belakang-benda' && d < 1.5;
  const tertutup = sisa(j.dari, k * j.jarak) || sisa(j.ke, (1 - k) * j.jarak);
  let sisaJarak = k * j.jarak, i = 0, ruas;
  while (sisaJarak > (ruas = jauhnya(j.rute[i + 1], j.rute[i])) && i < j.rute.length - 2) { sisaJarak -= ruas; i++; }
  const [a, b] = [j.rute[i], j.rute[i + 1]], u = ruas ? sisaJarak / ruas : 1;
  // titik singgah tetap berlaku selama masih di ruas antara titik itu dan pemiliknya, misalnya di balik pintu
  const lewat = (i === 0 && b === j.dari.lewat && b) || (i === j.rute.length - 2 && a === j.ke.lewat && a) || undefined;
  return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), lapisan: tertutup ? 'belakang-benda' : 'tengah', lewat };
}

function susunGerak(adegan, aksi, { daftar: jalan, pelukan }, karakter) {
  const mulai = adegan[0].dari;
  // id null = istirahat: diam saat berdiri, atau sikap postur yang sedang berlaku (duduk, naik motor, terduduk jatuh)
  const gerak = [{ t: mulai, id: null }];
  const postur = [{ t: mulai, id: null }];
  for (const { t: saat, gerakan: id } of aksi) {
    if (!id) continue;
    const g = GERAKAN[id];
    if (!g) throw new Error(`Gerakan "${id}" tidak ada di library/gestures.`);
    // hanya postur yang menunggu sampai tiba, juga dari langkah mundur sesudah memeluk; jalan baru membatalkan postur yang masih menunggu
    const t = g.postur ? Math.max(saat, jalan.findLast((j) => j.mulai <= saat)?.selesai ?? saat) : saat;
    if (g.pindah) {
      while (postur.at(-1).t > t) postur.pop();
    }
    // pelukan dilepas saat mulai melangkah mundur, bukan baru saat duduk
    if (t > saat && gerak.at(-1).id === 'memeluk') gerak.push({ t: saat, id: null });
    if (g.postur || g.pindah || id === 'berdiri') postur.push({ t, id: g.postur ? id : null });
    while (gerak.length && (gerak.at(-1).t > t || (gerak.at(-1).t === t && t === mulai && g.durasi === null && !g.pindah))) gerak.pop();
    gerak.push({ t, id: g.postur ? null : id });
    const selesai = g.pindah ? jalan.findLast((j) => j.mulai === t)?.selesai ?? t : g.durasi && t + g.durasi;
    if (selesai != null) gerak.push({ t: selesai, id: null });
  }

  const hadapPada = (t) => {
    const shot = adegan.findLast((s) => s.dari <= t + EPS), peluk = pelukan.findLast((p) => p.mulai <= t && t < p.selesai);
    if (peluk) return peluk.hadap;
    const j = jalan.findLast((w) => w.mulai <= t);
    if (j && (t < j.selesai || shot.dari < j.selesai)) return (t >= j.selesai && j.ke.hadap) || j.hadap;
    return shot.pemain.find((p) => p.karakter === karakter).hadap;
  };
  const babak = (t) => {
    const g = gerak.findLast((s) => s.t <= t), duduk = postur.findLast((p) => p.t <= t);
    const id = g.id ?? duduk.id ?? 'diam', sejak = g.id || !duduk.id ? g.t : duduk.t, hadap = hadapPada(t);
    const { ancang, siap = SIAP, refleks } = GERAKAN[id];
    // sikap pembuka adegan sudah lama berlaku: tanpa ancang-ancang dan tanpa gerak menuju sikap itu
    const pembuka = sejak === mulai && GERAKAN[id].durasi === null && !GERAKAN[id].pindah;
    const baru = ancang && sejak === t && !pembuka;
    return {
      id, t, hadap, postur: duduk.id, mulai: g.id ? g.t : 0, siap: baru ? siap : 0, refleks: baru && refleks,
      // detik 0 gerakan = saat gerak utamanya berangkat
      awal: pembuka && !g.id ? sejak - 9 : sejak + (ancang ? siap : 0),
      ancang: baru ? (hadap < 0 ? cermin(ancang) : ancang) : null,
    };
  };
  const waktu = [...new Set([...gerak, ...postur, ...adegan.map((s) => ({ t: s.dari })), ...jalan.flatMap((j) => [{ t: j.mulai }, { t: j.selesai }])].map((s) => s.t))];
  // keadaan pembuka selalu ikut, supaya gerakan sekali pakai di frame pertama tetap berangkat dari diam
  const duduk = postur.find((p) => p.t === mulai && p.id)?.id;
  const buka = { id: gerak[0].t === mulai && gerak[0].id ? gerak[0].id : duduk ?? 'diam', t: mulai, hadap: hadapPada(mulai), postur: duduk, siap: 0, awal: gerak[0].id ? mulai : mulai - 9 };
  // babak yang tidak mengubah apa-apa dibuang; menuju sasaran yang sama dua kali menggandakan kecepatannya
  const sama = (a, b) => ['id', 'hadap', 'postur', 'mulai', 'awal'].every((k) => a?.[k] === b[k]);
  return [buka, ...waktu.sort((a, b) => a - b).map(babak).filter((g, i, d) => !sama(d[i - 1], g))];
}

const barisPada = (baris, t) => baris.find((b) => t >= b.dari && t <= b.sampai);

function suara(baris, karakter, t) {
  const b = barisPada(baris, t);
  if (b?.karakter !== karakter) return 0;
  const f = (t - b.dari) * 30, i = Math.floor(f);
  return clamp(lerp(b.rms[i] ?? 0, b.rms[i + 1] ?? 0, f - i) * 1.15 - 0.08);
}

// Pose pada waktu s tanpa bagian yang terseret; dipakai lagi oleh gerak susulan untuk membaca keadaan sedetik ke belakang.
function susunInti(timeline, adegan, karakter, look) {
  const mulai = adegan[0].dari, akhir = adegan.at(-1).sampai;
  const seadegan = timeline.aksi.filter((a) => a.t >= mulai && a.t < akhir && adegan[0].pemain.some((p) => p.karakter === a.karakter));
  const aksi = seadegan.filter((a) => a.karakter === karakter), awal = adegan[0].pemain.find((p) => p.karakter === karakter);
  const semua = susunJalan(adegan, seadegan), perpindahan = semua.get(karakter), jalan = perpindahan.daftar;
  const lain = [...semua].filter(([k]) => k !== karakter);
  // sejauh apa ujung tangan boleh terjulur ke depan sebelum sampai di kepala orang yang dihadapi
  const ruang = (s, { x }, hadap) => Math.min(480, ...lain.map(([k, o]) => {
    const jarak = (tempatPada(o.daftar, o.awal, s).x - x) * hadap;
    // hanya dua tokoh yang sama-sama di tengah yang bisa dirapatkan kamera berdua (lihat aturTempat)
    const rapat = shotPada(timeline, s).pemain.every((p) => (p.karakter !== k && p.karakter !== karakter) || p.lapisan === 'tengah');
    // dilepas pelan-pelan saat orang itu lewat, supaya tangan tidak melompat
    return lerp(480, (rapat ? Math.min(jarak, JARAK_BERDUA) : jarak) * DUNIA - o.kepala, ease((jarak + 1.4) / 3));
  }));
  const gerak = susunGerak(adegan, aksi, perpindahan, karakter);
  const wajah = [{ t: mulai, ekspresi: 'datar' }, ...aksi.filter((a) => a.ekspresi)];
  while (wajah[1]?.t === mulai) wajah.shift();

  const badan = rangka(look), acak = benih(look.id), fase = (acak % 63) / 10, tempo = 1.05 + (kali(look.id, 17) % 40) / 100;
  const tegak = {
    udara: 0, tekan: 0, pinggulX: 0, miring: 0, kepala: 0, toleh: 0.32, tunjuk: 0, berat: 0, angguk: 0, airmata: 0, duduk: 0,
    kakiL: [-42 * badan.lebar, 0, -1, 0], kakiR: [42 * badan.lebar, 0, 1, 0],
  };

  const hitung = (s) => {
    const lampau = (d) => d.filter((x) => x.t <= s + EPS);
    let energi = 0;
    for (let k = -4; k <= 4; k++) energi += suara(timeline.baris, karakter, s + k / 30) / 9;

    const pemain = shotPada(timeline, s).pemain.find((p) => p.karakter === karakter) ?? awal;
    const posisi = tempatPada(jalan, awal, s), ctx = { t: s, badan, posisi, posisiBerikut: pemain.posisiBerikut, energi };
    const melangkah = (j) => GERAKAN[j.id].pose(s - j.mulai - j.siap, {
      ...ctx, posisiBerikut: j.ke, tempuh: porsi(j, s) * j.jarak * DUNIA * (j.mundur ? -1 : 1), langkah: j.langkah, samping: j.samping,
    });

    const muka = campur(lampau(wajah).map((w) => ({ ...w, siap: 0 })), s, ({ ekspresi }) => ({
      ...NETRAL, ...EKSPRESI[ekspresi],
      ...(ekspresi === 'takut' && { lihatX: EKSPRESI.takut.lihatX + 0.09 * Math.sin(s * 40) }),
    }));
    const sampai = jalan.some((j) => j.selesai <= s && j.mulai >= shotPada(timeline, s).dari - EPS) ? pemain.posisiBerikut ?? pemain : pemain;
    const dasar = { ...tegak, dudukan: sampai.dudukan ?? DUDUKAN, ...GERAKAN.diam.pose(0, ctx), ...muka };
    const p = campur(lampau(gerak), s, (g) => {
      const j = GERAKAN[g.id].pindah && jalan.findLast((w) => w.mulai === g.mulai);
      const { kakiL, kakiR, ...atas } = j ? melangkah(j) : GERAKAN[g.id].pose(Math.max(0, s - g.awal), { ...ctx, ruang: ruang(s, posisi, g.hadap), tiba: s - (jalan.findLast((w) => w.mulai <= g.t)?.selesai ?? s - 9) });
      const q = { ...dasar, ...atas };
      // kaki melangkah diatur jalur perpindahan di bawah, supaya gerakan lain boleh dipakai sambil berjalan
      if (!GERAKAN[g.id].pindah && !g.postur && kakiL) Object.assign(q, { kakiL: [...kakiL, 0], kakiR: [...kakiR, 0] });
      if (g.postur) Object.assign(q, { duduk: 1, udara: q.udara * 0.25, pinggulX: q.pinggulX * 0.4, miring: q.miring * 0.7 }, GERAKAN[g.postur].postur(badan, q.dudukan));
      return g.hadap < 0 ? cermin(q) : q;
    }, badan);

    let berjalan = 0;
    for (const j of jalan) {
      const laju = ease((s - j.mulai - j.siap) / 0.3) * ease((j.padam - s) / 0.2);
      if (!laju) continue;
      berjalan = Math.max(berjalan, laju);
      const { kakiL, kakiR } = melangkah(j);
      const langkah = j.hadap < 0 ? cermin({ kakiL, kakiR }) : { kakiL, kakiR };
      for (const k of ['kakiL', 'kakiR']) {
        const angkat = Math.min(24, 0.5 * Math.abs(p[k][0] - langkah[k][0])) * 4 * laju * (1 - laju);
        p[k] = p[k].map((v, i) => lerp(v, langkah[k][i], laju) - (i === 1 ? angkat : 0));
      }
    }

    // kaki yang sedang berbalik arah rata dengan lantai
    for (const k of ['kakiL', 'kakiR']) p[k] = p[k].with(3, p[k][3] * Math.abs(p[k][2]));

    // berdiri: berat berpindah kaki, pinggul bergeser ke atas kaki tumpu, bahu dan kepala mengimbangi
    p.berat += 0.8 * tumpuan(s, acak) * (1 - berjalan) * (1 - p.duduk);
    p.pinggulX += 13 * badan.lebar * p.berat;
    p.miring -= 1.7 * p.berat;
    p.kepala += 0.8 * p.berat;

    // napas dan ayunan yang tidak pernah berhenti
    const a = s * tempo * 1.2 + fase;
    p.tekan += 0.013 * Math.sin(s * (2.2 + tempo * 0.6) + fase) - 0.02 * energi;
    p.pinggulX += 3 * Math.sin(a) * (1 - 0.6 * p.duduk);
    p.miring += 0.9 * Math.sin(a + 0.6);
    p.kepala += 1.3 * Math.sin(a - 0.3) + 2.5 * energi * Math.sin(s * 8 + fase);
    p.lihatX += 0.3 * Math.sin(s * tempo * 0.8 + fase) ** 3;
    p.tanganL = [p.tanganL[0] + 3 * Math.sin(a + 1), p.tanganL[1] + 3 * Math.sin(a * 1.3)];
    p.tanganR = [p.tanganR[0] + 3 * Math.sin(a + 1.6), p.tanganR[1] + 3 * Math.sin(a * 1.3 + 1)];
    p.mata *= 1 - blink(s, acak);

    // selama ada yang bicara, hanya mulut pembicara yang terbuka; jeda 0.35 detik antar baris ikut dihitung
    const dialog = Math.max(0, ...timeline.baris.map((b) => ease((0.6 - Math.max(b.dari - s, s - b.sampai)) / 0.2)));
    p.mulut = Math.max(p.mulut * (1 - dialog), suara(timeline.baris, karakter, s));

    // yang menyeret kain, rambut, dan tangan: pinggul dan kepala di panggung (satuan rangka), serta sudutnya
    const x = posisi.x * DUNIA + p.pinggulX, r = (p.miring * Math.PI) / 180;
    const jejak = [x, x - Math.sin(r) * badan.kepalaY, p.miring, p.miring + p.kepala, -tinggiPinggul(badan, p)];
    return { p, posisi, jejak, hadap: gerak.findLast((g) => g.t <= s + EPS).hadap };
  };

  // Simpanan hanya mempercepat: nilainya fungsi murni dari s, yang dibulatkan supaya sama dari urutan frame mana pun.
  const simpan = new Map();
  return (t) => {
    const n = Math.max(Math.ceil(mulai * 3000 - 1e-6), Math.round(t * 3000));
    if (!simpan.has(n)) {
      if (simpan.size > 90) simpan.delete(simpan.keys().next().value);
      simpan.set(n, hitung(n / 3000));
    }
    return simpan.get(n);
  };
}

// mendekati batas m dengan halus, supaya ayunan besar tidak terpotong mendadak
const lunak = (v, m) => m * Math.tanh(v / m);

const siap = new WeakMap();
function intiPada(timeline, adegan, karakter, look) {
  if (!siap.has(timeline)) siap.set(timeline, new Map());
  const milik = siap.get(timeline), kunci = `${karakter} ${adegan[0].dari}`;
  if (milik.get(kunci)?.look !== look) milik.set(kunci, { look, inti: susunInti(timeline, adegan, karakter, look) });
  return milik.get(kunci).inti;
}

export function poseAt(timeline, karakter, t, look) {
  const shot = shotPada(timeline, t);
  if (!shot.pemain.some((p) => p.karakter === karakter)) return null;
  const inti = intiPada(timeline, adeganPada(timeline, shot), karakter, look), badan = rangka(look);
  const { p: kini, posisi, jejak, hadap } = inti(t), p = { ...kini };

  const seret = (pegas) => susulan((s) => inti(s).jejak, t, pegas).map((v, i) => v - jejak[i]);
  const kain = seret(SERET.kain), rambut = seret(SERET.rambut), tangan = seret(SERET.tangan);
  // badan jangkung bergerak lebih jauh, jadi ayunannya tidak ikut membesar
  const jangkung = Math.max(1, badan.tinggi);
  // ujung kain menggantung lurus ke bawah walau badan miring
  p.kain = lunak((0.6 * kain[0]) / jangkung + 0.6 * (kain[2] + jejak[2]), 30);
  p.rambut = lunak((0.09 * rambut[1]) / jangkung + 0.25 * rambut[3], 17);
  p.kembang = lunak(-kain[4] / (112 * jangkung), 1);
  const lalu = inti(t - 0.1).p;
  p.siku = ['tanganL', 'tanganR'].flatMap((k) => p[k].map((v, i) => lunak(0.12 * (v - lalu[k][i]), 40)));
  for (const k of ['tanganL', 'tanganR']) p[k] = [p[k][0] + lunak(0.3 * tangan[0], 16), p[k][1] + lunak(0.18 * tangan[4], 16)];

  for (const [k, r] of Object.entries(RENTANG)) {
    p[k] = Array.isArray(p[k]) ? p[k].map((v, i) => clamp(v, ...r[i])) : clamp(p[k], ...r);
  }
  for (const [k, sx] of [['tanganL', -badan.bahuX], ['tanganR', badan.bahuX]]) {
    const dx = p[k][0] - sx, dy = p[k][1] - badan.bahuY, m = Math.min(1, (2 * badan.lengan) / Math.hypot(dx, dy));
    p[k] = [sx + dx * m, badan.bahuY + dy * m];
  }
  return { ...p, t, x: posisi.x, z: posisi.z, lapisan: posisi.lapisan, hadap };
}
