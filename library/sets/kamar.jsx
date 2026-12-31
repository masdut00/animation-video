import React, { memo } from 'react';
import * as THREE from 'three';
import { Banyak, Batang, Bola, Cincin, Kotak, Pendar, PotTanaman, Tabung, bahan, sekali, tekstur } from '../../engines/animation/src/stage/parts.jsx';
import RUMAH from './rumah.json';
import { Cahaya, KAYU, LampuRuang, PintuDalam, Ruang, SUASANA, papanLantai } from './rumah.jsx';

// Kamar Nek Ipah berkelambu, kamar anak-anak penuh mainan; bentuk ruang dan titiknya sama.
const GAYA = {
  'nek-ipah': { ranjang: '#8a4f35', seprai: '#d98a9a', selimut: '#7b4f8f', bantal: ['#fff1dc', '#f0b545'], lemari: ['#8a4f35', '#a8674a'], karpet: ['#7b4f8f', '#efc98d', '#91609f'], kap: '#ffdba0' },
  keluarga: { ranjang: '#c9925e', seprai: '#5a8fd0', selimut: '#f0b545', bantal: ['#fff1dc', '#ff8a6b'], lemari: ['#e9dcc0', '#4f8f9a'], karpet: ['#3f7f8c', '#fff1dc', '#58a0a8'], kap: '#bfe3f0' },
};
const D = -3.8, J = { x: -1.6, y: 8.4, w: 4.4, h: 4.6 };
const LOGAM = { c: '#c3c8d2', kasar: 0.35, mat: { metalness: 0.5 } }, rebah = [Math.PI / 2, 0, 0];
const KELAMBU = { transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide };

const batik = (c1, c2) => tekstur(`batik ${c1}`, 256, 256, (g) => {
  g.fillStyle = c1; g.fillRect(0, 0, 256, 256); g.strokeStyle = c2; g.lineWidth = 5;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = c * 64 + 32, y = r * 64 + 32; for (const [a, b] of [[24, 13], [13, 24]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.stroke(); } g.fillStyle = c2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
}, [4, 1.4]);
const roket = () => tekstur('poster roket', 240, 320, (g) => {
  g.fillStyle = '#2b3a7a'; g.fillRect(0, 0, 240, 320);
  g.fillStyle = '#fff1dc'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 83) % 236, (i * 57) % 312, 2.5, 0, 7); g.fill(); }
  g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(186, 62, 28, 0, 7); g.fill();
  g.translate(112, 176); g.rotate(0.35); g.fillStyle = '#ff8a3c'; g.beginPath(); g.moveTo(-18, 62); g.lineTo(0, 116); g.lineTo(18, 62); g.fill();
  g.fillStyle = '#d8433a'; g.beginPath(); g.moveTo(-54, 72); g.lineTo(0, 0); g.lineTo(54, 72); g.fill();
  g.fillStyle = '#fff8ea'; g.beginPath(); g.moveTo(-32, 66); g.bezierCurveTo(-44, -30, -10, -84, 0, -92); g.bezierCurveTo(10, -84, 44, -30, 32, 66); g.fill(); g.fillStyle = '#5a9fd0'; g.beginPath(); g.arc(0, -14, 15, 0, 7); g.fill();
});
const bola = () => tekstur('poster bola', 240, 320, (g) => {
  g.fillStyle = '#4f9a5a'; g.fillRect(0, 0, 240, 320); g.fillStyle = '#58a864'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 80, 240, 40);
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(34, 28, 172, 96); g.fillStyle = '#fff'; g.beginPath(); g.arc(120, 210, 56, 0, 7); g.fill();
  g.fillStyle = '#2a2836'; for (let i = 0; i < 6; i++) { const a = i * 1.257, r = i ? 44 : 0; g.beginPath(); g.arc(120 + r * Math.cos(a), 210 + r * Math.sin(a), 13, 0, 7); g.fill(); }
});
const Gambar = ({ s: [w, h], peta, bingkai, ...p }) => (
  <group {...p}><Kotak s={[w + 0.2, h + 0.2, 0.08]} c={bingkai} r={0.03} /><mesh position={[0, 0, 0.05]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={peta} roughness={0.8} /></mesh></group>
);
const BUKU = [['#d8433a', 1], ['#4f8fc0', 0.85], ['#f0b545', 1.1], ['#6fae7a', 0.95], ['#8f6fc0', 0.8], ['#ff8a6b', 1.05]];

const Ranjang = ({ g }) => (
  <group position={[-1.85, 0, -2.2]}>
    <Kotak s={[8, 0.6, 2.6]} c={g.ranjang} r={0.1} position={[0, 0.62, 0]} />{[-3.8, 3.8].flatMap((x) => [-1.15, 1.15].map((z) => <Kotak key={`${x}${z}`} s={[0.36, 0.7, 0.36]} c={g.ranjang} r={0.06} position={[x, 0.35, z]} />))}
    <Kotak s={[7.7, 0.62, 2.5]} c={g.seprai} r={0.24} position={[0, 1.1, 0.04]} />
    <Kotak s={[3.1, 0.2, 2.56]} c={g.selimut} r={0.1} position={[2.3, 1.36, 0.04]} /><Kotak s={[0.5, 0.24, 2.58]} c={g.bantal[0]} r={0.11} position={[0.8, 1.37, 0.04]} />
    <Kotak s={[1.5, 0.5, 1.9]} c={g.bantal[0]} r={0.24} position={[-3, 1.6, 0]} rotation={[0, 0, 0.16]} /><Tabung ra={0.32} h={2.1} c={g.bantal[1]} position={[-1.85, 1.62, -0.2]} rotation={rebah} />
    <Kotak s={[0.3, 3.4, 2.7]} c={g.ranjang} r={0.14} position={[-4.1, 1.7, 0]} /><Kotak s={[0.3, 2.3, 2.7]} c={g.ranjang} r={0.14} position={[4.1, 1.15, 0]} />
  </group>
);
// Kelambu disibak ke tiang-tiangnya; yang di belakang tembus pandang
const Kelambu = () => (
  <group position={[-1.85, 0, -2.2]}>
    {[-4.1, 4.1].flatMap((x) => [-1.25, 1.25].map((z) => <Tabung key={`${x}${z}`} ra={0.1} h={8} sisi={12} c="#8a4f35" position={[x, 4.4, z]} />))}
    {[-1.25, 1.25].map((z) => <Batang key={z} a={[-4.1, 8.35, z]} b={[4.1, 8.35, z]} r={0.09} c="#8a4f35" />)}{[-4.1, 4.1].map((x) => <Batang key={x} a={[x, 8.35, -1.25]} b={[x, 8.35, 1.25]} r={0.09} c="#8a4f35" />)}
    <Kotak s={[8.4, 0.75, 0.06]} c="#fff8f0" r={0.02} mat={KELAMBU} position={[0, 8.0, 1.32]} castShadow={false} />
    <Kotak s={[8.2, 6.9, 0.04]} c="#fff8f0" r={0.01} mat={{ ...KELAMBU, opacity: 0.22 }} position={[0, 4.95, -1.3]} castShadow={false} />
    {[-1, 1].flatMap((k) => [0, 1, 2].map((i) => (
      <group key={`${k}${i}`} position={[k * (3.95 - i * 0.24), 0, 1.36 + 0.05 * i]}>
        <Tabung ra={0.3 + i * 0.07} rb={0.14} h={4} sisi={12} c="#fff8f0" mat={{ ...KELAMBU, opacity: 0.55 }} position={[k * -0.1 * i, 6.35, 0]} rotation={[0, 0, k * -0.05 * i]} castShadow={false} /><Tabung ra={0.14} rb={0.26} h={3} sisi={12} c="#fff8f0" mat={{ ...KELAMBU, opacity: 0.55 }} position={[0, 2.9, 0]} castShadow={false} />
      </group>
    )))}
    {[-1, 1].map((k) => <Cincin key={k} r={0.36} tebal={0.06} c="#d98a9a" position={[k * 3.75, 4.38, 1.38]} rotation={rebah} />)}
  </group>
);

const Lemari = ({ g, nek }) => (
  <group position={[-8.1, 0, D + 1.05]}>
    <Kotak s={[2.7, 9, 1.9]} c={g.lemari[0]} r={0.1} position={[0, 4.65, 0]} /><Kotak s={[3, 0.3, 2.1]} c={g.lemari[0]} r={0.08} position={[0, 9.2, 0]} />
    {[-0.66, 0.66].map((x) => <group key={x}><Kotak s={[1.22, 7.9, 0.1]} c={g.lemari[1]} r={0.05} position={[x, 4.9, 0.97]} />{nek && <Kotak s={[0.86, 3.4, 0.06]} c="#cfe3ea" kasar={0.12} r={0.04} mat={{ metalness: 0.35 }} position={[x, 6.4, 1.03]} />}<Bola r={0.1} c="#ffcf5a" kasar={0.3} position={[x * 0.22, 4.5, 1.08]} /></group>)}
    <Kotak s={[2.1, 1, 1.5]} c={nek ? '#c9a06a' : '#d8433a'} r={0.12} position={[0, 9.85, 0]} /><Kotak s={[0.6, 0.12, 0.12]} c="#6b3f2f" r={0.05} position={[0, 9.9, 0.8]} />
  </group>
);

const Isi = memo(({ rumah, suasana }) => {
  const g = GAYA[rumah], nek = rumah === 'nek-ipah', meja = SUASANA[suasana].meja;
  return (
    <group>
      <Ruang suasana={suasana} gaya={RUMAH[rumah].dalam} z={D} J={J} lantai={papanLantai()} />
      <Ranjang g={g} />{nek && <Kelambu />}
      <Lemari g={g} nek={nek} />
      {/* meja kecil dengan lampu tidur; untuk anak-anak menjadi meja belajar */}
      <group position={[4, 0, -2.6]}>
        <Kotak s={[2.5, 0.2, 2]} c={g.lemari[1]} r={0.08} position={[0, 2.32, 0]} />
        {nek ? <><Kotak s={[2.2, 1.9, 1.6]} c={g.lemari[0]} r={0.08} position={[0, 1.27, 0]} />{[0.85, 1.7].map((y) => <group key={y}><Kotak s={[1.9, 0.68, 0.1]} c={g.lemari[1]} r={0.04} position={[0, y, 0.82]} /><Bola r={0.09} c="#ffcf5a" kasar={0.3} position={[0, y, 0.92]} /></group>)}</>
          : <>{[-1.05, 1.05].flatMap((x) => [-0.8, 0.8].map((z) => <Tabung key={`${x}${z}`} ra={0.09} h={2.2} c={KAYU} position={[x, 1.1, z]} />))}<Kotak s={[0.9, 1.3, 1.5]} c={g.lemari[0]} r={0.06} position={[0.6, 1.5, 0]} /><Kotak s={[1.3, 0.2, 1.1]} c="#d8433a" r={0.08} position={[-0.3, 1.2, 1.1]} />{[-0.8, 0.2].flatMap((x) => [0.7, 1.5].map((z) => <Tabung key={`k${x}${z}`} ra={0.06} h={1.1} c="#8a4f35" position={[x, 0.55, z]} />))}</>}
        <group position={[-0.65, 2.42, -0.5]}>
          <Tabung ra={0.32} rb={0.4} h={0.14} c={nek ? '#7b4f8f' : '#d8433a'} position={[0, 0.07, 0]} /><Tabung ra={0.05} h={1.1} c="#ffcf5a" kasar={0.3} position={[0, 0.65, 0]} />
          <mesh position={[0, 1.4, 0]} castShadow geometry={sekali('kap kamar', () => new THREE.CylinderGeometry(0.34, 0.66, 0.8, 28, 1, true))} material={bahan(g.kap, 0.8, { side: THREE.DoubleSide, emissive: '#ffae52', emissiveIntensity: 0.12 + 0.8 * meja })} />
          {meja > 0 && <Pendar c="#ffb65c" s={4.4} o={0.55} position={[0, 1.4, 0.4]} />}
        </group>
      </group>
      {[[8.6, 0.06, g.karpet[0]], [8, 0.07, g.karpet[1]], [7.4, 0.08, g.karpet[2]]].map(([w, h, c], i) => <Kotak key={w} s={[w, h, 3.4 - i * 0.5]} c={c} r={0.02} position={[-1.2, h / 2, 1.1]} />)}
      {nek ? (
        <>
          <Gambar s={[2.3, 3]} peta={batik('#6a3f2a', '#f0c98a')} bingkai="#8a4f35" position={[3.8, 9.4, D + 0.08]} />
          {[-1, 1].map((k) => <Kotak key={k} s={[0.42, 0.14, 1]} c="#4f9a7a" r={0.07} position={[2.75 + k * 0.28, 0.08, -0.5]} rotation={[0, k * 0.08, 0]} />)}
        </>
      ) : (
        <>
          <Gambar s={[1.6, 2.1]} peta={roket()} bingkai="#fff8ea" position={[2.6, 9.3, D + 0.06]} rotation={[0, 0, 0.03]} /><Gambar s={[1.5, 2]} peta={bola()} bingkai="#fff8ea" position={[4.6, 9.5, D + 0.06]} rotation={[0, 0, -0.04]} />
          <Kotak s={[2.7, 0.14, 0.8]} c={KAYU} r={0.05} position={[-5.6, 6.9, D + 0.45]} />{BUKU.map(([c, h], i) => <Kotak key={c} s={[0.26, h, 0.6]} c={c} r={0.03} position={[-6.6 + i * 0.3, 6.97 + h / 2, D + 0.45]} rotation={[0, 0, i === 5 ? -0.16 : 0]} />)}
          <Bola r={0.36} c="#c9925e" position={[-4.75, 7.3, D + 0.45]} /><Bola r={0.26} c="#c9925e" position={[-4.75, 7.82, D + 0.5]} />{[-0.18, 0.18].map((x) => <Bola key={x} r={0.1} c="#a8743f" position={[-4.75 + x, 8.03, D + 0.5]} />)}
          <Bola r={0.5} c="#ff8a3c" position={[2.75, 0.5, -0.9]} /><Cincin r={0.5} tebal={0.035} c="#fff1dc" position={[2.75, 0.5, -0.9]} rotation={[0.5, 0.6, 0]} />
          {[['#d8433a', 6.2, 0.35, -1.9], ['#4f8fc0', 6.95, 0.35, -1.7], ['#f0b545', 6.55, 1.02, -1.8]].map(([c, x, y, z]) => <Kotak key={c} s={[0.68, 0.68, 0.68]} c={c} r={0.08} position={[x, y, z]} rotation={[0, x, 0]} />)}
        </>
      )}
    </group>
  );
});

const bilah = [0, 1, 2].map((i) => { const a = (i * Math.PI * 2) / 3; return { p: [0.5 * Math.cos(a), 0.5 * Math.sin(a), 0], r: [0.35, 0, a], s: [0.52, 0.3, 0.05] }; });
const jeruji = Array.from({ length: 12 }, (_, i) => ({ p: [0, 0, 0.3], r: [0, 0, (i * Math.PI) / 12] }));
const KipasAngin = ({ t, ...p }) => (
  <group {...p}>
    <Tabung ra={0.75} rb={0.85} h={0.18} c="#4f8f9a" position={[0, 0.09, 0]} /><Tabung ra={0.09} h={4.1} {...LOGAM} position={[0, 2.1, 0]} />
    <group position={[0, 4.6, 0]} rotation={[0, 0.35 * Math.sin(t * 0.7), 0]}>
      <Tabung ra={0.3} h={0.75} c="#4f8f9a" position={[0, 0, -0.35]} rotation={rebah} />
      <group rotation={[0, 0, -t * 21]}><Banyak daftar={bilah} geo={sekali('bilah kipas', () => new THREE.SphereGeometry(1, 14, 10))} c="#a9d9e4" kasar={0.4} /></group>
      <Banyak daftar={jeruji} geo={sekali('jeruji kipas', () => new THREE.CylinderGeometry(0.018, 0.018, 2.2, 5))} {...LOGAM} />
      {[1.1, 0.7].map((r) => <Cincin key={r} r={r} tebal={0.035} {...LOGAM} position={[0, 0, 0.3]} />)}<Tabung ra={0.2} h={0.1} c="#4f8f9a" position={[0, 0, 0.34]} rotation={rebah} />
    </group>
  </group>
);

export const buatKamar = (rumah) => {
  const Depan = memo(() => <PintuDalam z={D} warna={RUMAH[rumah].dalam.warnaPintu} />);
  const Belakang = ({ t, suasana }) => (
    <group>
      <Isi rumah={rumah} suasana={suasana} /><Depan /><LampuRuang t={t} suasana={suasana} c={RUMAH[rumah].dalam.tirai[0]} />
      {rumah === 'nek-ipah' ? <PotTanaman t={t} position={[-7.6, 0, 0.6]} s={1.4} /> : <KipasAngin t={t} position={[-7.2, 0, -1.7]} rotation={[0, 0.5, 0]} />}
    </group>
  );
  return { Belakang, Depan, Cahaya, SUASANA };
};
