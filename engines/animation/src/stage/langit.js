// Cuaca, petir, dan warna akhir sebagai fungsi murni dari waktu. Dipakai panggung dan penyusun timeline.
// hujan = banyaknya tetes, basah = genangan dan kilap tanah, angin = goyangan dan miringnya hujan,
// mendung = tebal awan, redupnya matahari, dan udara yang memudar; semuanya 0..1.
export const CUACA = {
  cerah: { hujan: 0, basah: 0, angin: 0, mendung: 0 },
  berangin: { hujan: 0, basah: 0, angin: 1, mendung: 0 },
  berkabut: { hujan: 0, basah: 0, angin: 0, mendung: 0.45, kabut: true },
  gerimis: { hujan: 0.35, basah: 0.6, angin: 0.15, mendung: 0.6 },
  hujan: { hujan: 1, basah: 1, angin: 0.35, mendung: 0.85 },
  petir: { hujan: 1, basah: 1, angin: 0.7, mendung: 1, petir: true },
};

const pecahan = (x) => x - Math.floor(x);
const acak = (...n) => pecahan(Math.sin(n.reduce((s, v, i) => s + v * [12.9898, 78.233, 37.719, 4.581][i], 1.37)) * 43758.5453);
const nomor = (teks) => [...teks].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);

// ---------- petir ----------
const PADAM = 0.4; // kilat selalu padam sebelum shot terpendek (0.5 detik) berakhir
const RENGGANG = 2.6;

// adegan = { id, dari, sampai, cuaca, shot: [{ dari, efek }] } -> [{ t, guntur }], guntur = detik mulai bunyinya
export function jadwalPetir({ id, dari, sampai, cuaca, shot }) {
  const n = nomor(id), sengaja = shot.filter((s) => s.efek?.includes('petir')).map((s) => s.dari + 0.05);
  const alami = [];
  if (CUACA[cuaca].petir) {
    for (let t = dari + 1 + acak(n, 1), i = 2; t < sampai - 1.8; t += 4 + 4 * acak(n, i++)) {
      if (sengaja.every((s) => Math.abs(s - t) > RENGGANG)) alami.push(t);
    }
  }
  return [...sengaja, ...alami].sort((a, b) => a - b).map((t, i) => ({ t, guntur: t + 0.35 + 1.1 * acak(n, i, 3) }));
}

// Terang kilat 0..1: satu kedipan pendek, lalu kedipan kedua yang meluruh. adegan = { kilat: [detik] }
export function petirPada(t, { kilat }) {
  return kilat.reduce((terang, mulai) => {
    const d = t - mulai;
    if (d < 0 || d > PADAM) return terang;
    return Math.max(terang, 1 - d / 0.1, d < 0.13 ? 0 : 0.85 * (1 - (d - 0.13) / (PADAM - 0.13)) ** 2);
  }, 0);
}

// ---------- hujan ----------
export const TINGGI_HUJAN = 18;
// Tetes ke-i pada detik t. u, w = letak mendatar 0..1, undian baru setiap kali jatuh; y = tinggi; geser = terbawa angin.
export function tetes(i, t, { hujan, angin }) {
  const laju = (15 + 11 * hujan) * (0.85 + 0.3 * acak(i, 1)), s = (t * laju) / TINGGI_HUJAN + acak(i, 2), n = Math.floor(s);
  const y = TINGGI_HUJAN * (1 - (s - n)), miring = 0.05 + 0.22 * angin;
  return { u: acak(i, n, 3), w: acak(i, n, 4), y, geser: miring * (TINGGI_HUJAN - y), miring, panjang: laju / 34, k: acak(i, 5) };
}
// Percikan ke-i di tanah; umur 0..1
export function percikan(i, t) {
  const s = t / (0.3 + 0.25 * acak(i, 6)) + acak(i, 7), n = Math.floor(s);
  return { u: acak(i, n, 8), w: acak(i, n, 9), umur: s - n, k: acak(i, n, 10) };
}
// Apakah titik itu di bawah salah satu atap; atap = [{ x1, x2, y, z }], z = tepi depannya. Di belakang rumah tetap hujan.
const DALAM_ATAP = 10;
export const teduh = (atap = [], x, z, y = 0) => atap.some((a) => x >= a.x1 && x <= a.x2 && z <= a.z && z > a.z - DALAM_ATAP && y < a.y);

// Tetes dari tepi atap: menggantung sebentar, lalu jatuh dipercepat. y = 1 di atap, 0 di tanah.
export function tetesAtap(i, t, basah) {
  const s = t / ((0.9 + 0.8 * acak(i, 11)) / (0.4 + basah)) + acak(i, 12), f = s - Math.floor(s);
  return { y: 1 - Math.max(0, (f - 0.15) / 0.85) ** 2, laju: Math.max(0, f - 0.15), geser: acak(i, 13) };
}
// Hembusan angin -1..1 yang tidak terasa berulang
export const hembus = (t) => 0.55 * Math.sin(t * 1.7) + 0.3 * Math.sin(t * 2.9 + 1) + 0.15 * Math.sin(t * 6.1 + 2);

// ---------- warna akhir ----------
// jenuh dan kontras 1 = tetap; kali dan tambah per kanal merah, hijau, biru
export const GRADE = {
  netral: { jenuh: 1, kontras: 1, kali: [1, 1, 1], tambah: [0, 0, 0] },
  hangat: { jenuh: 1.05, kontras: 1.02, kali: [1.02, 1, 0.965], tambah: [0.008, 0.002, 0] },
  dingin: { jenuh: 0.93, kontras: 1.04, kali: [0.93, 0.99, 1.06], tambah: [0, 0.006, 0.02] },
  mencekam: { jenuh: 0.78, kontras: 1.1, kali: [0.95, 0.95, 1.05], tambah: [0, 0.004, 0.02] },
  kenangan: { jenuh: 0.42, kontras: 0.92, kali: [1.1, 1.0, 0.82], tambah: [0.05, 0.03, 0.005] },
  senja: { jenuh: 1.08, kontras: 1.03, kali: [1.05, 0.99, 0.94], tambah: [0.01, 0, 0.012] },
};
export function pilihGrade({ suasana, cuaca = 'cerah', kilasBalik }) {
  if (kilasBalik) return 'kenangan';
  if (suasana === 'mencekam') return 'mencekam';
  if (CUACA[cuaca].mendung) return 'dingin';
  return { siang: 'hangat', pagi: 'hangat', senja: 'senja' }[suasana] ?? 'netral';
}
