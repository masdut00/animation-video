import React, { memo } from 'react';
import * as THREE from 'three';
import { Banyak, Batang, Bola, Cincin, Kotak, PotTanaman, Tabung, sekali, tekstur } from '../../../engines/animation/src/stage/parts.jsx';
import RUMAH from '../rumah.json';
import { KAYU, LampuRuang, PintuDalam, Ruang, ubin } from '../rumah.jsx';

export { Cahaya, SUASANA } from '../rumah.jsx';

const GAYA = RUMAH.keluarga.dalam, D = -3.8, J = { x: -5.3, y: 8.2, w: 4.6, h: 4.2 };
const SOFA = '#e2a63a', BANTAL = '#f1c25c', rebah = [Math.PI / 2, 0, 0];

const acara = () => tekstur('acara tv', 320, 200, (g) => {
  g.fillStyle = '#7fd0f0'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(262, 44, 24, 0, 7); g.fill();
  g.fillStyle = '#6fbf5a'; g.beginPath(); g.ellipse(90, 214, 170, 70, 0, 0, 7); g.ellipse(270, 220, 130, 60, 0, 0, 7); g.fill();
  g.lineWidth = 7; g.strokeStyle = '#1d1a2b'; g.fillStyle = '#ff9f4a'; g.beginPath(); g.ellipse(140, 118, 50, 44, 0, 0, 7); g.fill(); g.stroke();
  for (const x of [104, 176]) { g.beginPath(); g.moveTo(x - 16, 88); g.lineTo(x, 52); g.lineTo(x + 16, 88); g.fill(); g.stroke(); }
  g.fillStyle = '#1d1a2b'; for (const x of [122, 158]) { g.beginPath(); g.arc(x, 112, 7, 0, 7); g.fill(); } g.beginPath(); g.arc(140, 126, 14, 0.2, 2.94); g.stroke();
});
const keluarga = () => tekstur('foto keluarga besar', 360, 240, (g) => {
  g.fillStyle = '#f3dfae'; g.fillRect(0, 0, 360, 240); g.lineWidth = 7; g.strokeStyle = '#1d1a2b';
  for (const [x, y, r, baju, rambut] of [[70, 104, 38, '#3f6fb5', '#3a2c28'], [160, 98, 38, '#d9604a', '#7a3f52'], [238, 130, 32, '#2f9a8a', '#2a2548'], [304, 138, 30, '#ffb52e', '#5b2f22']]) {
    g.fillStyle = baju; g.beginPath(); g.ellipse(x, 250, r * 1.15, 250 - y - r * 0.7, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = rambut; g.beginPath(); g.arc(x, y - 8, r + 3, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#f7d9b4'; g.beginPath(); g.ellipse(x, y + 6, r * 0.88, r * 0.8, 0, 0, 7); g.fill();
    g.fillStyle = '#1d1a2b'; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * r * 0.35, y + 2, 4, 0, 7); g.fill(); } g.beginPath(); g.arc(x, y + 10, r * 0.3, 0.3, 2.84); g.stroke();
  }
});
const bilahAC = [0, 1, 2].map((i) => ({ p: [0, -0.24 + i * 0.1, 0.36] }));

const Isi = memo(({ suasana }) => (
  <group>
    <Ruang suasana={suasana} gaya={GAYA} z={D} J={J} lantai={ubin('tamu keluarga', '#ead9b8', '#dcc7a0', '#a58a6a', [9, 9])} />
    {/* sofa: dudukan 1.4 */}
    <Kotak s={[7.4, 1, 2.5]} c={SOFA} r={0.2} position={[-1.75, 0.8, -2.25]} /><Kotak s={[7.4, 2.7, 0.8]} c={SOFA} r={0.38} position={[-1.75, 2.3, -3.2]} />
    {[-3.45, 0.05].map((x) => <group key={x}><Kotak s={[3.4, 0.5, 2.2]} c={BANTAL} r={0.24} position={[x, 1.24, -2.05]} /><Kotak s={[3.2, 1.7, 0.6]} c={BANTAL} r={0.28} position={[x, 2.6, -2.75]} rotation={[-0.14, 0, 0]} /></group>)}
    {[-4.9, 2.9].flatMap((x) => [-3.2, -1.3].map((z) => <Tabung key={`${x}${z}`} ra={0.13} rb={0.09} h={0.4} c={KAYU} position={[x < 0 ? x : 1.5, 0.2, z]} />))}
    <Kotak s={[1.3, 1.25, 0.45]} c="#3f8f9a" r={0.2} position={[-4.7, 2.1, -2.1]} rotation={[-0.25, 0.2, 0.2]} /><Kotak s={[1.25, 1.2, 0.45]} c="#e2604f" r={0.2} position={[1.15, 2.05, -2.1]} rotation={[-0.25, -0.2, -0.16]} />
    {/* rak TV */}
    <group position={[4.15, 0, -2.9]}>
      <Kotak s={[2.6, 1.3, 1.5]} c="#c9925e" r={0.08} position={[0, 0.95, 0]} /><Kotak s={[2.8, 0.18, 1.65]} c="#a8674a" r={0.06} position={[0, 1.68, 0]} />{[-0.62, 0.62].map((x) => <group key={x}><Kotak s={[1.1, 0.95, 0.08]} c="#e9dcc0" r={0.05} position={[x, 0.95, 0.77]} /><Bola r={0.08} c="#ffcf5a" kasar={0.3} position={[x * 0.35, 0.95, 0.84]} /></group>)}
      {[-1.1, 1.1].map((x) => <Tabung key={x} ra={0.1} h={0.35} c={KAYU} position={[x, 0.17, 0.5]} />)}
      <Kotak s={[0.9, 0.1, 0.5]} c="#2a2836" r={0.04} position={[0, 1.82, 0]} /><Kotak s={[0.2, 0.3, 0.12]} c="#2a2836" r={0.03} position={[0, 1.98, 0]} /><Kotak s={[2.7, 1.75, 0.16]} c="#2a2836" r={0.06} position={[0, 2.95, 0]} />
      <mesh position={[0, 2.97, 0.09]}><planeGeometry args={[2.5, 1.54]} /><meshBasicMaterial map={acara()} toneMapped={false} /></mesh>
    </group>
    {/* foto keluarga, piala, dan pendingin ruangan */}
    <group position={[-0.2, 8.7, D + 0.12]}><Kotak s={[3.5, 2.5, 0.2]} c="#a8674a" r={0.07} /><mesh position={[0, 0, 0.11]}><planeGeometry args={[3.1, 2.1]} /><meshStandardMaterial map={keluarga()} roughness={0.6} /></mesh></group>
    <group position={[3.85, 7.2, D + 0.4]}>
      <Kotak s={[2.7, 0.14, 0.75]} c={KAYU} r={0.05} />
      {[[-0.75, 1], [0.05, 0.75]].map(([x, s]) => <group key={x} position={[x, 0.07, 0]} scale={s}><Kotak s={[0.5, 0.24, 0.4]} c="#6b3f2f" r={0.04} position={[0, 0.12, 0]} /><Tabung ra={0.06} h={0.3} c="#ffcf5a" kasar={0.3} position={[0, 0.38, 0]} /><Tabung ra={0.32} rb={0.14} h={0.5} c="#ffcf5a" kasar={0.3} position={[0, 0.75, 0]} />{[-1, 1].map((k) => <Cincin key={k} r={0.15} tebal={0.035} c="#ffcf5a" position={[k * 0.35, 0.8, 0]} />)}</group>)}
      {[['#3f8f9a', 0.8], ['#e2604f', 0.95], ['#6fae7a', 0.7]].map(([c, h], i) => <Kotak key={c} s={[0.2, h, 0.5]} c={c} r={0.03} position={[0.65 + i * 0.23, 0.07 + h / 2, 0]} />)}
    </group>
    <group position={[-0.2, 12, D + 0.4]}><Kotak s={[3.9, 1.15, 0.75]} c="#f7f4ea" kasar={0.4} r={0.16} /><Banyak daftar={bilahAC} geo={sekali('bilah ac', () => new THREE.BoxGeometry(3.4, 0.035, 0.06))} c="#9fb0b5" /><Bola r={0.05} halus={8} c="#6fd07a" mat={{ emissive: '#6fd07a', emissiveIntensity: 0.8 }} position={[1.6, 0.3, 0.38]} /></group>
    <Tabung ra={2.5} h={0.05} sisi={48} c="#3f8f9a" position={[-1.7, 0.03, 1]} scale={[1.7, 1, 0.75]} /><Tabung ra={2.15} h={0.06} sisi={48} c="#fff1dc" position={[-1.7, 0.035, 1]} scale={[1.7, 1, 0.75]} /><Tabung ra={1.8} h={0.07} sisi={48} c="#58a0a8" position={[-1.7, 0.04, 1]} scale={[1.7, 1, 0.75]} />
  </group>
));

// Lengan sofa, meja bundar, dan pintu berada di depan tokoh yang duduk atau di balik pintu
export const Depan = memo(() => (
  <group>
    {[-5.75, 2.2].map((x) => <group key={x} position={[x, 0, -1.95]}><Kotak s={[0.8, 1.9, 2.7]} c={SOFA} r={0.3} position={[0, 1.15, 0]} /><Tabung ra={0.46} h={2.72} c={BANTAL} position={[0, 2.1, 0]} rotation={rebah} /></group>)}
    <group position={[-1.7, 0, 0.35]}>
      <Tabung ra={1.02} h={0.13} sisi={36} c="#c9925e" position={[0, 1.1, 0]} scale={[1, 1, 0.85]} />{[0.5, 2.6, 4.7].map((a) => <Batang key={a} a={[0.5 * Math.cos(a), 1.05, 0.36 * Math.sin(a)]} b={[0.66 * Math.cos(a), 0, 0.5 * Math.sin(a)]} r={0.07} c={KAYU} />)}
      <Kotak s={[0.17, 0.07, 0.46]} c="#2a2836" r={0.03} position={[0.5, 1.2, -0.42]} rotation={[0, 0.9, 0]} />
    </group>
    <PintuDalam z={D} warna={GAYA.warnaPintu} />
  </group>
));

export const Belakang = ({ t, suasana }) => (
  <group><Isi suasana={suasana} /><Depan /><LampuRuang t={t} suasana={suasana} c={GAYA.tirai[0]} /><PotTanaman t={t} position={[-7.9, 0, -2.3]} s={1.5} /></group>
);
