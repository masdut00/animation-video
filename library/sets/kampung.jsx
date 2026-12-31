import React, { memo, useMemo } from 'react';
import * as THREE from 'three';
import {
  Atap, Banyak, Batang, Bola, Cincin, Kabel, Kotak, LampuTudung, Rumah, Tabung, TiangListrik, acak, bahan, sekali, tekstur,
} from '../../engines/animation/src/stage/parts.jsx';
import { SUASANA } from './gang.jsx';
import RUMAH from './rumah.json';

// Bangunan dan benda jalan kampung yang dipakai beberapa latar luar, jadi rupanya sama dari mana pun dilihat.
export { Langit, SUASANA } from './gang.jsx';
const KAYU = '#8a5a3a', rebah = [Math.PI / 2, 0, 0];

const kedipan = (t) => (Math.sin(t * 13) * Math.sin(t * 7.3 + 1) > 0.62 ? 0.2 : 1);
export const kuatLampu = (suasana, t) => { const { lampu, kedip } = SUASANA[suasana]; return lampu * (kedip ? kedipan(t) : 1); };

// lampu = tempat lampu sorot, arah = titik yang disorot, teras = lampu kecil di sekitar rumah, teduh = tempat pantulan siang di bawah atap
export const CahayaLuar = ({ t, suasana, lampu, arah = [0, 0, -0.6], teras = [], teduh }) => {
  const s = SUASANA[suasana], [posisi, warna, kuat] = s.matahari;
  const sasaran = useMemo(() => { const o = new THREE.Object3D(); o.position.set(...arah); return o; }, []);
  return (
    <>
      <hemisphereLight args={s.udara} />
      <directionalLight position={posisi} intensity={kuat} color={warna} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20}
        shadow-camera-top={24} shadow-camera-bottom={-24} shadow-camera-far={80} shadow-bias={-0.0005} shadow-normalBias={0.05} />
      <primitive object={sasaran} />
      {s.sorot > 0 && (
        <spotLight position={lampu} target={sasaran} angle={0.85} penumbra={0.75} decay={0} intensity={s.sorot * (s.kedip ? kedipan(t) : 1)} color="#ffc47a"
          castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.04} />
      )}
      {teduh && !s.sorot && <pointLight position={teduh} color="#fff0d8" intensity={1.1} distance={16} decay={0.2} />}
      {s.teras > 0 && teras.map((p) => <pointLight key={p.join()} position={p} color="#ffab56" intensity={s.teras} distance={14} decay={0} />)}
    </>
  );
};

export const RumahNek = (p) => <Rumah w={17} h={11} ha={4.6} pintu={0} jendela={[-5.2, 5.2]} {...RUMAH['nek-ipah'].luar} {...p} />;
export const RumahKeluarga = (p) => <Rumah w={11} pintu={-2.2} jendela={[2.8]} {...RUMAH.keluarga.luar} {...p} />;

const bintik = (kunci, dasar, titik, jumlah, ulang) => tekstur(kunci, 512, 512, (g) => {
  g.fillStyle = dasar; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < jumlah; i++) { g.fillStyle = titik[i % titik.length]; g.beginPath(); g.ellipse(acak(i) * 512, acak(i + 900) * 512, 2 + acak(i + 50) * 9, 1.5 + acak(i + 70) * 4, 0, 0, 7); g.fill(); }
}, ulang);
export const teksturTanah = () => bintik('tanah kampung', '#b08a66', ['#a37c59', '#bd9873', '#977250', '#c4a37e'], 260, [12, 26]);
export const teksturAspal = () => bintik('aspal kampung', '#7d7a88', ['#75727f', '#878492', '#6d6a78', '#8f8c99'], 420, [12, 26]);
const kerikil = Array.from({ length: 90 }, (_, i) => { const s = 0.05 + acak(i + 20) * 0.12; return { p: [(acak(i) - 0.5) * 26, s * 0.3, 11 - acak(i + 400) * 20], r: [0, i, 0], s: [s * 1.4, s * 0.7, s] }; });
// Kerikil hanya di depan z = dari
export const Tanah = ({ peta, dari = -9 }) => (
  <group>
    <mesh name="lantai" rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -20]} receiveShadow><planeGeometry args={[110, 166]} /><meshStandardMaterial map={peta} roughness={0.9} /></mesh>
    <Banyak daftar={kerikil.filter(({ p }) => p[2] > dari)} geo={sekali('kerikil', () => new THREE.IcosahedronGeometry(1, 1))} c="#a39a98" />
  </group>
);

// Rumpun rumput; daftar = [[x, z], ...]
export const Rumput = ({ daftar, y = 0 }) => {
  const helai = useMemo(() => daftar.flatMap(([x, z], i) => Array.from({ length: 5 }, (_, k) => ({ p: [x + (acak(i * 5 + k) - 0.5) * 0.7, y + 0.3, z + (acak(i * 7 + k) - 0.5) * 0.5], r: [(acak(i + k * 3) - 0.5) * 0.5, 0, (k - 2) * 0.22], s: [1, 0.7 + acak(i * 3 + k) * 0.8, 1] }))), []);
  return <Banyak daftar={helai} geo={sekali('helai rumput', () => new THREE.ConeGeometry(0.09, 0.8, 5))} c="#5aa04f" />;
};
export const Semak = ({ s = 1, ...p }) => (
  <group scale={s} {...p}>
    {[[0, 0.9, 0, 1.25], [-1.2, 0.7, 0.15, 0.95], [1.25, 0.75, 0.1, 1], [0.5, 1.45, -0.3, 0.9], [-0.6, 1.4, -0.2, 0.8]].map(([x, y, z, r], i) => <Bola key={i} r={r} halus={16} c={['#3f9a55', '#348648', '#4aa75f', '#57b46b', '#3f9a55'][i]} position={[x, y, z]} />)}
    {[[-0.9, 1.35, 0.85], [0.3, 1.2, 1.15], [1.3, 1.2, 0.95], [0.2, 2.05, 0.5]].map(([x, y, z], i) => <Bola key={i} r={0.17} halus={10} c={i % 2 ? '#ffcf5a' : '#ff7f8a'} position={[x, y, z]} />)}
  </group>
);
export const PohonPisang = memo(({ s = 1, ...p }) => (
  <group scale={s} {...p}>
    <Tabung ra={0.26} rb={0.42} h={4.6} sisi={12} c="#9bb05e" position={[0, 2.3, 0]} />
    {Array.from({ length: 8 }, (_, i) => <group key={i} position={[0, 4.5, 0]} rotation={[0, i * 0.82, 0]}><group rotation={[0.75 + (i % 3) * 0.32, 0, 0]}><Bola halus={14} c={i % 2 ? '#5fb35a' : '#4a9d4e'} position={[0, 1.7, 0]} scale={[0.55, 1.85, 0.07]} /></group></group>)}
    <Bola r={0.3} c="#8e3f5c" position={[0.55, 3.5, 0.5]} scale={[0.8, 1.4, 0.8]} />
    {[0, 1, 2].map((i) => <Bola key={i} r={0.24} halus={12} c="#e9c84a" position={[0.38 + 0.12 * i, 4.15 - i * 0.12, 0.45]} scale={[0.55, 1.3, 0.55]} />)}
  </group>
));

// Pagar bilah kayu sepanjang w, berpusat di x = 0
export const Pagar = ({ w, h = 2.2, c = '#f3e2c4', ...p }) => {
  const bilah = useMemo(() => Array.from({ length: Math.floor(w / 0.62) + 1 }, (_, i) => ({ p: [-w / 2 + i * 0.62, h / 2, 0], s: [1, h * (0.94 + 0.08 * (i % 2)), 1] })), []);
  return (
    <group {...p}>
      <Banyak daftar={bilah} geo={sekali('bilah pagar', () => new THREE.BoxGeometry(0.36, 1, 0.12))} c={c} />
      {[0.3, 0.75].map((k) => <Kotak key={k} s={[w + 0.4, 0.2, 0.12]} c={KAYU} r={0.03} position={[0, h * k, -0.12]} />)}
    </group>
  );
};

const BAJU = [['#d8574a', 1.5, 1.7], ['#fff1dc', 1.1, 1.2], ['#4f8fc0', 1.7, 2.1], ['#f0b545', 1.2, 1.4], ['#6fae7a', 1.5, 1.8]];
export const Jemuran = ({ t, w = 9, h = 5.4, ...p }) => (
  <group {...p}>
    {[-1, 1].map((k) => <Batang key={k} a={[(k * w) / 2, 0, 0]} b={[(k * w) / 2, h + 0.4, 0]} r={0.11} c="#a9824f" />)}
    <Kabel a={[-w / 2, h, 0]} b={[w / 2, h, 0]} kendur={0.35} r={0.035} />
    {BAJU.map(([c, l, d], i) => {
      const u = (i + 0.5) / BAJU.length, y = h - 0.35 * 4 * u * (1 - u);
      return <group key={c} position={[(u - 0.5) * w, y, 0]} rotation={[0.1 * Math.sin(t * 1.5 + i * 0.9) + 0.05 * Math.sin(t * 2.7 + i), 0, 0]}><Kotak s={[l, d, 0.07]} c={c} r={0.03} position={[0, -d / 2, 0]} />{i % 2 === 0 && <Kotak s={[l + 0.9, 0.6, 0.07]} c={c} r={0.03} position={[0, -0.32, 0]} />}{[-0.4, 0.4].map((x) => <Kotak key={x} s={[0.09, 0.26, 0.14]} c="#ffcf5a" r={0.02} position={[x * l, 0.02, 0]} />)}</group>;
    })}
  </group>
);

export const papanTulis = (kunci, [w, h], latar, baris) => tekstur(`papan ${kunci}`, w, h, (g) => {
  g.fillStyle = latar; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  baris.forEach(([teks, y, ukuran, c]) => { g.fillStyle = c; g.font = `800 ${ukuran}px sans-serif`; g.fillText(teks, w / 2, y); });
});
export const Papan = ({ s: [w, h], peta, c = KAYU, ...p }) => (
  <group {...p}><Kotak s={[w + 0.3, h + 0.3, 0.16]} c={c} r={0.06} /><mesh position={[0, 0, 0.09]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={peta} roughness={0.7} /></mesh></group>
);

// Satu lereng genteng dari (y0, z0) naik ke belakang (y1, z1)
export const Lereng = ({ w, y0, z0, y1, z1, c, c2 }) => {
  const L = Math.hypot(y1 - y0, z1 - z0), a = Math.atan2(y1 - y0, z0 - z1);
  const g = useMemo(() => ({
    genteng: new THREE.CylinderGeometry(0.19, 0.19, L, 8).rotateX(Math.PI / 2), lis: new THREE.BoxGeometry(w, 0.12, 0.16),
    daftar: Array.from({ length: Math.floor(w / 0.58) + 1 }, (_, i) => ({ p: [-w / 2 + 0.1 + i * 0.58, 0.14, 0] })), daftarLis: [-0.36, -0.12, 0.12, 0.36].map((k) => ({ p: [0, 0.27, k * L] })),
  }), []);
  return (
    <group position={[0, (y0 + y1) / 2, (z0 + z1) / 2]} rotation={[a, 0, 0]}>
      <Kotak s={[w, 0.24, L]} c={c2} r={0.06} /><Banyak daftar={g.daftar} geo={g.genteng} c={c} kasar={0.6} /><Banyak daftar={g.daftarLis} geo={g.lis} c={c2} />
    </group>
  );
};

// ---------- warung: meja jualan menghadap +z, dapat dilihat dekat dan jauh ----------
const WARNA_JAJAN = ['#d8433a', '#ffcf5a', '#4f9a7a', '#4f8fc0', '#ff8a3c'];
const BENTUK = [
  ['kardus', () => new THREE.BoxGeometry(1, 1, 1)], ['kaleng', () => new THREE.CylinderGeometry(0.5, 0.5, 1, 16)],
  ['bungkus', () => new THREE.SphereGeometry(0.5, 14, 10).scale(1.15, 1.2, 0.8)], ['botol kecap', () => new THREE.LatheGeometry([[0, -0.5], [0.42, -0.5], [0.42, 0.1], [0.16, 0.26], [0.14, 0.44], [0.2, 0.44], [0.2, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 14)],
];
// tiap petak rak berisi beberapa barang yang sama, seperti ditata penjualnya
const RAK = [3.38, 5.48].flatMap((y, r) => Array.from({ length: 9 }, (_, i) => {
  const b = (i * 3 + r) % 4, c = (i * 2 + r * 3) % 5, h = [0.95, 0.62, 1, 1.3][b], w = [0.5, 0.46, 0.5, 0.42][b];
  return Array.from({ length: b === 1 ? 4 : 2 }, (_, k) => ({ b, c, p: [-4.95 + i * 1.18 + (k % 2) * 0.52, y + h / 2 + Math.floor(k / 2) * h, -5 + 0.06 * (k % 2)], s: [w, h, w] }));
}).flat());
const RENCENG = [-4.6, -3.8, -3, 2.9, 3.7, 4.5].flatMap((x, c) => Array.from({ length: 5 }, (_, k) => ({ b: 0, c: c % 5, p: [x, 7.9 - k * 0.42, -0.55], s: [0.5, 0.38, 0.06] })));
const JAJAN = BENTUK.flatMap(([nama, buat], b) => WARNA_JAJAN.map((warna, c) => ({ nama, buat, warna, daftar: [...RAK, ...RENCENG].filter((x) => x.b === b && x.c === c) }))).filter((x) => x.daftar.length);
const TOPLES = [[-4.3, '#f0c878'], [-3.35, '#e9a04a'], [-2.4, '#f4e2b8']];
const kerupuk = TOPLES.flatMap(([x], j) => Array.from({ length: 12 }, (_, i) => ({ p: [x + 0.2 * Math.cos(i * 2.4), 3.3 + i * 0.062, -1.75 + 0.2 * Math.sin(i * 2.4)], r: [i * 1.1, i + j, 0] })));
// Meja jualan dan isinya berada di depan penjual
export const MejaWarung = memo(() => (
  <group>
    <group position={[-1.2, 0, -1.7]}>
      <Kotak s={[7.6, 2.9, 1.3]} c="#f3e2c4" r={0.06} position={[0, 1.5, 0]} />{Array.from({ length: 6 }, (_, i) => <Kotak key={i} s={[0.62, 2.3, 0.06]} c="#e2705a" r={0.02} position={[-3.15 + i * 1.26, 1.5, 0.66]} />)}
      <Kotak s={[7.9, 0.2, 1.6]} c="#b9764a" kasar={0.5} r={0.08} position={[0, 3.02, 0]} />
    </group>
    {TOPLES.map(([x, c]) => (
      <group key={x} position={[x, 3.12, -1.75]}>
        <Tabung ra={0.42} h={1} c="#e6f2f5" kasar={0.1} mat={{ transparent: true, opacity: 0.35, depthWrite: false }} position={[0, 0.5, 0]} castShadow={false} /><Tabung ra={0.4} h={0.05} c={c} position={[0, 0.04, 0]} /><Tabung ra={0.45} h={0.2} c="#d8433a" kasar={0.4} position={[0, 1.08, 0]} />
      </group>
    ))}
    <Banyak daftar={kerupuk} geo={sekali('kerupuk', () => new THREE.TorusGeometry(0.13, 0.055, 6, 12))} c="#f7d58c" />
    {/* gorengan di nampan */}
    <Kotak s={[1.5, 0.08, 0.95]} c="#c3c8d2" kasar={0.35} r={0.03} position={[1.75, 3.16, -1.9]} />{Array.from({ length: 7 }, (_, i) => <Bola key={i} r={0.2} halus={10} c={i % 2 ? '#d98a3a' : '#c97a2c'} position={[1.3 + (i % 4) * 0.3, 3.32, -2.1 + Math.floor(i / 4) * 0.34]} scale={[1.1, 0.7, 0.8]} />)}
  </group>
));
export const Warung = memo(({ nyala, ...p }) => (
  <group {...p}>
    <Kotak s={[12, 0.16, 7]} c="#b7a99c" r={0.04} position={[0, 0.04, -3]} />
    <Kotak s={[11.6, 10, 0.3]} c="#6fae9a" position={[0, 5, -5.8]} />{[-5.7, 5.7].map((x) => <Kotak key={x} s={[0.3, 9.6, 3.6]} c="#7dbba7" position={[x, 4.8, -4.1]} />)}
    {[-5.7, 5.7].map((x) => <Kotak key={x} s={[0.36, 9, 0.36]} c={KAYU} r={0.06} position={[x, 4.5, -0.1]} />)}
    <Kotak s={[11.8, 0.4, 0.36]} c={KAYU} r={0.06} position={[0, 8.7, -0.1]} />
    <Lereng w={12.8} y0={8.8} z0={0.7} y1={11.4} z1={-6.4} c="#c9674a" c2="#8f4231" />
    {/* rak belakang */}
    {[3.3, 5.4].map((y) => <Kotak key={y} s={[10.6, 0.16, 1]} c={KAYU} r={0.04} position={[0, y, -5.1]} />)}
    {JAJAN.map(({ nama, buat, warna, daftar }) => <Banyak key={nama + warna} daftar={daftar} geo={sekali(nama, buat)} c={warna} kasar={0.5} />)}
    <MejaWarung />
    <Papan s={[7.6, 1.5]} peta={papanTulis('warung', [1024, 200], '#2f7a6a', [['WARUNG', 74, 96, '#fff1dc'], ['kopi  -  kerupuk  -  gorengan', 156, 44, '#ffcf5a']])} position={[0, 10.15, 0.62]} rotation={[-0.12, 0, 0]} />
    <Kotak s={[0.4, 0.5, 0.3]} c="#fff3d0" mat={nyala ? { emissive: '#ffd890', emissiveIntensity: 1.5 } : {}} r={0.1} position={[-3, 8.35, -2.2]} />
  </group>
));

// ---------- pos ronda: bale setinggi 1.4, tepi depannya di z = -0.9 ----------
const bambuBale = Array.from({ length: 29 }, (_, i) => ({ p: [-4.2 + i * 0.3, 1.3, -3], r: rebah }));
const gedek = () => tekstur('anyaman bambu', 256, 256, (g) => {
  g.fillStyle = '#8f6a3c'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = (r + c) % 2 ? '#d9b36c' : '#c49a55'; if ((r + c) % 2) g.fillRect(c * 32 + 1, r * 32 + 4, 30, 24); else g.fillRect(c * 32 + 4, r * 32 + 1, 24, 30); }
}, [6, 2.6]);
export const PosRonda = memo(({ nyala, ...p }) => (
  <group {...p}>
    <Kotak s={[8.7, 0.2, 4.2]} c="#a9824f" r={0.05} position={[0, 1.12, -3]} /><Banyak daftar={bambuBale} geo={sekali('bambu bale', () => new THREE.CylinderGeometry(0.14, 0.14, 4.25, 8))} c="#d9b36c" kasar={0.6} />
    <Kotak s={[8.8, 0.3, 0.14]} c={KAYU} r={0.05} position={[0, 1.08, -0.92]} />
    {[-4.2, 4.2].flatMap((x) => [-1.05, -5].map((z) => <Tabung key={`${x}${z}`} ra={0.2} rb={0.23} h={8.8} sisi={12} c={KAYU} position={[x, 4.4, z]} />))}<Tabung ra={0.2} h={1} sisi={12} c={KAYU} position={[0, 0.6, -1.05]} />{[-4.2, 0, 4.2].map((x) => <Kotak key={x} s={[0.6, 0.5, 0.6]} c="#9a929c" position={[x, 0.2, -1.05]} />)}
    <mesh position={[0, 3.6, -5]} material={sekali('bahan gedek', () => new THREE.MeshStandardMaterial({ map: gedek(), roughness: 0.85 }))} castShadow receiveShadow><boxGeometry args={[8.4, 4.4, 0.16]} /></mesh>
    {[1.5, 5.8].map((y) => <Kotak key={y} s={[8.6, 0.22, 0.26]} c={KAYU} r={0.05} position={[0, y, -4.96]} />)}{[-1.05, -5].map((z) => <Kotak key={z} s={[9, 0.32, 0.3]} c={KAYU} r={0.06} position={[0, 8.6, z]} />)}
    <group position={[0, 8.7, -3]}><Atap w={9} d={5} h={3} c="#d0733f" c2="#96472c" dinding="#d9b36c" /></group>
    <Papan s={[4.6, 1.05]} peta={papanTulis('pos', [820, 190], '#f3e2c4', [['POS RONDA', 98, 120, '#a3432f']])} position={[0, 8.05, -0.82]} />
    <Papan s={[2.5, 1.9]} peta={papanTulis('jadwal', [420, 320], '#fff8ea', [['JADWAL RONDA', 40, 40, '#a3432f'], ...['Senin', 'Rabu', 'Jumat', 'Sabtu'].map((h, i) => [`${h}  - - - - - -`, 104 + i * 56, 34, '#3b3a5c'])])} position={[0, 4.5, -4.86]} />
    {/* kentongan */}
    <group position={[4.2, 5.9, -0.62]} rotation={[0, 0, 0.04]}>
      <Batang a={[0, 1.1, 0]} b={[0, 2.5, -0.2]} r={0.035} c="#3a2c28" /><Tabung ra={0.36} rb={0.4} h={2.2} sisi={18} c="#c9964e" kasar={0.5} position={[0, 0, 0]} /><Kotak s={[0.14, 1.5, 0.2]} c="#3a2418" r={0.05} position={[0, 0, 0.32]} />{[-0.95, 0.95].map((y) => <Cincin key={y} r={0.38} tebal={0.05} c="#8a5a3a" position={[0, y, 0]} rotation={rebah} />)}
      <Batang a={[0.55, 0.7, 0.05]} b={[0.62, -0.9, 0.05]} r={0.07} c="#8a5a3a" />
    </group>
    <Kabel a={[0, 8.9, -2.6]} b={[0, 7.6, -2.6]} kendur={0} /><Bola r={0.26} c="#fff3d0" mat={nyala ? { emissive: '#ffd890', emissiveIntensity: 2 } : {}} position={[0, 7.4, -2.6]} />
  </group>
));

// Tiang listrik dengan lampu jalan; `ke` = arah lampu (1 kanan, -1 kiri)
export const TiangLampu = ({ t, suasana, ke = 1, kerucut = 9.2, ...p }) => (
  <group {...p}>
    <TiangListrik /><Tabung ra={0.08} h={2} sisi={10} c="#4a4f63" position={[ke * 0.95, 10.35, 0.1]} rotation={[0, 0, ke * (Math.PI / 2 - 0.12)]} />
    <LampuTudung position={[ke * 1.95, 10.3, 0.1]} kuat={kuatLampu(suasana, t)} kerucut={kerucut} />
  </group>
);
export const KabelTiang = ({ a, b }) => [-0.9, 0, 0.9].map((k) => <Kabel key={k} a={[a[0] + k, 11.45, a[1]]} b={[b[0] + k, 11.45, b[1]]} kendur={0.9} />);
