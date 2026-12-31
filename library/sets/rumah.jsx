import React, { memo } from 'react';
import * as THREE from 'three';
import { Bola, Kabel, Kotak, LampuTudung, Pendar, Tabung, acak, bahan, gradasi, sekali, tekstur } from '../../engines/animation/src/stage/parts.jsx';
import { SUASANA } from './ruang-tamu/index.jsx';

// Kerangka kamar di dalam rumah. Pintu, lampu, dan cahayanya sama dengan ruang tamu, jadi terasa satu rumah.
export { Cahaya, SUASANA } from './ruang-tamu/index.jsx';
const PINTU = { x: 6.1, w: 4.9, h: 9.4 }, LAMPU = [0.9, 11.6, -0.6];
export const KAYU = '#9a5f3a', LIS = '#f6e3c6';

export const Bidang = ({ s, c, peta, ...p }) => (
  <mesh receiveShadow {...p}><planeGeometry args={s} /><meshStandardMaterial map={peta} color={c} roughness={0.85} /></mesh>
);

export const ubin = (kunci, a, b, garis, ulang) => tekstur(`ubin ${kunci}`, 256, 256, (g) => {
  g.fillStyle = garis; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? a : b; g.fillRect(c * 64 + 1.5, r * 64 + 1.5, 61, 61); g.fillStyle = `rgba(60,40,30,${acak(r * 7 + c) * 0.07})`; g.fillRect(c * 64 + 1.5, r * 64 + 1.5, 61, 61); }
}, ulang);
export const papanLantai = () => tekstur('papan kamar', 512, 512, (g) => {
  for (let r = 0; r < 8; r++) {
    const geser = acak(r + 40) * 300;
    for (let c = -1; c < 2; c++) { g.fillStyle = `hsl(${24 + acak(r * 5 + c) * 5} ${40 + acak(r + c * 3) * 8}% ${46 + acak(r * 7 + c + 3) * 8}%)`; g.fillRect(c * 512 + geser, r * 64, 510, 61); }
    g.fillStyle = 'rgba(70,34,18,.5)'; g.fillRect(0, r * 64 + 61, 512, 3);
  }
}, [8, 9]);

const lubangi = (s, x, y, w, h) => {
  const p = new THREE.Path();
  p.moveTo(x, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h); p.lineTo(x, y + h); p.closePath();
  s.holes.push(p);
};
// Dinding dari x0 ke x1 dengan bukaan pintu P sampai lantai dan jendela J
export const dindingBerlubang = (x0, x1, tinggi, P, J) => sekali(`dinding ${[x0, x1, tinggi, P.x, P.w, P.h]} ${J ? [J.x, J.y, J.w, J.h] : ''}`, () => {
  const s = new THREE.Shape();
  s.moveTo(x0, -0.02); s.lineTo(P.x, -0.02); s.lineTo(P.x, P.h); s.lineTo(P.x + P.w, P.h); s.lineTo(P.x + P.w, -0.02); s.lineTo(x1, -0.02); s.lineTo(x1, tinggi); s.lineTo(x0, tinggi); s.closePath();
  if (J) lubangi(s, J.x - J.w / 2, J.y - J.h / 2, J.w, J.h);
  return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }).translate(0, 0, -0.4);
});

const JendelaDalam = ({ J, tirai, suasana }) => {
  const s = SUASANA[suasana];
  return (
    <group position={[J.x, J.y, 0]}>
      <mesh position={[0, 0, -4.8]}><planeGeometry args={[J.w + 7, J.h + 11]} /><meshBasicMaterial map={gradasi(`langit tamu ${suasana}`, s.langit)} fog={false} toneMapped={false} /></mesh>
      {s.bulan && <group position={[1.2, 1.3, -4.6]}><mesh><circleGeometry args={[0.8, 32]} /><meshBasicMaterial color={s.bulan} fog={false} toneMapped={false} /></mesh><Pendar c="#ffdf9d" s={4.5} o={0.5} /></group>}
      {[[-2.6, 2.2], [0, 1.8], [2.6, 2.3]].map(([x, r]) => <mesh key={x} position={[x, -J.h / 2 - 0.5, -4]} scale={[r, r, 0.4]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color={s.pohon} toneMapped={false} /></mesh>)}
      {[-1, 1].map((k) => <Kotak key={k} s={[0.34, J.h + 0.6, 0.5]} c={KAYU} r={0.06} position={[(k * J.w) / 2, 0, 0]} />)}
      {[-1, 0.02, 1].map((k) => <Kotak key={k} s={[J.w + 0.3, k === 0.02 ? 0.16 : 0.34, 0.46]} c={KAYU} r={0.06} position={[0, (k * J.h) / 2, 0]} />)}
      <Kotak s={[0.16, J.h, 0.4]} c={KAYU} r={0.05} />
      <Kotak s={[J.w + 1.2, 0.26, 0.9]} c={LIS} r={0.08} position={[0, -J.h / 2 - 0.28, 0.2]} />
      <Tabung ra={0.09} h={J.w + 2.6} sisi={12} c="#6b3f2f" position={[0, J.h / 2 + 0.6, 0.5]} rotation={[0, 0, Math.PI / 2]} />
      {[-1, 1].flatMap((k) => Array.from({ length: 4 }, (_, i) => <Tabung key={`${k} ${i}`} ra={0.17} rb={0.2} h={J.h + 1.1} sisi={12} c={tirai[i % 2]} position={[k * (J.w / 2 + 0.75 - i * 0.31), 0.05, 0.5]} />))}
    </group>
  );
};

// `z` = dinding belakang; `panel` = lapisan bawah dinding (bawaan: papan krem seperti ruang tamu)
export const Ruang = memo(({ suasana, gaya, z, J, lantai, garis = true, panel = true }) => {
  const kiri = PINTU.x - 0.7, kanan = PINTU.x + PINTU.w + 0.7;
  return (
    <group>
      <Bidang name="lantai" s={[60, 60]} peta={lantai} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 15]} />
      <Bidang s={[44, 26]} c={gaya.samping} rotation={[0, Math.PI / 2, 0]} position={[-9.5, 13, z + 22]} />
      <Bidang s={[44, 26]} c={gaya.samping} rotation={[0, -Math.PI / 2, 0]} position={[12, 13, z + 22]} />
      <Bidang s={[24, 44]} c={gaya.plafon} rotation={[Math.PI / 2, 0, 0]} position={[1.2, 14.5, z + 22]} />
      <group position={[0, 0, z]}>
        <mesh geometry={dindingBerlubang(-9.5, 12, 26, PINTU, J)} material={bahan(gaya.dinding)} receiveShadow />
        {garis && Array.from({ length: 9 }, (_, i) => -8.4 + i * 2.4).filter((x) => x < PINTU.x - 0.6 && Math.abs(x - J.x) > J.w / 2 + 0.4).map((x) => <Kotak key={x} s={[0.9, 9.6, 0.05]} c={gaya.garis} r={0.02} position={[x, 8.6, 0]} />)}
        {panel && [[-9.5, kiri], [kanan, 12]].map(([a, b]) => (
          <group key={a} position={[(a + b) / 2, 0, 0]}>
            <Kotak s={[b - a, 3.4, 0.16]} c={LIS} r={0.03} position={[0, 1.7, 0]} /><Kotak s={[b - a, 0.24, 0.34]} c={KAYU} r={0.06} position={[0, 3.45, 0.03]} />
            <Kotak s={[b - a, 0.5, 0.3]} c={KAYU} r={0.06} position={[0, 0.25, 0.03]} />
          </group>
        ))}
        <Kotak s={[21.5, 0.4, 0.5]} c={LIS} r={0.1} position={[1.2, 14.2, 0]} />
        <JendelaDalam J={J} tirai={gaya.tirai} suasana={suasana} />
        <Bidang s={[14, 14]} c="#c98f6a" position={[8.9, 7, -6.2]} /><Bidang s={[8, 14]} c="#b57c5c" rotation={[0, Math.PI / 2, 0]} position={[4, 7, -3.8]} /><Bidang s={[8, 14]} c="#b57c5c" rotation={[0, -Math.PI / 2, 0]} position={[12.8, 7, -3.8]} />
        <Kotak s={[2.4, 1.8, 0.2]} c="#7a4a35" r={0.06} position={[7.4, 7.6, -6]} /><Kotak s={[2, 1.4, 0.06]} c="#e9a06a" r={0.02} position={[7.4, 7.6, -5.86]} />
      </group>
    </group>
  );
});

// Kusen dan daun pintu berada di depan tokoh di balik pintu
export const PintuDalam = ({ z, warna: [c, c2] }) => (
  <group position={[PINTU.x, 0, z]}>
    {[-0.3, PINTU.w + 0.3].map((x) => <Kotak key={x} s={[0.7, PINTU.h + 0.6, 0.6]} c={KAYU} r={0.08} position={[x, PINTU.h / 2 + 0.3, 0]} />)}
    <Kotak s={[PINTU.w + 1.5, 0.7, 0.66]} c={KAYU} r={0.08} position={[PINTU.w / 2, PINTU.h + 0.3, 0]} />
    <group position={[PINTU.w, 0, 0.25]} rotation={[0, 1.95, 0]}>
      <Kotak s={[4.8, 9.2, 0.26]} c={c} r={0.06} position={[-2.4, 4.65, 0]} />
      {[[2.5, 3.2], [6.7, 3.6]].map(([y, h]) => [-1, 1].map((k) => <Kotak key={`${y}${k}`} s={[3.4, h, 0.1]} c={c2} r={0.05} position={[-2.4, y, k * 0.15]} />))}
      {[-1, 1].map((k) => <Bola key={k} r={0.2} halus={14} c="#ffcf5a" kasar={0.25} mat={{ metalness: 0.7 }} position={[-4.4, 4.5, k * 0.3]} />)}
    </group>
  </group>
);

const kedipan = (t) => (Math.sin(t * 11) * Math.sin(t * 6.1 + 2) > 0.55 ? 0.15 : 1);
export const LampuRuang = ({ t, suasana, c }) => {
  const s = SUASANA[suasana];
  return (
    <>
      <Kabel a={[LAMPU[0], 14.5, LAMPU[2]]} b={[LAMPU[0], LAMPU[1] + 0.4, LAMPU[2]]} kendur={0} />
      <LampuTudung position={LAMPU} c={c} kerucut={0} kuat={s.lampu * (s.kedip ? kedipan(t) : 1)} />
    </>
  );
};
