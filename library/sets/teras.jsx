import React, { memo } from 'react';
import * as THREE from 'three';
import { Banyak, Batang, Bola, Cincin, Jendela, Kotak, LampuTudung, Pohon, PotTanaman, Tabung, bahan, sekali, tekstur } from '../../engines/animation/src/stage/parts.jsx';
import RUMAH from './rumah.json';
import { CahayaLuar, Jemuran, Langit, Lereng, Pagar, PohonPisang, RumahKeluarga, RumahNek, Rumput, SUASANA, Semak, Tanah, kuatLampu, teksturTanah } from './kampung.jsx';
import { Bidang, dindingBerlubang } from './rumah.jsx';

// Muka rumah dari dekat. Pintu 4 x 8.8 dan jendela 5.2 di sampingnya sama dengan Rumah yang terlihat dari gang.
// Terasnya dalam, supaya kendaraan pemilik rumah muat di antara kursi dan pintu tanpa menghalangi jalan.
const D = -6.9, PINTU = { x: 4.7, w: 4, h: 8.8 }, TENGAH = PINTU.x + 2, LIS = '#f3e2c4';
const GAYA = {
  'nek-ipah': { tegel: ['#c9674a', '#e8cfa0', '#8f4231'], kursi: '#a9683f', bantal: '#e0574f', taplak: '#fff1dc' },
  keluarga: { tegel: ['#e8dcc6', '#6a9aa0', '#3f6f7a'], kursi: '#4f7f9a', bantal: '#f0b545', taplak: '#d9604a' },
};

const tegel = (kunci, [a, b, c]) => tekstur(`tegel ${kunci}`, 256, 256, (g) => {
  for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) {
    g.save(); g.translate(k * 128 + 64, r * 128 + 64); g.fillStyle = a; g.fillRect(-64, -64, 128, 128);
    g.fillStyle = b; g.beginPath(); g.moveTo(0, -46); g.quadraticCurveTo(12, -12, 46, 0); g.quadraticCurveTo(12, 12, 0, 46); g.quadraticCurveTo(-12, 12, -46, 0); g.quadraticCurveTo(-12, -12, 0, -46); g.fill();
    g.fillStyle = c; for (const [x, y] of [[-64, -64], [64, -64], [-64, 64], [64, 64]]) { g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,40,30,.45)'; g.lineWidth = 3; g.strokeRect(-64, -64, 128, 128); g.restore();
  }
}, [7, 3.65]);

const roster = [0, 1, 2, 3, 4].map((i) => ({ p: [-1.1 + i * 0.55, 0, 0] }));
const Muka = memo(({ rumah, nyala }) => {
  const { luar } = RUMAH[rumah], g = GAYA[rumah];
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.9, 0.035, -1.9]} receiveShadow><planeGeometry args={[19.8, 10.4]} /><meshStandardMaterial map={tegel(rumah, g.tegel)} roughness={0.55} /></mesh>
      <Kotak s={[19.9, 0.1, 0.34]} c={LIS} r={0.03} position={[3.9, 0.01, 3.4]} /><Kotak s={[0.34, 0.1, 10.6]} c={LIS} r={0.03} position={[-6.05, 0.01, -1.9]} />
      <group position={[0, 0, D]}>
        <mesh geometry={dindingBerlubang(-5.7, 13.6, 14.6, PINTU)} material={bahan(luar.dinding)} castShadow receiveShadow />
        {[[-5.75, PINTU.x - 0.3], [PINTU.x + PINTU.w + 0.3, 13.65]].map(([a, b]) => <Kotak key={a} s={[b - a, 1.3, 0.2]} c="#7c6670" position={[(a + b) / 2, 0.65, 0]} />)}
        <Kotak s={[19.4, 0.32, 0.5]} c={LIS} position={[3.95, 10.3, 0]} />
        {[TENGAH - 5.2, TENGAH + 5.2].map((x) => <Jendela key={x} x={x} y={5.8} nyala={nyala} tirai={luar.tirai} />)}
        <group position={[TENGAH, 9.55, 0.05]}><Banyak daftar={roster} geo={sekali('roster', () => new THREE.BoxGeometry(0.34, 0.5, 0.2))} c="#7c6670" /></group>
        {/* ruang di balik pintu */}
        <Bidang s={[9, 11]} c={RUMAH[rumah].dalam.dinding} position={[TENGAH, 5.5, -5.5]} /><Bidang s={[5.2, 11]} c={RUMAH[rumah].dalam.samping} rotation={[0, Math.PI / 2, 0]} position={[TENGAH - 3, 5.5, -3]} /><Bidang s={[5.2, 11]} c={RUMAH[rumah].dalam.samping} rotation={[0, -Math.PI / 2, 0]} position={[TENGAH + 3, 5.5, -3]} />
        <Bidang s={[9, 5.4]} c="#a86a44" rotation={[-Math.PI / 2, 0, 0]} position={[TENGAH, 0.03, -2.9]} /><Kotak s={[1.5, 1.9, 0.14]} c="#7a4a35" r={0.05} position={[TENGAH - 1.5, 7.4, -5.4]} /><Kotak s={[1.2, 1.6, 0.06]} c="#a9cfe0" r={0.02} position={[TENGAH - 1.5, 7.4, -5.3]} />
      </group>
      {/* atap teras di atas dua tiang */}
      <group position={[3.9, 0, 0]}><Lereng w={20.6} y0={10} z0={1.1} y1={16.5} z1={-9.5} c={luar.atap} c2={luar.atap2} /></group>
      <Kotak s={[20, 0.36, 0.34]} c="#6b3f2f" r={0.06} position={[3.9, 11.05, -1.4]} />
      {[-5.6, 13].map((x) => <group key={x} position={[x, 0, -1.4]}><Kotak s={[0.62, 11, 0.62]} c={LIS} r={0.08} position={[0, 5.5, 0]} /><Kotak s={[0.95, 1.5, 0.95]} c="#7c6670" r={0.08} position={[0, 0.75, 0]} /></group>)}
      {/* kursi teras: dudukan 1.4 */}
      {[-3.75, 0.3].map((x) => (
        <group key={x} position={[x, 0, -2.3]}>
          <Kotak s={[2, 0.24, 1.7]} c={g.kursi} r={0.08} position={[0, 1.12, 0]} /><Kotak s={[1.8, 0.24, 1.6]} c={g.bantal} r={0.11} position={[0, 1.3, 0.05]} />
          {[-0.9, 0.9].flatMap((a) => [-0.72, 0.72].map((b) => <Batang key={`${a}${b}`} a={[a, 0, b]} b={[a, b < 0 ? 3.7 : 2.25, b < 0 ? b - 0.12 : b]} r={0.1} c={g.kursi} />))}
          {[-0.9, 0.9].map((a) => <Kotak key={a} s={[0.26, 0.14, 1.75]} c={g.kursi} r={0.06} position={[a, 2.28, 0]} />)}
          {[-0.55, -0.18, 0.18, 0.55].map((a) => <Batang key={a} a={[a, 1.3, -0.72]} b={[a, 3.6, -0.83]} r={0.06} c={g.kursi} />)}<Kotak s={[2, 0.32, 0.18]} c={g.kursi} r={0.07} position={[0, 3.65, -0.84]} />
        </group>
      ))}
      <Kotak s={[3.2, 0.08, 1.3]} c="#8f6a3c" r={0.03} position={[TENGAH, 0.06, D + 0.9]} />
      {[-1, 1].map((k) => <Kotak key={k} s={[0.4, 0.14, 0.95]} c={rumah === 'nek-ipah' ? '#4f9a7a' : '#3f6fb5'} r={0.07} position={[5.5 + k * 0.27, 0.09, D + 2.1]} rotation={[0, k * 0.14, 0]} />)}
    </group>
  );
});

// Sangkar burung perkutut yang berayun
const jeruji = Array.from({ length: 16 }, (_, i) => ({ p: [0.62 * Math.cos((i * Math.PI) / 8), 0, 0.62 * Math.sin((i * Math.PI) / 8)] }));
const Sangkar = ({ t, ...p }) => (
  <group {...p}><group rotation={[0, 0, 0.05 * Math.sin(t * 1.3)]}>
    <Batang a={[0, 0, 0]} b={[0, -0.9, 0]} r={0.03} c="#3a2c28" />
    <group position={[0, -1.95, 0]}>
      <Banyak daftar={jeruji} geo={sekali('jeruji sangkar', () => new THREE.CylinderGeometry(0.028, 0.028, 1.5, 5))} c="#c9964e" />{[-0.75, 0.75].map((y) => <Cincin key={y} r={0.64} tebal={0.06} c="#8a5a3a" position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />)}<Tabung ra={0.62} h={0.08} c="#8a5a3a" position={[0, -0.76, 0]} />
      <mesh geometry={sekali('kubah sangkar', () => new THREE.SphereGeometry(0.64, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1))} material={bahan('#a3432f')} position={[0, 0.75, 0]} castShadow />
      <Batang a={[-0.5, -0.25, 0]} b={[0.5, -0.25, 0]} r={0.03} c="#8a5a3a" /><Bola r={0.22} c="#b7a08e" position={[0, 0.02, 0]} scale={[1.25, 1, 0.9]} /><Bola r={0.14} c="#cdb9a8" position={[0.22, 0.2, 0]} /><Bola r={0.06} halus={8} c="#ff8a3c" position={[0.37, 0.19, 0]} />
    </group>
  </group></group>
);

const Radio = (p) => (
  <group {...p}>
    <Kotak s={[0.98, 0.56, 0.34]} c="#3f6fb5" r={0.1} position={[0, 0.29, 0]} /><Kotak s={[0.4, 0.13, 0.04]} c="#fff1dc" r={0.02} position={[0.2, 0.42, 0.17]} />
    <Tabung ra={0.17} h={0.05} c="#2a2836" position={[-0.24, 0.29, 0.17]} rotation={[Math.PI / 2, 0, 0]} />{[0.1, 0.32].map((x) => <Tabung key={x} ra={0.055} h={0.06} c="#ffcf5a" position={[x, 0.2, 0.18]} rotation={[Math.PI / 2, 0, 0]} />)}
    <Batang a={[0.38, 0.55, 0]} b={[0.74, 1.25, -0.05]} r={0.02} c="#c3c8d2" />
  </group>
);
// Pot gantung berjuntai, pasangan sangkar burung di teras Nek Ipah
const JUNTAI = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, l = 0.7 + 0.12 * ((i * 5) % 7); return { a: [0.42 * Math.cos(a), -1.42, 0.42 * Math.sin(a)], b: [0.72 * Math.cos(a), -1.42 - l, 0.72 * Math.sin(a)] }; });
const PotGantung = ({ t, ...p }) => (
  <group {...p}><group rotation={[0, 0, 0.04 * Math.sin(t * 1.1)]}>
    {[0, 2.1, 4.2].map((a) => <Batang key={a} a={[0, 0, 0]} b={[0.5 * Math.cos(a), -1.45, 0.5 * Math.sin(a)]} r={0.025} c="#6b5a4a" />)}
    <Tabung ra={0.54} rb={0.38} h={0.55} c="#fff1dc" position={[0, -1.72, 0]} />
    {[[0, -1.2, 0, 0.42], [-0.32, -1.32, 0.12, 0.3], [0.33, -1.3, 0.1, 0.32]].map(([x, y, z, r]) => <Bola key={x} r={r} c="#5f9f4f" position={[x, y, z]} scale={[1, 0.75, 1]} />)}
    {JUNTAI.map(({ a, b }, i) => <group key={i}><Batang a={a} b={b} r={0.05} c="#4f8f45" /><Bola r={0.13} halus={10} c={i % 3 ? '#6fb35a' : '#ff8a9a'} position={b} /></group>)}
  </group></group>
);

const RUMPUT = [[-7, 3.2], [-9.4, 2.4], [-11, -2], [-6.9, -4.4], [-9, -6.8], [-12.4, 0.8], [15, 3.6], [-7.6, 6.4], [9.6, 5.2], [12.4, 7]];
const Halaman = memo(({ rumah, nyala }) => (
  <group>
    <Tanah peta={teksturTanah()} dari={3.8} />
    {[[4.6, 5], [5.5, 7.1], [4.4, 9.2], [5.6, 11.4]].map(([x, z], i) => <Tabung key={z} ra={1.05} rb={1.12} h={0.1} sisi={9} c={i % 2 ? '#b7aaa2' : '#a89b96'} position={[x, 0.04, z]} rotation={[0, i, 0]} scale={[1.2, 1, 0.85]} />)}
    <Kotak s={[13, 0.12, 40]} c="#7fae62" r={0.05} position={[-15.6, 0, -14]} /><Rumput daftar={RUMPUT} />
    <Kotak s={[15, 3.4, 0.7]} c="#d9c3b0" position={[-14, 1.7, -10]} /><Kotak s={[15.2, 0.3, 0.95]} c="#b9a08c" position={[-14, 3.5, -10]} />
    <Pohon position={[-13, 0, -13]} s={1.7} /><PohonPisang position={[-8.4, 0, -8.6]} s={1.15} /><Semak position={[-11.2, 0, -8.8]} s={1.1} />
    {/* rumah tetangga di seberang pagar: dua rumah itu saling terlihat */}
    {rumah === 'nek-ipah' ? <RumahKeluarga position={[-15, 0, -20]} rotation={[0, 0.35, 0]} nyala={nyala} /> : <RumahNek position={[-16, 0, -21]} rotation={[0, 0.35, 0]} nyala={nyala} />}
    <Pagar w={9} position={[-11, 0, -5.4]} rotation={[0, 0.06, 0]} />
  </group>
));

const Depannya = memo(({ rumah }) => {
  const { luar: { warnaPintu: [c, c2] } } = RUMAH[rumah], g = GAYA[rumah];
  return (
    <group>
      <group position={[-1.72, 0, -1.4]}>
        <Tabung ra={0.85} h={0.14} sisi={28} c={g.kursi} position={[0, 1.95, 0]} /><Tabung ra={0.89} h={0.05} sisi={28} c={g.taplak} position={[0, 2.03, 0]} /><Tabung ra={0.12} rb={0.16} h={1.9} c={g.kursi} position={[0, 0.95, 0]} /><Tabung ra={0.5} rb={0.6} h={0.14} c={g.kursi} position={[0, 0.07, 0]} />
        {rumah === 'nek-ipah' ? <><Tabung ra={0.24} rb={0.28} h={0.42} c="#fff1dc" kasar={0.3} position={[-0.25, 2.27, 0]} /><Bola r={0.24} c="#fff1dc" kasar={0.3} position={[-0.25, 2.48, 0]} scale={[1, 0.35, 1]} /><Batang a={[-0.03, 2.2, 0.08]} b={[0.14, 2.42, 0.14]} r={0.045} c="#fff1dc" /><Tabung ra={0.14} rb={0.1} h={0.24} c="#d9604a" kasar={0.3} position={[0.4, 2.17, 0.15]} /></> : <Radio position={[0, 2.05, 0]} />}
      </group>
      <group position={[TENGAH, 0, D]}>
        {[-1, 1].map((k) => <Kotak key={k} s={[0.5, 9.2, 0.62]} c={LIS} r={0.06} position={[k * 2.2, 4.6, -0.12]} />)}<Kotak s={[4.9, 0.5, 0.62]} c={LIS} r={0.06} position={[0, 9.05, -0.12]} />
        {/* daun pintu terbuka ke dalam */}
        <group position={[1.95, 0, -0.45]} rotation={[0, -1.72, 0]}><Kotak s={[3.8, 8.7, 0.24]} c={c} r={0.05} position={[-1.9, 4.38, 0]} />{[2.4, 6.3].map((y) => <Kotak key={y} s={[2.8, 3, 0.36]} c={c2} position={[-1.9, y, 0]} />)}</group>
      </group>
    </group>
  );
});

export const buatTeras = (rumah) => {
  const Depan = () => <Depannya rumah={rumah} />;
  const Cahaya = (p) => <CahayaLuar {...p} lampu={[1.6, 13, 9]} arah={[0.6, 0, -1]} teduh={[2, 5.5, 2.5]} teras={[[1.6, 8, -0.6], [TENGAH, 7, D - 3.2], [-10, 6, -4]]} />;
  const Belakang = ({ t, suasana }) => {
    const s = SUASANA[suasana];
    return (
      <group>
        <Langit suasana={suasana} /><Halaman rumah={rumah} nyala={s.jendela} /><Muka rumah={rumah} nyala={s.jendela} /><Depan />
        <Jemuran t={t} w={7} position={[-9.8, 0, -3.4]} rotation={[0, 0.12, 0]} />
        {rumah === 'nek-ipah' ? <Sangkar t={t} position={[-2.9, 9.6, -0.5]} /> : <><PotGantung t={t} position={[-2.9, 9.6, -0.5]} /><Bola r={0.5} c="#fff8ea" position={[-5.1, 0.55, -2.4]} /><Cincin r={0.49} tebal={0.05} c="#3f6fb5" position={[-5.1, 0.55, -2.4]} rotation={[0.6, 0.5, 0]} /></>}
        <LampuTudung position={[2.2, 8.9, -1.4]} kerucut={0} kuat={kuatLampu(suasana, t)} c="#4a5168" />
        <PotTanaman t={t} position={[-1.7, 0, D + 1]} s={1.05} /><PotTanaman t={t} k={2} position={[-5, 0, D + 1.2]} s={1.2} /><PotTanaman t={t} k={3} position={[10, 0, D + 1.2]} s={1.3} /><PotTanaman t={t} k={5} position={[11.4, 0, D + 1.4]} s={1.1} />
      </group>
    );
  };
  return { Belakang, Depan, Cahaya, SUASANA };
};
