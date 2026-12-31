import GERAKAN from '../../../../library/gestures/index.js';
import { blink, clamp, ease, lerp, spr } from '../motion.js';

// 1 satuan dunia panggung = 100 satuan rangka
const DUNIA = 100;
const DUDUKAN = 1.4;
const EPS = 1e-6;

// Rentang tiap kunci pose. tanganL/tanganR dibatasi panjang lengan, bukan kotak.
const TELAPAK = [[-150, 150], [-60, 0], [-1, 1]];
export const RENTANG = {
  udara: [0, 90], tekan: [-0.12, 0.2], pinggulX: [-60, 60], miring: [-20, 20], kepala: [-20, 20],
  toleh: [-1, 1], lihatX: [-1, 1], lihatY: [-1, 1], mata: [0, 1.35], pupil: [0.25, 0.55],
  alis: [-12, 24], alisMiring: [-20, 20], senyum: [-1, 1], serong: [-1, 1], mulut: [0, 1],
  kakiL: TELAPAK, kakiR: TELAPAK, keringat: [0, 1], pipi: [0, 1], duduk: [0, 1], tunjuk: [0, 1], rambut: [-25, 25],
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
  tanganL: [15, 0.6], tanganR: [15, 0.6], kakiL: [15, 0.8], kakiR: [15, 0.8],
  udara: [26, 0.95], tekan: [20, 0.5], pinggulX: [9, 0.6], miring: [12, 0.55], kepala: [13, 0.55, 0.05],
  toleh: [16, 0.8], lihatX: [22, 0.9], lihatY: [22, 0.9], mata: [17, 0.7], pupil: [20, 0.9],
  alis: [14, 0.65], alisMiring: [16, 0.65], senyum: [18, 0.8], serong: [16, 0.8], mulut: [20, 0.9],
  keringat: [10, 0.95], pipi: [8, 0.95], duduk: [14, 0.8], tunjuk: [18, 0.95],
};

const kali = (id, n) => [...id].reduce((h, c) => (h * n + c.charCodeAt(0)) % 9973, 7);
export const benih = (id) => kali(id, 31);

// Ukuran tubuh; koordinat lokal badan berpusat di pinggul, y negatif ke atas.
export function rangka({ badan: { tinggi, lebar, kepala } }) {
  return {
    tinggi, lebar, kepala,
    kaki: 250 * tinggi,
    lengan: 118 * Math.sqrt(tinggi),
    bahuX: 70 * lebar,
    bahuY: -172 * tinggi,
    leherY: -215 * tinggi,
    kepalaY: -215 * tinggi - 128 * kepala,
    kepalaRX: 158 * kepala,
    kepalaRY: 146 * kepala,
  };
}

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

function campur(daftar, t, nilai) {
  const p = { ...nilai(daftar[0]) };
  for (const s of daftar.slice(1)) {
    const q = nilai(s);
    for (const k in p) {
      const [w, z, jeda = 0] = PEGAS[k];
      p[k] = Array.isArray(p[k])
        // y sedikit terlambat supaya lintasan tangan melengkung
        ? p[k].map((v, i) => lerp(v, q[k][i], spr(t - s.t - i * 0.03, w, z)))
        : lerp(p[k], q[k], spr(t - s.t - jeda, w, z));
    }
  }
  return p;
}

function cermin(p) {
  const q = { ...p };
  for (const k of ['pinggulX', 'miring', 'kepala', 'toleh', 'lihatX', 'serong']) if (k in p) q[k] = -p[k];
  if (p.tanganL) [q.tanganL, q.tanganR] = [p.tanganR, p.tanganL].map(([x, y]) => [-x, y]);
  if (p.kakiL) [q.kakiL, q.kakiR] = [p.kakiR, p.kakiL].map(([x, y, arah]) => [-x, y, -arah]);
  return q;
}

// Perpindahan tempat: 2.2 satuan/detik, dipercepat (paling cepat 5) supaya tiba sebelum shot berakhir.
function susunJalan(adegan, aksi, awal) {
  const daftar = [];
  for (const a of aksi) {
    if (!a.ke) continue;
    const dari = tempatPada(daftar, awal, a.t);
    // titik seperti balik pintu punya titik singgah, supaya jalannya tidak menembus dinding dan perabot
    const rute = [dari, dari.lewat, a.ke.lewat, a.ke].filter(Boolean);
    const dx = a.ke.x - dari.x, jarak = rute.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - rute[i].x, p.z - rute[i].z), 0);
    if (jarak < 0.05) continue;
    const shot = adegan.findLast((s) => s.dari <= a.t + EPS);
    const tujuan = shot.pemain.find((p) => p.karakter === a.karakter)?.posisiBerikut;
    const lama = Math.max(Math.min(jarak / 2.2 + 0.25, shot.sampai - a.t), jarak / 5 + 0.25, 0.5);
    // langkah kaki jalan yang digantikan memudar selagi jalan baru mulai
    if (daftar.length) daftar.at(-1).padam = Math.min(daftar.at(-1).selesai, a.t + 0.3);
    daftar.push({
      mulai: a.t, selesai: a.t + lama, padam: a.t + lama, lama, dari, rute, jarak,
      ke: { ...a.ke, lapisan: tujuan?.lapisan ?? dari.lapisan },
      hadap: Math.sign(dx) || 1,
      samping: Math.abs(dx) / jarak,
      // makin cepat makin lebar langkahnya, supaya kaki tidak berkedip
      langkah: Math.max(96, (30 * jarak) / (lama - 0.25)),
    });
  }
  return daftar;
}

// Bagian jarak yang sudah ditempuh, dengan awal dan akhir yang dihaluskan
function porsi({ mulai, lama }, t) {
  const u = clamp(t - mulai, 0, lama), a = Math.min(0.25, lama / 2), v = 1 / (lama - a);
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
  while (sisaJarak > (ruas = Math.hypot(j.rute[i + 1].x - j.rute[i].x, j.rute[i + 1].z - j.rute[i].z)) && i < j.rute.length - 2) { sisaJarak -= ruas; i++; }
  const [a, b] = [j.rute[i], j.rute[i + 1]], u = ruas ? sisaJarak / ruas : 1;
  return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), lapisan: tertutup ? 'belakang-benda' : 'tengah' };
}

function susunGerak(adegan, aksi, jalan, karakter) {
  const mulai = adegan[0].dari;
  // id null = istirahat: diam saat berdiri, tangan di pangkuan saat duduk
  const gerak = [{ t: mulai, id: null }];
  const postur = [];
  let langkah;
  for (const { t: saat, gerakan: id } of aksi) {
    if (!id) continue;
    const g = GERAKAN[id];
    if (!g) throw new Error(`Gerakan "${id}" tidak ada di library/gestures.`);
    // hanya duduk yang menunggu sampai tiba; jalan baru membatalkan duduk yang masih menunggu
    const t = id === 'duduk' ? Math.max(saat, langkah?.selesai ?? saat) : saat;
    if (id === 'jalan') {
      langkah = jalan.findLast((j) => j.mulai === t) ?? langkah;
      while (postur.at(-1)?.t > t) postur.pop();
    }
    if (id === 'duduk' || id === 'jalan') postur.push({ t, duduk: id === 'duduk' });
    while (gerak.length && (gerak.at(-1).t > t || (gerak.at(-1).t === t && t === mulai && g.durasi === null && id !== 'jalan'))) gerak.pop();
    gerak.push({ t, id: id === 'duduk' ? null : id });
    const selesai = id === 'jalan' ? jalan.findLast((j) => j.mulai === t)?.selesai ?? t : g.durasi && t + g.durasi;
    if (selesai != null) gerak.push({ t: selesai, id: null });
  }

  const hadapPada = (t) => {
    const shot = adegan.findLast((s) => s.dari <= t + EPS);
    const j = jalan.findLast((w) => w.mulai <= t);
    if (j && (t < j.selesai || shot.dari < j.selesai)) return (t >= j.selesai && j.ke.hadap) || j.hadap;
    return shot.pemain.find((p) => p.karakter === karakter).hadap;
  };
  const babak = (g, t, duduk = false) => ({ id: g.id ?? (duduk ? 'duduk' : 'diam'), t, mulai: g.t, duduk, hadap: hadapPada(t) });
  const waktu = [...new Set([...gerak, ...postur, ...adegan.map((s) => ({ t: s.dari })), ...jalan.flatMap((j) => [{ t: j.mulai }, { t: j.selesai }])].map((s) => s.t))];
  // keadaan pembuka selalu ikut, supaya gerakan sekali pakai di frame pertama tetap berangkat dari diam
  return [
    babak(gerak[0], mulai, postur.find((p) => p.t === mulai)?.duduk),
    ...waktu.sort((a, b) => a - b).map((t) => babak(gerak.findLast((s) => s.t <= t), t, postur.findLast((p) => p.t <= t)?.duduk)),
  ];
}

const barisPada = (baris, t) => baris.find((b) => t >= b.dari && t <= b.sampai);

function suara(baris, karakter, t) {
  const b = barisPada(baris, t);
  if (b?.karakter !== karakter) return 0;
  const f = (t - b.dari) * 30, i = Math.floor(f);
  return clamp(lerp(b.rms[i] ?? 0, b.rms[i + 1] ?? 0, f - i) * 1.15 - 0.08);
}

export function poseAt(timeline, karakter, t, look) {
  const shot = shotPada(timeline, t);
  const pemain = shot.pemain.find((p) => p.karakter === karakter);
  if (!pemain) return null;

  const adegan = adeganPada(timeline, shot), mulai = adegan[0].dari, akhir = adegan.at(-1).sampai;
  const aksi = timeline.aksi.filter((a) => a.karakter === karakter && a.t >= mulai && a.t < akhir);
  const awal = adegan[0].pemain.find((p) => p.karakter === karakter);
  const jalan = susunJalan(adegan, aksi, { x: awal.x, z: awal.z, lapisan: awal.lapisan, lewat: awal.lewat });
  const gerak = susunGerak(adegan, aksi, jalan, karakter);
  const wajah = [{ t: mulai, ekspresi: 'datar' }, ...aksi.filter((a) => a.ekspresi)];
  while (wajah[1]?.t === mulai) wajah.shift();

  const badan = rangka(look), acak = benih(look.id), fase = (acak % 63) / 10, tempo = 1.05 + (kali(look.id, 17) % 40) / 100;
  const tegak = {
    udara: 0, tekan: 0, pinggulX: 0, miring: 0, kepala: 0, toleh: 0.32, tunjuk: 0,
    kakiL: [-42 * badan.lebar, 0, -1], kakiR: [42 * badan.lebar, 0, 1],
  };

  // Semua kecuali rambut, supaya rambut bisa membaca keadaan sesaat sebelumnya.
  const inti = (s) => {
    const lampau = (d) => d.filter((x) => x.t <= s + EPS);
    let energi = 0;
    for (let k = -4; k <= 4; k++) energi += suara(timeline.baris, karakter, s + k / 30) / 9;

    const posisi = tempatPada(jalan, awal, s);
    const ctx = { t: s, badan, posisi, posisiBerikut: pemain.posisiBerikut, energi };
    const melangkah = (j) => GERAKAN.jalan.pose(s - j.mulai, {
      ...ctx, posisiBerikut: j.ke, tempuh: porsi(j, s) * j.jarak * DUNIA, langkah: j.langkah, samping: j.samping,
    });

    const muka = campur(lampau(wajah), s, ({ ekspresi }) => ({
      ...NETRAL, ...EKSPRESI[ekspresi],
      ...(ekspresi === 'takut' && { lihatX: EKSPRESI.takut.lihatX + 0.09 * Math.sin(s * 40) }),
    }));
    const dasar = { ...tegak, ...GERAKAN.diam.pose(0, ctx), ...muka };
    const p = campur(lampau(gerak), s, (g) => {
      const j = g.id === 'jalan' && jalan.findLast((w) => w.mulai === g.mulai);
      const { kakiL, kakiR, ...atas } = j ? melangkah(j) : GERAKAN[g.id].pose(s - g.mulai, ctx);
      const q = { ...dasar, ...atas, duduk: g.duduk ? 1 : 0 };
      // kaki melangkah diatur jalur perpindahan di bawah, supaya gerakan lain boleh dipakai sambil berjalan
      if (g.id !== 'jalan' && !g.duduk && kakiL) Object.assign(q, { kakiL, kakiR });
      if (g.duduk) Object.assign(q, {
        kakiL: [-70 * badan.lebar, 0, -1], kakiR: [70 * badan.lebar, 0, 1],
        udara: q.udara * 0.25, pinggulX: q.pinggulX * 0.4, miring: q.miring * 0.7,
      });
      return g.hadap < 0 ? cermin(q) : q;
    });

    for (const j of jalan) {
      const laju = ease((s - j.mulai) / 0.3) * ease((j.padam - s) / 0.2);
      if (!laju) continue;
      const { kakiL, kakiR } = melangkah(j);
      const langkah = j.hadap < 0 ? cermin({ kakiL, kakiR }) : { kakiL, kakiR };
      for (const k of ['kakiL', 'kakiR']) p[k] = p[k].map((v, i) => lerp(v, langkah[k][i], laju));
    }

    // napas dan ayunan yang tidak pernah berhenti
    const a = s * tempo * 1.2 + fase;
    p.tekan += 0.012 * Math.sin(s * (2.2 + tempo * 0.6) + fase) - 0.02 * energi;
    p.pinggulX += 5 * Math.sin(a) * (1 - 0.6 * p.duduk);
    p.miring += 1.1 * Math.sin(a + 0.6);
    p.kepala += 1.3 * Math.sin(a - 0.3) + 2.5 * energi * Math.sin(s * 8 + fase);
    p.lihatX += 0.3 * Math.sin(s * tempo * 0.8 + fase) ** 3;
    p.tanganL = [p.tanganL[0] + 3 * Math.sin(a + 1), p.tanganL[1] + 3 * Math.sin(a * 1.3)];
    p.tanganR = [p.tanganR[0] + 3 * Math.sin(a + 1.6), p.tanganR[1] + 3 * Math.sin(a * 1.3 + 1)];
    p.mata *= 1 - blink(s, acak);

    // selama ada yang bicara, hanya mulut pembicara yang terbuka; jeda 0.35 detik antar baris ikut dihitung
    const dialog = Math.max(0, ...timeline.baris.map((b) => ease((0.6 - Math.max(b.dari - s, s - b.sampai)) / 0.2)));
    p.mulut = Math.max(p.mulut * (1 - dialog), suara(timeline.baris, karakter, s));
    return { p, posisi };
  };

  const { p, posisi } = inti(t);
  const { p: q } = inti(Math.max(mulai, t - 0.09));
  p.rambut = (q.kepala + q.miring - p.kepala - p.miring) * 1.1 + (p.udara - q.udara) * 0.18;

  for (const [k, r] of Object.entries(RENTANG)) {
    p[k] = Array.isArray(p[k]) ? p[k].map((v, i) => clamp(v, ...r[i])) : clamp(p[k], ...r);
  }
  for (const [k, sx] of [['tanganL', -badan.bahuX], ['tanganR', badan.bahuX]]) {
    const dx = p[k][0] - sx, dy = p[k][1] - badan.bahuY, m = Math.min(1, (2 * badan.lengan) / Math.hypot(dx, dy));
    p[k] = [sx + dx * m, badan.bahuY + dy * m];
  }

  return {
    ...p, t, x: posisi.x, z: posisi.z, lapisan: posisi.lapisan,
    hadap: gerak.findLast((g) => g.t <= t + EPS).hadap,
    dudukan: (jalan.some((j) => j.selesai <= t && j.mulai >= shot.dari - EPS) ? pemain.posisiBerikut ?? pemain : pemain).dudukan ?? DUDUKAN,
  };
}
