import React, { memo } from 'react';
import * as THREE from 'three';
import { Banyak, Batang, Bola, Cincin, Kotak, Tabung, bahan, sekali, tekstur } from '../../engines/animation/src/stage/parts.jsx';
import RUMAH from './rumah.json';
import { Bidang, Cahaya, KAYU, LampuRuang, PintuDalam, Ruang, SUASANA, ubin } from './rumah.jsx';

// Dapur yang sama bentuknya di dua rumah; warna dan isinya dari GAYA.
const GAYA = {
  'nek-ipah': { meja: '#b9764a', lemari: '#c98a5a', lemari2: '#b5744a', keramik: ['#fff4dd', '#f6e2c0'], ubin: ['#d98a5f', '#c9764c'], kulkas: '#e9efe6', saji: '#d8433a', kursi: '#a9683f' },
  keluarga: { meja: '#c9925e', lemari: '#f3e2c4', lemari2: '#4f8f9a', keramik: ['#ffffff', '#dff0ee'], ubin: ['#e8dcc6', '#bcd3cd'], kulkas: '#e2604f', saji: '#3f7fc0', kursi: '#4f8f9a' },
};
const D = -4.2, J = { x: -4.6, y: 8.1, w: 4.4, h: 3.6 }, LOGAM = { c: '#c3c8d2', kasar: 0.3, mat: { metalness: 0.55 } };
const rebah = [Math.PI / 2, 0, 0];

const CANGKIR = [[-0.35, '#4f8f9a'], [0.3, '#f0b545'], [0.95, '#e2604f']];
const TOPLES = [-0.1, 0.55, 1.2, 1.85];
const toples = TOPLES.map((x) => ({ p: [x, 0.42, 0] })), tutup = TOPLES.map((x) => ({ p: [x, 0.88, 0] }));
const piringRak = Array.from({ length: 7 }, (_, i) => ({ p: [-0.95 + i * 0.3, 0.62, 0], r: [0, 0, Math.PI / 2 - 0.16] }));
const kalender = () => tekstur('kalender', 256, 340, (g) => {
  g.fillStyle = '#fff8ea'; g.fillRect(0, 0, 256, 340);
  g.fillStyle = '#4f9a7a'; g.fillRect(0, 0, 256, 120); g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(190, 44, 22, 0, 7); g.fill();
  g.fillStyle = '#2f7a5c'; g.beginPath(); g.moveTo(0, 120); g.lineTo(80, 46); g.lineTo(140, 100); g.lineTo(176, 70); g.lineTo(256, 120); g.fill();
  g.font = '700 20px sans-serif'; g.textAlign = 'center';
  for (let i = 0; i < 30; i++) { g.fillStyle = i % 7 ? '#3b3a5c' : '#d8433a'; g.fillText(i + 1, 28 + (i % 7) * 33, 158 + Math.floor(i / 7) * 38); }
});
const coretan = () => tekstur('gambar anak', 200, 240, (g) => {
  g.fillStyle = '#fffdf4'; g.fillRect(0, 0, 200, 240); g.lineWidth = 7; g.lineCap = 'round';
  g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(158, 42, 20, 0, 7); g.fill();
  g.strokeStyle = '#d8433a'; g.strokeRect(36, 120, 74, 66); g.beginPath(); g.moveTo(26, 122); g.lineTo(73, 78); g.lineTo(120, 122); g.stroke();
  g.strokeStyle = '#4f9a7a'; g.beginPath(); g.moveTo(10, 206); g.quadraticCurveTo(100, 190, 190, 208); g.stroke();
  g.strokeStyle = '#3f6fb5'; g.beginPath(); g.arc(156, 136, 13, 0, 7); g.moveTo(156, 149); g.lineTo(156, 180); g.moveTo(140, 162); g.lineTo(172, 162); g.moveTo(156, 180); g.lineTo(144, 200); g.moveTo(156, 180); g.lineTo(168, 200); g.stroke();
});

const Kompor = (p) => (
  <group {...p}>
    <Kotak s={[2.5, 0.42, 1.25]} {...LOGAM} r={0.1} position={[0, 0.21, 0]} /><Kotak s={[2.4, 0.06, 1.15]} c="#2a2836" r={0.03} position={[0, 0.44, 0]} />
    {[-0.62, 0.62].map((x) => <group key={x}><Cincin r={0.36} tebal={0.05} c="#3a3850" position={[x, 0.52, 0]} rotation={rebah} /><Cincin r={0.22} tebal={0.035} c="#7fb8ff" mat={{ emissive: '#5a9cff', emissiveIntensity: x < 0 ? 1.4 : 0 }} position={[x, 0.5, 0]} rotation={rebah} /><Tabung ra={0.12} h={0.12} c="#2a2836" position={[x, 0.22, 0.66]} rotation={rebah} /></group>)}
    <mesh geometry={sekali('wajan', () => new THREE.SphereGeometry(0.62, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1))} material={bahan('#3a3850', 0.4, { side: THREE.DoubleSide })} position={[-0.62, 0.95, 0]} castShadow />
    <Tabung ra={0.56} h={0.04} c="#e39a3f" position={[-0.62, 0.84, 0]} /><Batang a={[-1.15, 0.95, 0.15]} b={[-1.85, 1.15, 0.4]} r={0.06} c={KAYU} />
    <Tabung ra={0.42} rb={0.5} h={0.62} {...LOGAM} position={[0.62, 0.86, 0]} /><Bola r={0.42} {...LOGAM} position={[0.62, 1.17, 0]} scale={[1, 0.35, 1]} /><Bola r={0.08} c="#2a2836" position={[0.62, 1.36, 0]} />
    <Batang a={[1.02, 0.85, 0.05]} b={[1.35, 1.2, 0.12]} r={0.07} {...LOGAM} /><Cincin r={0.34} tebal={0.045} c="#2a2836" position={[0.62, 1.38, 0]} />
  </group>
);

const Isi = memo(({ rumah, suasana }) => {
  const g = GAYA[rumah], nek = rumah === 'nek-ipah';
  return (
    <group>
      <Ruang suasana={suasana} gaya={RUMAH[rumah].dalam} z={D} J={J} lantai={ubin(`lantai ${rumah}`, ...g.ubin, '#8d7465', [9, 9])} garis={false} panel={false} />
      <Bidang s={[14.9, 5.6]} peta={ubin(`dinding ${rumah}`, ...g.keramik, '#cdbfa8', [4.6, 1.75])} position={[-2.05, 2.8, D + 0.02]} />
      <Kotak s={[14.9, 0.2, 0.2]} c={g.lemari2} r={0.05} position={[-2.05, 5.65, D + 0.05]} />
      <Kotak s={[1.3, 0.5, 0.3]} c={KAYU} r={0.06} position={[11.4, 0.25, D]} />
      {/* meja dapur */}
      <group position={[-3.85, 0, D + 0.85]}>
        <Kotak s={[10.9, 2.6, 1.55]} c={g.lemari} r={0.05} position={[0, 1.55, 0]} /><Kotak s={[10.8, 0.35, 1.4]} c="#5e4a44" r={0.03} position={[0, 0.18, 0]} />
        <Kotak s={[11.2, 0.24, 1.9]} c={nek ? '#e8d3b0' : '#8fb0ae'} kasar={0.4} r={0.08} position={[0, 2.98, 0.05]} />
        {[-4.5, -2.7, -0.9, 0.9, 2.7, 4.5].map((x) => <group key={x}><Kotak s={[1.6, 2, 0.1]} c={g.lemari2} r={0.05} position={[x, 1.65, 0.8]} /><Kotak s={[0.5, 0.1, 0.1]} c="#ffcf5a" kasar={0.3} r={0.04} mat={{ metalness: 0.5 }} position={[x, 2.4, 0.88]} /></group>)}
      </group>
      <Kompor position={[-1.65, 3.1, D + 0.9]} />
      <group position={[-7.4, 3.08, D + 0.85]}>
        <Kotak s={[2.1, 0.08, 1.2]} {...LOGAM} r={0.03} position={[0, 0.02, 0]} /><Kotak s={[1.8, 0.05, 0.95]} c="#8d93a3" r={0.02} position={[0, 0.05, 0]} />
        <Batang a={[0, 0, -0.55]} b={[0, 1, -0.55]} r={0.07} {...LOGAM} /><Batang a={[0, 1, -0.55]} b={[0, 0.9, 0]} r={0.07} {...LOGAM} />
      </group>
      {/* rak piring */}
      <group position={[-5, 3.1, D + 0.8]}>
        {[-0.5, 0.5].flatMap((z) => [0.12, 0.5].map((y) => <Batang key={`${z}${y}`} a={[-1.15, y, z]} b={[1.15, y, z]} r={0.035} {...LOGAM} />))}
        <Banyak daftar={piringRak} geo={sekali('piring rak', () => new THREE.CylinderGeometry(0.5, 0.38, 0.07, 24))} c="#fff8ea" kasar={0.35} />
      </group>
      {/* penanak nasi dan cobek */}
      <group position={[0.75, 3.1, D + 0.85]}>
        <Tabung ra={0.58} rb={0.5} h={0.85} c={nek ? '#f4efe2' : '#e2604f'} kasar={0.35} position={[0, 0.43, 0]} /><Bola r={0.58} c="#fff8ea" kasar={0.35} position={[0, 0.85, 0]} scale={[1, 0.42, 1]} />
        <Kotak s={[0.4, 0.26, 0.1]} c="#3a3850" r={0.04} position={[0, 0.35, 0.53]} /><Kotak s={[0.5, 0.1, 0.16]} c="#3a3850" r={0.05} position={[0, 1.1, 0]} />
      </group>
      {/* rak dinding dan alat gantung */}
      <group position={[-0.2, 7.1, D + 0.5]}>
        <Kotak s={[3.5, 0.16, 0.95]} c={KAYU} r={0.05} position={[0.9, -0.05, 0]} />{[-0.6, 2.4].map((x) => <Batang key={x} a={[x, -0.1, 0.35]} b={[x, -0.75, -0.45]} r={0.06} c={KAYU} />)}
        {nek ? <><Banyak daftar={toples} geo={sekali('toples bumbu', () => new THREE.CylinderGeometry(0.25, 0.25, 0.8, 16))} c="#e39a3f" kasar={0.3} /><Banyak daftar={tutup} geo={sekali('tutup bumbu', () => new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16))} c="#d8433a" kasar={0.4} /></> : (
          <>
            {CANGKIR.map(([x, c]) => <group key={x} position={[x, 0.03, 0.05]}><Tabung ra={0.24} rb={0.2} h={0.46} c={c} kasar={0.35} position={[0, 0.23, 0]} /><Cincin r={0.13} tebal={0.035} c={c} position={[0.27, 0.24, 0]} /></group>)}
            {[['#d8433a', 0.95], ['#ffcf5a', 0.8], ['#4f8f9a', 0.9]].map(([c, h], i) => <Kotak key={c} s={[0.22, h, 0.6]} c={c} r={0.03} position={[1.65 + i * 0.26, 0.03 + h / 2, 0]} />)}
          </>
        )}
      </group>
      <Batang a={[-2.0, 6.35, D + 0.2]} b={[0.4, 6.35, D + 0.2]} r={0.05} {...LOGAM} />
      {[-1.7, -1.2, -0.7, -0.2].map((x, i) => <group key={x} position={[x, 6.3, D + 0.24]}><Batang a={[0, 0, 0]} b={[0, -0.9, 0]} r={0.04} c={i % 2 ? KAYU : '#c3c8d2'} /><Bola r={0.2} c={i % 2 ? KAYU : '#c3c8d2'} position={[0, -1.02, 0]} scale={[1, 1.1, 0.35]} /></group>)}
      {nek ? <group position={[3.6, 9.6, D + 0.06]}><Kotak s={[1.7, 2.24, 0.06]} c="#e8d3b0" r={0.02} /><mesh position={[0, 0, 0.04]}><planeGeometry args={[1.6, 2.12]} /><meshStandardMaterial map={kalender()} roughness={0.9} /></mesh></group>
        : <group position={[3.6, 9.4, D + 0.12]}><Tabung ra={0.95} h={0.2} sisi={32} c="#d8433a" rotation={rebah} /><Tabung ra={0.79} h={0.22} sisi={32} c="#fff8ea" rotation={rebah} />{[[0.36, 0.1, -0.9], [0.56, 0.07, 1.1]].map(([l, w, a]) => <group key={l} rotation={[0, 0, a]}><Kotak s={[w, l, 0.04]} c="#2b2740" r={0.02} position={[0, l / 2, 0.14]} /></group>)}</group>}
      {/* kulkas dan tabung gas */}
      <group position={[4.2, 0, D + 1.05]}>
        <Kotak s={[2.1, 6.9, 1.9]} c={g.kulkas} kasar={0.35} r={0.22} position={[0, 3.6, 0]} /><Kotak s={[2.06, 0.08, 1.92]} c="#8d93a3" r={0.02} position={[0, 4.9, 0]} />
        {[[4.2, 0.9], [5.6, 0.7]].map(([y, h]) => <Kotak key={y} s={[0.12, h, 0.14]} {...LOGAM} r={0.05} position={[-0.8, y, 1]} />)}
        {!nek && <mesh position={[0.25, 3.7, 0.97]} rotation={[0, 0, -0.06]}><planeGeometry args={[1.05, 1.25]} /><meshStandardMaterial map={coretan()} roughness={0.9} /></mesh>}
        {[['#ffcf5a', 0.6, 5.7], ['#d8433a', 0.15, 6.0], ['#4f9a7a', 0.25, 4.38]].map(([c, x, y]) => <Bola key={c} r={0.12} halus={12} c={c} position={[x, y, 0.98]} scale={[1, 1, 0.4]} />)}
        <Kotak s={[1.5, 0.6, 1.2]} c="#c9a06a" r={0.1} position={[0, 7.35, 0]} />
      </group>
      <group position={[2.35, 0, D + 1.5]}>
        <Tabung ra={0.62} h={1.15} c="#6fae4a" kasar={0.45} position={[0, 0.75, 0]} /><Bola r={0.62} c="#6fae4a" kasar={0.45} position={[0, 1.3, 0]} scale={[1, 0.5, 1]} /><Tabung ra={0.5} h={0.16} c="#5b9440" position={[0, 0.1, 0]} />
        <Cincin r={0.36} tebal={0.06} c="#5b9440" position={[0, 1.85, 0]} rotation={rebah} />{[0, 2.1, 4.2].map((a) => <Batang key={a} a={[0.36 * Math.cos(a), 1.5, 0.36 * Math.sin(a)]} b={[0.36 * Math.cos(a), 1.85, 0.36 * Math.sin(a)]} r={0.05} c="#5b9440" />)}
        <Tabung ra={0.14} h={0.3} c="#ffcf5a" position={[0, 1.72, 0]} /><Batang a={[0, 1.8, 0]} b={[-0.8, 2.7, -0.3]} r={0.05} c="#e2703a" />
      </group>
      {/* galon air */}
      <group position={[-8.2, 0, -0.9]}>
        <Kotak s={[1.5, 2.4, 1.5]} c="#f4efe2" r={0.14} position={[0, 1.2, 0]} /><Tabung ra={0.62} h={1.5} c="#8fc7e8" kasar={0.15} mat={{ transparent: true, opacity: 0.75 }} position={[0, 3.35, 0]} /><Bola r={0.62} c="#8fc7e8" kasar={0.15} position={[0, 4.1, 0]} scale={[1, 0.25, 1]} />
        {[-0.3, 0.3].map((x, i) => <Kotak key={x} s={[0.2, 0.2, 0.25]} c={i ? '#3f7fc0' : '#d8433a'} r={0.05} position={[x, 1.8, 0.8]} />)}
      </group>
      {/* kursi makan: dudukan 1.4 */}
      {[-3.55, 0.25].map((x) => (
        <group key={x} position={[x, 0, -1.95]}>
          <Kotak s={[1.9, 0.26, 1.5]} c={g.kursi} r={0.08} position={[0, 1.27, 0]} />{[-0.8, 0.8].flatMap((a) => [-0.6, 0.6].map((b) => <Batang key={`${a}${b}`} a={[a, 0, b]} b={[a, 1.2, b]} r={0.09} c={g.kursi} />))}
          {[-0.8, 0.8].map((a) => <Batang key={a} a={[a, 1.2, -0.65]} b={[a, 3.5, -0.8]} r={0.1} c={g.kursi} />)}<Kotak s={[1.8, 0.5, 0.14]} c={g.kursi} r={0.06} position={[0, 3.2, -0.78]} /><Kotak s={[1.8, 0.3, 0.14]} c={g.kursi} r={0.06} position={[0, 2.4, -0.74]} />
        </group>
      ))}
    </group>
  );
});

// Meja makan di depan tokoh yang duduk
const Meja = memo(({ rumah }) => {
  const g = GAYA[rumah];
  return (
    <group position={[-1.65, 0, -0.1]}>
      <Kotak s={[7.1, 0.22, 1.6]} c={g.meja} kasar={0.55} r={0.09} position={[0, 2.0, 0]} /><Kotak s={[6.5, 0.36, 1.3]} c={KAYU} r={0.05} position={[0, 1.74, 0]} />
      {[-3.15, 3.15].flatMap((x) => [-0.55, 0.55].map((z) => <Tabung key={`${x}${z}`} ra={0.15} rb={0.11} h={1.9} sisi={12} c={KAYU} position={[x, 0.95, z]} />))}
      <group position={[-0.3, 2.12, -0.25]}>
        <mesh geometry={sekali('tudung saji', () => new THREE.SphereGeometry(0.74, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 0.72))} material={bahan(g.saji, 0.7)} castShadow /><Cincin r={0.73} tebal={0.045} c="#fff1dc" position={[0, 0.04, 0]} rotation={rebah} scale={[1, 0.72, 1]} /><Bola r={0.1} c="#ffcf5a" position={[0, 0.68, 0]} />
      </group>
    </group>
  );
});

export const buatDapur = (rumah) => {
  const Depan = memo(() => <group><Meja rumah={rumah} /><PintuDalam z={D} warna={RUMAH[rumah].dalam.warnaPintu} /></group>);
  const Belakang = ({ t, suasana }) => <group><Isi rumah={rumah} suasana={suasana} /><Depan /><LampuRuang t={t} suasana={suasana} c={RUMAH[rumah].dalam.tirai[0]} /></group>;
  return { Belakang, Depan, Cahaya, SUASANA };
};
