import React, { memo } from 'react';
import * as THREE from 'three';
import { Batang, Bola, Cincin, Kotak, Tabung, bahan, sekali } from '../../../engines/animation/src/stage/parts.jsx';

const MERAH = '#d63f34', GELAP = '#2a2836', LOGAM = { c: '#c3c8d2', kasar: 0.35, mat: { metalness: 0.5 } };
const rebah = [Math.PI / 2, 0, 0];
const Roda = ({ x }) => (
  <group position={[x, 0.95, 0]}>
    <Cincin r={0.76} tebal={0.19} c={GELAP} /><Cincin r={0.56} tebal={0.05} {...LOGAM} />
    {[0, 1, 2].map((i) => <Tabung key={i} ra={0.035} h={1.1} sisi={6} {...LOGAM} rotation={[0, 0, (i * Math.PI) / 3]} />)}
    <Tabung ra={0.17} h={0.42} {...LOGAM} rotation={rebah} />
  </group>
);

// Depan motor menghadap +x; dudukan di meta.duduk.
export const Benda = memo(() => (
  <group>
    <Roda x={1.95} /><Roda x={-1.95} />
    <mesh geometry={sekali('spatbor', () => new THREE.TorusGeometry(1.02, 0.2, 8, 20, 1.9))} material={bahan(MERAH, 0.4)} position={[1.95, 0.95, 0]} rotation={[0, 0, 0.75]} castShadow />
    <Kotak s={[2.3, 0.85, 0.8]} c={MERAH} kasar={0.4} r={0.25} position={[-0.95, 1.6, 0]} />
    <Kotak s={[1.5, 0.55, 0.62]} c={MERAH} kasar={0.4} r={0.22} position={[-2.1, 1.95, 0]} rotation={[0, 0, -0.2]} />
    {[-1, 1].map((k) => <Kotak key={k} s={[1.9, 0.2, 0.05]} c="#fff1d6" r={0.02} position={[-1.05, 1.62, k * 0.4]} rotation={[0, 0, -0.14]} />)}
    <Kotak s={[2.5, 0.36, 0.86]} c={GELAP} r={0.17} position={[-0.95, 2.12, 0]} />
    <Kotak s={[0.3, 0.24, 0.42]} c="#ff5a3c" r={0.06} mat={{ emissive: '#ff3a20', emissiveIntensity: 0.35 }} position={[-2.88, 2.0, 0]} />
    <Kotak s={[0.06, 0.4, 0.75]} c="#f4efe2" r={0.02} position={[-2.86, 1.55, 0]} rotation={[0, 0, -0.2]} />
    <Kotak s={[1.6, 0.42, 0.55]} c={MERAH} kasar={0.4} r={0.18} position={[0.55, 1.3, 0]} rotation={[0, 0, -0.05]} />
    <Kotak s={[1.05, 0.7, 0.62]} c="#7d8290" r={0.14} position={[0.05, 0.86, 0]} />
    <Kotak s={[1.7, 0.09, 1.5]} c={GELAP} r={0.04} position={[0.1, 0.62, 0]} scale={[0.14, 1, 1]} />
    <Kotak s={[0.26, 1.75, 1.6]} c={MERAH} kasar={0.4} r={0.13} position={[1.22, 1.78, 0]} rotation={[0, 0, 0.26]} />
    <Kotak s={[0.1, 1.35, 1.2]} c="#fff1d6" r={0.05} position={[1.39, 1.82, 0]} rotation={[0, 0, 0.26]} />
    {[-0.27, 0.27].map((z) => <Batang key={z} a={[1.95, 0.95, z]} b={[1.25, 2.9, z]} r={0.09} {...LOGAM} />)}
    <Kotak s={[0.62, 0.62, 0.92]} c={MERAH} kasar={0.4} r={0.24} position={[1.05, 3.02, 0]} />
    <Bola r={0.3} c="#fff6dc" kasar={0.2} mat={{ emissive: '#ffe9a8', emissiveIntensity: 0.4 }} position={[1.28, 3.02, 0]} />
    <Tabung ra={0.06} h={2.2} {...LOGAM} position={[0.9, 3.3, 0]} rotation={rebah} />
    {[-1, 1].map((k) => (
      <group key={k}>
        <Tabung ra={0.1} h={0.5} c={GELAP} position={[0.9, 3.3, k * 0.95]} rotation={rebah} />
        <Batang a={[0.92, 3.3, k * 0.62]} b={[0.9, 3.95, k * 0.92]} r={0.035} c={GELAP} />
        <Bola r={0.24} c={GELAP} position={[0.88, 4.0, k * 0.95]} scale={[0.35, 0.7, 1]} />
        <Bola r={0.1} c="#ffb03a" position={[1.15, 2.72, k * 0.52]} />
      </group>
    ))}
    <Kotak s={[0.06, 0.34, 0.8]} c="#f4efe2" r={0.02} position={[1.62, 2.3, 0]} rotation={[0, 0, 0.26]} />
    <Tabung ra={0.17} rb={0.12} h={2.2} {...LOGAM} position={[-1.35, 0.72, 0.5]} rotation={[0, 0, Math.PI / 2 - 0.08]} />
    <Batang a={[-0.5, 0.75, -0.3]} b={[-0.75, 0.05, -0.75]} r={0.05} c={GELAP} />
  </group>
));
