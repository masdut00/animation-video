import React, { memo } from 'react';
import { Bola, Cincin, Kotak, Tabung } from '../../../engines/animation/src/stage/parts.jsx';

const CAT = '#7fb0c4', GELAP = '#2a2836', KACA = '#2f4a63', LOGAM = { c: '#c9ced8', kasar: 0.3, mat: { metalness: 0.5 } };
const rebah = [Math.PI / 2, 0, 0];

// Depan mobil menghadap +x
export const Benda = memo(() => (
  <group>
    <Kotak s={[10.8, 1.9, 5]} c={CAT} kasar={0.35} r={0.5} position={[0, 2.05, 0]} />
    <Kotak s={[3.2, 0.7, 4.6]} c={CAT} kasar={0.35} r={0.34} position={[3.7, 3.05, 0]} rotation={[0, 0, -0.08]} />
    <Kotak s={[7.1, 2.7, 4.5]} c={CAT} kasar={0.35} r={0.6} position={[-1.5, 4.25, 0]} />
    <Kotak s={[0.2, 1.75, 3.9]} c={KACA} kasar={0.15} r={0.08} position={[2.06, 4.3, 0]} rotation={[0, 0, 0.12]} />
    <Kotak s={[0.2, 1.5, 3.7]} c={KACA} kasar={0.15} r={0.08} position={[-5.06, 4.5, 0]} />
    {[-1, 1].map((k) => (
      <group key={k} scale={[1, 1, k]}>
        {[[-3.75, 1.9], [-1.55, 2], [0.75, 1.9]].map(([x, w]) => <Kotak key={x} s={[w, 1.45, 0.12]} c={KACA} kasar={0.15} r={0.1} position={[x, 4.5, 2.24]} />)}
        <Kotak s={[10.4, 0.16, 0.1]} c="#f4efe2" r={0.04} position={[0, 2.1, 2.5]} />
        {[-2.65, -0.4, 1.8].map((x) => <Kotak key={x} s={[0.05, 1.7, 0.04]} c="#5d8b9e" r={0.01} position={[x, 2.1, 2.5]} />)}
        {[-1.0, 1.2].map((x) => <Kotak key={x} s={[0.55, 0.14, 0.12]} {...LOGAM} r={0.05} position={[x, 2.75, 2.52]} />)}
        {[-3.4, 3.4].map((x) => (
          <group key={x} position={[x, 1.1, 2.25]}>
            <Tabung ra={1.35} h={0.3} c="#5d8b9e" position={[0, 0.1, 0.12]} rotation={rebah} />
            <Tabung ra={1.1} h={0.75} sisi={28} c={GELAP} rotation={rebah} position={[0, 0, 0.1]} /><Tabung ra={0.62} h={0.8} {...LOGAM} rotation={rebah} position={[0, 0, 0.1]} />
            <Tabung ra={0.2} h={0.86} c={GELAP} rotation={rebah} position={[0, 0, 0.1]} />
          </group>
        ))}
        <Bola r={0.52} c="#fff6dc" kasar={0.2} mat={{ emissive: '#ffe9a8', emissiveIntensity: 0.25 }} position={[5.25, 2.45, 1.7]} scale={[0.45, 0.8, 1]} />
        <Kotak s={[0.2, 0.9, 0.5]} c="#e2453a" r={0.08} position={[-5.4, 2.5, 2]} />
        <Kotak s={[0.3, 0.5, 0.6]} c={GELAP} r={0.12} position={[2.0, 3.6, 2.7]} />
      </group>
    ))}
    <Kotak s={[0.2, 0.7, 2.3]} c={GELAP} r={0.08} position={[5.36, 2.4, 0]} />
    {[2.2, 2.4, 2.6].map((y) => <Kotak key={y} s={[0.1, 0.06, 2.1]} {...LOGAM} r={0.02} position={[5.47, y, 0]} />)}
    {[5.45, -5.45].map((x) => <Kotak key={x} s={[0.5, 0.55, 5.1]} c="#e9e4d8" r={0.2} position={[x, 1.3, 0]} />)}
    <Kotak s={[0.08, 0.42, 1.3]} c={GELAP} r={0.03} position={[5.72, 1.4, 0]} />
    {[-1.5, 1.5].map((z) => <Kotak key={z} s={[5, 0.14, 0.14]} {...LOGAM} r={0.05} position={[-1.7, 5.78, z]} />)}
    <Cincin r={0.4} tebal={0.05} c={GELAP} position={[1.4, 3.7, 1]} rotation={[0, Math.PI / 2, 0]} />
  </group>
));
