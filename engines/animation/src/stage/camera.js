import { ease, lerp } from '../motion.js';
import { JARAK_BERDUA, adeganPada, dariRangka, poseAt, rangka, shotPada, sisiKepala } from '../rig/pose.js';

// Satu satuan dunia = 100 satuan rangka. Kamera melihat ke titik (x, y) di bidang z = 0; y = 1400 adalah tanah.
export const FOV = 50;
export const LAYAR = 9.6 / Math.tan((FOV * Math.PI) / 360);

function sumbu(yaw, pitch) {
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  return { depan: [-sy * cp, -sp, -cy * cp], kanan: [cy, 0, -sy], atas: [-sy * sp, cp, -cy * sp] };
}
const titik = (a, b, k) => a.map((v, i) => v + b[i] * k);
const kali = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

export function letak({ x, y, zoom, yaw = 0, pitch = 0 }) {
  const fokus = [(x - 540) / 100, (1400 - y) / 100, 0];
  return { fokus, posisi: titik(fokus, sumbu(yaw, pitch).depan, -LAYAR / zoom) };
}

// Titik dunia -> piksel layar. Karakter digambar di (x, y) dengan skala s.
export function project(cam, x, z, y = 0) {
  const { depan, kanan, atas } = sumbu(cam.yaw ?? 0, cam.pitch ?? 0);
  const d = titik([x, y, z], letak(cam).posisi, -1), s = LAYAR / kali(d, depan);
  return { x: 540 + kali(d, kanan) * s * 100, y: 960 - kali(d, atas) * s * 100, s };
}

// Kebalikan project: kamera yang menaruh titik dunia di (sx, sy) dengan skala s.
function bidik([x, y, z], sx, sy, s, yaw, pitch) {
  const { depan, kanan, atas } = sumbu(yaw, pitch);
  let c = titik([x, y, z], depan, -LAYAR / s);
  c = titik(titik(c, kanan, (540 - sx) / 100 / s), atas, (sy - 960) / 100 / s);
  const jarak = -c[2] / depan[2], f = titik(c, depan, jarak);
  return { x: 540 + 100 * f[0], y: 1400 - 100 * f[1], zoom: LAYAR / jarak, yaw, pitch };
}

// Titik (x, z) pada benda yang ditaruh -> lantai dunia
const diLantai = (b, x, z) => ({ x: b.x + x * Math.cos(b.putar) + z * Math.sin(b.putar), z: b.z + z * Math.cos(b.putar) - x * Math.sin(b.putar) });
export const tapak = (b) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => diLantai(b, (i * b.ukuran.panjang) / 2, (j * b.ukuran.lebar) / 2));

// Ukuran tenang tanpa napas dan lompatan, supaya kamera tidak ikut bergoyang
function ukur({ look, pose }) {
  const b = rangka(look), kepala = lerp(b.kaki, pose.dudukan * 100, pose.duduk) - b.kepalaY;
  return { x: pose.x, z: pose.z, kepala, sisi: sisiKepala(look), ry: b.kepalaRY };
}

// Kamera yang memuat semua orang; `jangkar` = [bagian tubuh, y layar] yang dikunci.
function muat(orang, { yaw, pitch, sMaks, lebar, jangkar: [bagian, yLayar], tengah = 540 }) {
  const xs = orang.map((o) => o.x), zs = orang.map((o) => o.z);
  const pusat = [(Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2];
  let s = sMaks, sx = tengah, sy = yLayar, cam;
  for (let i = 0; i < 14; i++) {
    cam = bidik(pusat, sx, sy, s, yaw, pitch);
    const q = orang.map((o) => ({ o, ...project(cam, o.x, o.z) }));
    const kiri = Math.min(...q.map((p) => p.x - p.o.sisi * p.s)), kanan = Math.max(...q.map((p) => p.x + p.o.sisi * p.s));
    const y = bagian === 'kaki' ? Math.max(...q.map((p) => p.y)) : Math.min(...q.map((p) => p.y - p.o.kepala * p.s));
    // tokoh di depan tokoh yang jauh di belakang tampak besar; kepalanya tetap di dalam gambar dan di atas subtitle
    const tinggi = bagian === 'kaki' ? y - Math.min(...q.map((p) => p.y - (p.o.kepala + 1.3 * p.o.sisi) * p.s))
      : Math.max(...q.map((p) => p.y - (p.o.kepala - (p.o.ry ?? p.o.sisi)) * p.s)) - y;
    const ruangY = bagian === 'kaki' ? yLayar - 130 : 1460 - yLayar;
    s = Math.min(sMaks, (s * lebar) / (kanan - kiri), tinggi > 0 ? (s * ruangY) / tinggi : Infinity);
    sx += tengah - (kiri + kanan) / 2;
    sy += yLayar - y;
  }
  return cam;
}

// Pilihan tokoh dan arah memakai keadaan awal shot, supaya kamera tidak melompat saat ada yang berjalan.
const awal = (shot, p) => shot.pemain.find((q) => q.karakter === p.karakter);
function terdekat(shot, p, lain) {
  const a = awal(shot, p), jarak = (q) => { const b = awal(shot, q); return Math.hypot(a.x - b.x, a.z - b.z); };
  return lain.filter((q) => q !== p).sort((q, r) => jarak(q) - jarak(r))[0];
}

function pasangan(shot, pemain) {
  const p = pemain.find((q) => q.karakter === shot.pembicara);
  return p ? [p, terdekat(shot, p, pemain)].filter(Boolean) : pemain.slice(0, 2);
}
function lawan(shot, p, pemain) {
  const { x, hadap } = awal(shot, p), didepan = pemain.filter((q) => (awal(shot, q).x - x) * hadap > 0);
  return terdekat(shot, p, didepan.length ? didepan : pemain);
}

const YAW_BAHU = 0.3;
// cukup jauh di bawah kepala, supaya mulut pemegang tidak ikut terlihat pada kamera detail
const tinggiBenda = (b) => b.kepalaY + 270;

// Kecurangan tempat yang lazim di film, hanya selama shot itu. Dipakai kamera dan panggung, jadi keduanya selalu cocok.
// `genggam` = letak kedua kepalan terhadap pusat benda pada kamera detail.
export function aturTempat(shot, pemain, genggam = [[-50, 0], [50, 0]]) {
  if (shot.kamera === 'berdua' && pemain.length > 1) {
    const [a, b] = pasangan(shot, pemain), d = Math.abs(a.pose.x - b.pose.x), lebih = d - JARAK_BERDUA;
    const dua = [a, b].map((p) => awal(shot, p)), [kiri, kanan] = dua.map((p) => p.x).sort((x, y) => x - y);
    const bebas = dua.every((p) => p.lapisan === 'tengah' && !p.posisiBerikut) && !shot.pemain.some((p) => p.x > kiri && p.x < kanan);
    // dua tokoh yang berdiri diam dirapatkan supaya wajahnya cukup besar
    if (lebih > 0 && bebas) return pemain.map((p) => (p === a || p === b ? { ...p, pose: { ...p.pose, x: p.pose.x + (awal(shot, p).x === kiri ? lebih : -lebih) / 2 } } : p));
  }
  if (shot.kamera === 'bahu') {
    const k = pemain.find((p) => p.karakter === shot.sasaran), l = lawan(shot, k, pemain);
    if (!l) return pemain;
    // k dipindah ke dekat kamera, membelakangi penonton, di sisi asalnya
    const h = Math.sign(awal(shot, l).x - awal(shot, k).x) || 1, yaw = -YAW_BAHU * h, maju = 5.4, samping = -2.68 * h;
    const x = l.pose.x + Math.sin(yaw) * maju + Math.cos(yaw) * samping, z = l.pose.z + Math.cos(yaw) * maju - Math.sin(yaw) * samping;
    const baru = { ...k, punggung: true, pose: { ...k.pose, x, z, duduk: 0, lapisan: 'tengah' } };
    return pemain.map((p) => (p === k ? baru : p === l ? { ...l, dilihat: h } : p));
  }
  if (shot.kamera === 'detail') {
    return pemain.map((p) => {
      if (p.properti !== shot.sasaran) return p;
      const [tanganL, tanganR] = genggam.map(([x, y]) => [x, y + tinggiBenda(rangka(p.look))]);
      return { ...p, pose: { ...p.pose, tanganL, tanganR, pinggulX: 0, miring: 0, tekan: 0, udara: 0, tunjuk: 0 } };
    });
  }
  return pemain;
}

// Pose penunggang: tangan di setang dan kaki di pijakan seperti yang terlihat kamera ini, untuk semua ukuran badan dan kedua arah.
export function kendarai(cam, { look, pose }, b, pegangan, pijakan) {
  const o = project(cam, pose.x, pose.z), badan = rangka(look);
  // [jauh, dekat] dari kamera
  const pasang = (dua) => dua.map(([x, y, z]) => { const w = diLantai(b, x, z), q = project(cam, w.x, w.z, y); return { x: (q.x - o.x) / o.s, y: (q.y - o.y) / o.s, z: w.z }; }).sort((p, q) => p.z - q.z);
  const [jauh, dekat] = pose.hadap > 0 ? ['L', 'R'] : ['R', 'L'], baru = { ...pose };
  pasang(pegangan).forEach((q, i) => {
    const k = `tangan${[jauh, dekat][i]}`, sx = k === 'tanganL' ? -badan.bahuX : badan.bahuX, [x, y] = dariRangka(look, pose, q);
    const m = Math.min(1, (2 * badan.lengan) / Math.hypot(x - sx, y - badan.bahuY));
    baru[k] = [lerp(pose[k][0], sx + (x - sx) * m, pose.duduk), lerp(pose[k][1], badan.bahuY + (y - badan.bahuY) * m, pose.duduk)];
  });
  pasang(pijakan).forEach((q, i) => { const k = `kaki${[jauh, dekat][i]}`, [x, y, ...arah] = pose[k]; baru[k] = [lerp(x, q.x, pose.duduk), lerp(y, q.y, pose.duduk), ...arah]; });
  return baru;
}

// Titik benda pada kamera detail: di antara kedua tangan pemegang, di tempat tetapnya, atau di permukaan latar (meta.permukaan).
export function tempatBenda(shot, pemain, meta) {
  const p = pemain.find((q) => q.properti === shot.sasaran);
  if (!p) return { ...meta.permukaan, ...shot.benda?.find((b) => b.properti === shot.sasaran), dipegang: false };
  const b = rangka(p.look);
  return { x: p.pose.x, y: (lerp(b.kaki, p.pose.dudukan * 100, p.pose.duduk) - tinggiBenda(b)) / 100, z: p.pose.z, dipegang: true };
}

// u = 0..1 sepanjang shot. `asli` = pemain dari pemainPada, `meta` = meta.json latar.
export function shotCamera(shot, u, asli, meta) {
  const k = ease(u), sisi = shot.indeks % 2 ? 1 : -1;
  const gerak = shot.gerakKamera;
  const dorong = gerak === 'maju-pelan' ? lerp(0.88, 1, k) : gerak === 'mundur-pelan' ? lerp(1, 0.88, k) : 1;
  const geser = { 'geser-kiri': 1, 'geser-kanan': -1 }[gerak] ?? 0;
  const tengah = 540 + geser * lerp(-50, 50, k), lebar = geser ? 880 : 980;
  const putar = gerak === 'memutar' ? lerp(-0.12, 0.12, k) : 0;
  const pemain = aturTempat(shot, asli);
  const tokoh = pemain.find((p) => p.karakter === shot.sasaran);

  const bersama = (orang, yaw, pitch, sMaks, jangkar) =>
    muat(orang, { yaw: yaw * sisi + putar, pitch, sMaks: sMaks * dorong, lebar: lebar * dorong, jangkar, tengah });
  const kepala = (p, s, y, yaw, x = tengah) => {
    const o = ukur(p);
    return bidik([o.x, 0, o.z], x, y + o.kepala * s * dorong, s * dorong, yaw + putar, 0.04);
  };

  switch (shot.kamera) {
    case 'berdua': return bersama(pasangan(shot, pemain).map(ukur), 0.12, 0.04, 1.55, ['kepala', 700]);
    case 'bahu': {
      const l = pemain.find((p) => p.dilihat);
      // punggung di depan bergeser jauh lebih cepat, jadi gerak kamera diperkecil
      if (l) return kepala(l, 1.75, 740, -YAW_BAHU * l.dilihat - 0.75 * putar, lerp(tengah, 540, 0.6) + 120 * l.dilihat);
    }
    // falls through: bahu tanpa lawan bicara menjadi dekat
    case 'dekat': return kepala(tokoh, 2.25, 740, 0.16 * awal(shot, tokoh).hadap, tengah - 40 * awal(shot, tokoh).hadap);
    case 'sangat-dekat': return kepala(tokoh, 3, 850, 0.08 * awal(shot, tokoh).hadap);
    case 'detail': {
      const b = tempatBenda(shot, pemain, meta);
      return bidik([b.x, b.y, b.z], tengah, 800, 7 * dorong, (b.dipegang ? 0.08 * sisi : 0.22) + putar, b.dipegang ? 0 : 0.45);
    }
    default: {
      // tempat asal dan tujuan sekaligus, supaya kamera diam selama tokoh berjalan
      const orang = pemain.flatMap((p) => {
        const s = awal(shot, p);
        return [s, s.posisiBerikut ?? s].map(({ x, z }) => ({ ...ukur(p), x, z }));
      });
      if (!orang.length) orang.push({ x: 0, z: 0, kepala: 593, sisi: 400 });
      // benda yang diminta storyboard ikut termuat, sampai ke sudut tapaknya
      orang.push(...(shot.benda ?? []).filter((b) => b.posisi).flatMap(tapak).map((p) => ({ ...p, kepala: 0, sisi: 10 })));
      const [yaw, pitch, s] = { lebar: [0.08, 0.05, 1.18], rendah: [0.18, -0.13, 1.3], atas: [0.22, 0.45, 1.05] }[shot.kamera];
      return bersama(orang, yaw, pitch, s, ['kaki', 1430]);
    }
  }
}

// Isi panggung pada waktu t. looks = { [id]: isi library/characters/<id>.json }.
export function pemainPada(timeline, t, looks) {
  const shot = shotPada(timeline, t), adegan = adeganPada(timeline, shot);
  const ambil = timeline.aksi.filter((a) => a.properti && a.t <= t + 1e-6 && a.t >= adegan[0].dari - 1e-6);
  return shot.pemain.map(({ karakter }) => {
    const properti = ambil.findLast((a) => a.karakter === karakter)?.properti;
    return {
      karakter, look: looks[karakter], pose: poseAt(timeline, karakter, t, looks[karakter]),
      // satu benda, satu pemegang: pengambil terakhir
      properti: ambil.findLast((a) => a.properti === properti)?.karakter === karakter ? properti : undefined,
    };
  });
}
