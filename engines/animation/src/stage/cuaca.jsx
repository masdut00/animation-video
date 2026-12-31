import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { LAYAR, letak, project } from './camera.js';
import { hembus, percikan, teduh, tetes, tetesAtap } from './langit.js';
import { acak, gradasi, sekali, tekstur, teksturPendar } from './parts.jsx';

// ---------- langit dan cahaya ----------
// Warna awan diambil dari warna kabut latar, jadi ikut siang, senja, atau malam tanpa data tambahan.
export function warnaAwan(tebal) {
  const c = new THREE.Color(tebal).convertLinearToSRGB(), l = 0.3 * c.r + 0.55 * c.g + 0.15 * c.b;
  return `#${c.lerp(new THREE.Color(l, l * 1.02, l * 1.1), 0.55).multiplyScalar(0.12 + 0.68 * l).convertSRGBToLinear().getHexString()}`;
}
export const campurWarna = (a, b, u) => `#${new THREE.Color(a).lerp(new THREE.Color(b), u).getHexString()}`;

// Redupnya matahari hanya berlaku selama menggambar, jadi cahaya milik latar tidak pernah berubah.
export const Redup = ({ mendung }) => {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    let dalam = 0, asli = [];
    // pantulan genangan menggambar scene yang sama di tengah gambar utama
    scene.onBeforeRender = () => {
      if (dalam++) return;
      scene.traverse((o) => { if ((o.isDirectionalLight || o.isHemisphereLight) && o.name !== 'kilat') asli.push([o, o.intensity]); });
      asli.forEach(([o, i]) => { o.intensity = i * (o.isDirectionalLight ? 1 - 0.78 * mendung : 1 - 0.2 * mendung); });
    };
    scene.onAfterRender = () => { if (!--dalam) { asli.forEach(([o, i]) => { o.intensity = i; }); asli = []; } };
    return () => { scene.onBeforeRender = scene.onAfterRender = () => {}; };
  }, [scene, mendung]);
  return null;
};
export const CahayaKilat = ({ kilat, jendela }) => (
  <directionalLight name="kilat" position={jendela ? [jendela.x * 2, jendela.y + 6, 9] : [-9, 22, 6]} color="#cfdcff" intensity={kilat * (jendela ? 1.5 : 2.2)} />
);

const awan = () => tekstur('awan mendung', 1024, 512, (g, w, h) => {
  g.fillStyle = '#a6a6a6';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const x = acak(i) * w, y = h * (0.02 + 0.86 * acak(i + 0.4)), r = 40 + 95 * acak(i + 0.7), terang = i % 2 ? 255 : 40;
    for (const dx of [-w, 0, w]) {
      const c = g.createRadialGradient(x + dx, y - r * 0.2, 0, x + dx, y, r);
      c.addColorStop(0, `rgba(${terang},${terang},${terang},.26)`);
      c.addColorStop(1, `rgba(${terang},${terang},${terang},0)`);
      g.fillStyle = c;
      g.fillRect(x + dx - r, y - r, 2 * r, 2 * r);
    }
  }
}, [1, 1]);

// Sambaran di langit: garis patah dengan cabang, bentuknya ditentukan nomor kilat
export const Sambaran = ({ benih, terang }) => {
  const { geo, x, tengah } = useMemo(() => {
    const r = (i) => acak(benih * 3.7 + i), x0 = -13 + 26 * r(0), sudut = [];
    const pita = (dari, n, lebar, condong, k) => {
      let [a, b] = dari;
      const titik = [];
      for (let i = 0; i < n; i++) {
        const [c, d] = [a + (r(k + i) - 0.5) * 6.5 + condong, b - 3.4 - 2 * r(k + i + 50)], w = lebar * (1 - (0.75 * i) / n);
        sudut.push(a - w, b, 0, c - w * 0.9, d, 0, a + w, b, 0, a + w, b, 0, c - w * 0.9, d, 0, c + w * 0.9, d, 0);
        [a, b] = [c, d];
        titik.push([a, b]);
      }
      return titik;
    };
    const utama = pita([0, 76], 13, 0.34, 0, 1);
    pita(utama[3], 5, 0.18, 2.6, 120);
    pita(utama[6], 4, 0.15, -2.8, 160);
    return { geo: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sudut, 3)), x: x0, tengah: utama[4][0] };
  }, [benih]);
  return (
    <group position={[x, 0, -101]}>
      <mesh geometry={geo}><meshBasicMaterial color="#f4f7ff" transparent opacity={Math.min(1, terang * 1.3)} side={THREE.DoubleSide} depthWrite={false} fog={false} toneMapped={false} /></mesh>
      {/* bidang sejajar awan, bukan sprite: sprite menghadap kamera dan ujungnya menembus awan */}
      <mesh position={[tengah, 46, -0.1]} scale={[52, 74, 1]}><planeGeometry /><meshBasicMaterial map={teksturPendar()} color="#9db8ff" transparent opacity={0.5 * terang} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} toneMapped={false} /></mesh>
    </group>
  );
};

// Awan menutup langit latar yang lebih jauh dari z = -102, termasuk bulan dan bintangnya.
// Dalam kabut warnanya persis warna kabut di dekat cakrawala, supaya bukit jauh tenggelam dan tidak menyala di depan langit gelap.
const kabutLangit = () => gradasi('kabut langit', [[0, 'rgba(255,255,255,.8)'], [0.35, 'rgba(255,255,255,.8)'], [0.57, '#fff'], [1, '#fff']]);
export const Mendung = ({ warna, kabut, kilat, t }) => (
  <mesh position={[kabut ? 0 : t * 0.35, 42, -102]} renderOrder={-3}><planeGeometry args={[460, 190]} /><meshBasicMaterial map={kabut ? kabutLangit() : awan()} color={new THREE.Color(warna).multiplyScalar(kabut ? 1 : 1.5).lerp(new THREE.Color('#d5e0ff'), 0.55 * kilat)} transparent fog={false} toneMapped={false} /></mesh>
);

// ---------- butiran di kanvas ----------
const pudar = () => tekstur('tetes', 16, 64, (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.data.set([255, 255, 255, 255 * Math.sin((Math.PI * (x + 0.5)) / w) * Math.sin((Math.PI * (y + 0.5)) / h) ** 0.8], (y * w + x) * 4);
  g.putImageData(d, 0, 0);
});
const cipratan = () => tekstur('cipratan', 128, 64, (g) => {
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 3;
  g.globalAlpha = 0.75;
  g.beginPath(); g.ellipse(64, 50, 44, 8, 0, 0, 7); g.stroke();
  g.lineCap = 'round';
  [[-26, 22], [-9, 12], [11, 14], [27, 24]].forEach(([x, y]) => { g.beginPath(); g.moveTo(64 + x * 0.7, 46); g.quadraticCurveTo(64 + x * 0.95, y + 8, 64 + x * 1.25, y); g.stroke(); });
});
const BENDA = new THREE.Object3D(), WARNA = new THREE.Color();
// letak(i) mengisi BENDA dan mengembalikan terang 0..1. Penjumlahan cahaya, jadi terang 0 berarti tidak terlihat.
const Butiran = ({ jumlah, peta, letak: susun, warna, opacity = 1, geometry, tambah = true }) => {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = ref.current;
    for (let i = 0; i < jumlah; i++) {
      m.setColorAt(i, WARNA.setScalar(susun(i)));
      BENDA.updateMatrix();
      m.setMatrixAt(i, BENDA.matrix);
    }
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry ?? sekali('petak', () => new THREE.PlaneGeometry(1, 1)), undefined, jumlah]} frustumCulled={false}>
      <meshBasicMaterial map={peta} color={warna} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} blending={tambah ? THREE.AdditiveBlending : THREE.NormalBlending} />
    </instancedMesh>
  );
};

const putar = (v, pusat, luas) => pusat + ((((v * luas - pusat) % luas) + luas) % luas) - luas / 2;
// Titik di sekitar kamera yang tetap diam terhadap dunia saat kamera bergeser
const pusatX = (cam) => letak(cam).fokus[0];

// Tirai hujan dan percikan di belakang tokoh. z = [jauh, dekat]
export const Hujan = ({ cam, t, cuaca, atap, z: [jauh, dekat], warna }) => {
  const { posisi } = letak(cam), x = pusatX(cam), LUAS = 44;
  const tirai = (i) => {
    // lebih banyak tetes di dekat tokoh daripada di ujung gang
    const b = tetes(i, t, cuaca), z = dekat - (dekat - jauh) * b.w ** 1.7, d = Math.max(1, posisi[2] - z);
    BENDA.position.set(putar(b.u, x, LUAS) - b.geser + 2, b.y, z);
    BENDA.rotation.set(0, 0, -Math.atan(b.miring));
    BENDA.scale.set(Math.max(0.035, (2.6 * d) / (LAYAR * 100)), b.panjang * (0.8 + 0.5 * b.k), 1);
    if (teduh(atap, BENDA.position.x, z, b.y)) return 0;
    return 0.55 + 0.45 * b.k;
  };
  const pecah = (i) => {
    const p = percikan(i, t), z = dekat - Math.min(16, dekat - jauh) * p.w, s = (0.22 + 0.2 * p.k) * (0.4 + 0.6 * p.umur);
    BENDA.position.set(putar(p.u, x, 24), 0.05 + s * 0.35, z);
    BENDA.rotation.set(0, 0, 0);
    BENDA.scale.set(s * 1.5, s * (1.1 - 0.5 * p.umur), 1);
    if (teduh(atap, BENDA.position.x, z)) return 0;
    return (1 - p.umur) ** 1.3;
  };
  return (
    <group>
      <Butiran key={`tirai ${cuaca.hujan}`} jumlah={Math.round(950 * cuaca.hujan)} peta={pudar()} letak={tirai} warna={warna} opacity={0.34} />
      <Butiran key={`pecah ${cuaca.hujan}`} jumlah={Math.round(230 * cuaca.hujan)} peta={cipratan()} letak={pecah} warna={warna} opacity={0.5} />
    </group>
  );
};

export const TetesAtap = ({ atap = [], t, cuaca, warna }) => {
  const titik = useMemo(() => atap.flatMap(({ x1, x2, y, z }) => { const n = Math.max(1, Math.round((x2 - x1) / 0.7)); return Array.from({ length: n }, (_, i) => [x1 + ((x2 - x1) * (i + 0.5)) / n, y, z]); }), [atap]);
  if (!titik.length) return null;
  return (
    <Butiran jumlah={titik.length} peta={pudar()} warna={warna} opacity={0.8} letak={(i) => {
      const d = tetesAtap(i, t, cuaca.basah), [x, y, z] = titik[i], l = 0.22 + 1.1 * d.laju;
      BENDA.position.set(x + 0.4 * (d.geser - 0.5), y * d.y + l / 2, z + 0.4 * d.geser);
      BENDA.rotation.set(0, 0, 0);
      BENDA.scale.set(0.09, l, 1);
      return 1;
    }} />
  );
};

// Hujan di luar rumah: berada di balik dinding, jadi hanya terlihat lewat lubang jendela.
export const HujanJendela = ({ jendela: { x, y, z, lebar, tinggi }, cuaca, t, kilat, warna, terang }) => (
  <group>
    <mesh position={[x, y, z - 0.5]} renderOrder={1}><planeGeometry args={[lebar + 1.4, tinggi + 1.4]} /><meshBasicMaterial color={new THREE.Color(warna).multiplyScalar(0.8 + 2.8 * kilat)} transparent opacity={Math.min(0.95, 0.85 * cuaca.mendung + 0.6 * kilat)} depthWrite={false} fog={false} toneMapped={false} /></mesh>
    {cuaca.hujan > 0 && <Butiran key={cuaca.hujan} jumlah={Math.round(150 * cuaca.hujan)} peta={pudar()} warna={terang} opacity={0.7} letak={(i) => {
      const b = tetes(i, t, cuaca), h = tinggi + 3;
      BENDA.position.set(x + (b.u - 0.5) * (lebar + 3) - (b.geser % 1), y - h / 2 + ((b.y * 1.7) % h), z - 0.35 - 2.4 * b.w);
      BENDA.rotation.set(0, 0, -Math.atan(b.miring));
      BENDA.scale.set(0.045, b.panjang, 1);
      return 0.5 + 0.5 * b.k;
    }} />}
  </group>
);

// Daun yang terbawa angin
export const DaunTerbang = ({ cam, t }) => (
  <Butiran jumlah={16} tambah={false} warna="#a3b545" geometry={sekali('daun', () => new THREE.CircleGeometry(0.5, 10).scale(1, 0.45, 1))} letak={(i) => {
    const s = t / (3.4 + 2.2 * acak(i)) + acak(i + 0.3), n = Math.floor(s), u = s - n, r = (k) => acak(i * 7.3 + n + k);
    BENDA.position.set(pusatX(cam) + 12 - 24 * u, 1 + 8 * r(0.1) + 1.3 * Math.sin(u * 9 + i) + hembus(t + i), -1.2 - 9 * r(0.2));
    BENDA.rotation.set(t * (2 + 2 * r(0.3)), t * 1.7 + i, t * (1.5 + r(0.4)));
    BENDA.scale.setScalar(0.42 + 0.3 * r(0.5));
    return 0.55 + 0.45 * r(0.6);
  }} />
);

// ---------- butiran di depan dan di antara tokoh ----------
// SVG, bukan kanvas lagi, karena letaknya harus terselip di antara tokoh SVG. Tetes meruncing supaya tidak tampak seperti goresan.
export const HujanDepan = ({ cam, t, cuaca, atap, z: [jauh, dekat], warna, jumlah, benih = 0, tanah = false }) => {
  const x = pusatX(cam), LUAS = 15, garis = [], pecah = [];
  for (let i = 0; i < Math.round(jumlah * cuaca.hujan); i++) {
    const b = tetes(benih + i, t, cuaca), z = jauh + (dekat - jauh) * b.w, wx = putar(b.u, x, LUAS) - b.geser + 2;
    if (teduh(atap, wx, z, b.y)) continue;
    const p = project(cam, wx, z, b.y), q = project(cam, wx + b.panjang * b.miring, z, b.y + b.panjang), w = Math.min(2.6, 0.9 * p.s * 1.5);
    if (Math.max(p.y, q.y) < 0 || Math.min(p.y, q.y) > 1920 || p.x < -40 || p.x > 1120) continue;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    garis.push(`M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${(mx - w).toFixed(1)} ${my.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}L${(mx + w).toFixed(1)} ${my.toFixed(1)}Z`);
  }
  if (tanah) {
    for (let i = 0; i < Math.round(26 * cuaca.hujan); i++) {
      const c = percikan(benih + i, t), z = jauh + (dekat - jauh) * c.w, wx = putar(c.u, x, LUAS), p = project(cam, wx, z), r = (9 + 20 * c.umur) * p.s * (0.7 + 0.6 * c.k);
      if (teduh(atap, wx, z)) continue;
      const pipih = Math.max(0.16, Math.abs(Math.sin(cam.pitch ?? 0)) + 0.1), h = 24 * p.s * Math.sin(Math.PI * Math.min(1, c.umur * 1.25));
      pecah.push(
        <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} opacity={(1 - c.umur) ** 1.2}>
          <ellipse rx={r} ry={r * pipih} />
          <path d={`M${-r * 0.5} ${-h * 0.4}L${-r * 0.75} ${-h}M${r * 0.45} ${-h * 0.4}L${r * 0.8} ${-h * 0.85}M${r * 0.05} ${-h * 0.6}L${r * 0.1} ${-h * 1.25}`} />
        </g>,
      );
    }
  }
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <path d={garis.join('')} fill={warna} opacity=".42" />
      <g fill="none" stroke={warna} strokeWidth="2.4" strokeLinecap="round" opacity=".6">{pecah}</g>
    </svg>
  );
};

// Percikan di kepala dan bahu, serta tetes dari ujung rambut. Digambar dalam koordinat rangka; wajah tidak disentuh.
export const TokohBasah = ({ kepala: [kx, ky], lebar, t, benih, hujan, warna }) => (
  <g transform={`translate(${kx} ${ky})`} stroke={warna} fill="none" strokeLinecap="round" strokeWidth="3.5">
    {Array.from({ length: Math.round(6 * hujan) }, (_, i) => {
      const c = percikan(benih + i, t), a = Math.PI * (0.12 + 0.76 * c.u), x = -Math.cos(a) * lebar * 1.04, y = -Math.sin(a) * lebar * 1.08, r = 5 + 15 * c.umur;
      return <path key={i} opacity={0.6 * (1 - c.umur)} d={`M${x + (x / lebar) * 8} ${y - 8}l${(x / lebar) * r - 7} ${-r}M${x} ${y - 10}l4 ${-r * 1.15}M${x + 9} ${y - 6}l${(x / lebar) * r + 9} ${-r * 0.75}`} />;
    })}
    {[-1, 1].flatMap((s) => [0, 1].map((k) => {
      const d = tetesAtap(benih + 40 + k * 2 + s, t * 1.3, hujan), y = 40 + k * 26 + 330 * (1 - d.y);
      return <path key={`${s} ${k}`} opacity={0.8 * d.y} d={`M${s * (lebar * 1.04 - k * 16)} ${y}v${8 + 22 * d.laju}`} />;
    }))}
  </g>
);
export const basahkan = (look, basah) => (basah ? { ...look, warna: Object.fromEntries(Object.entries(look.warna).map(([k, v]) => [k, campurWarna(v, '#141a33', (k.startsWith('kulit') ? 0.05 : 0.3) * basah)])) } : look);
