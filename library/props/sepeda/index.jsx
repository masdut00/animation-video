import React, { memo } from 'react';
import * as THREE from 'three';
import { Batang, Bola, Cincin, Kotak, Tabung, bahan, sekali } from '../../../engines/animation/src/stage/parts.jsx';

const RANGKA = '#24523f', LOGAM = { c: '#c3c8d2', kasar: 0.35, mat: { metalness: 0.5 } }, KULIT = '#7a4329';
const rebah = [Math.PI / 2, 0, 0];
const DEPAN = [2, 1.15, 0], BELAKANG = [-2, 1.15, 0], ENGKOL = [-0.35, 1, 0], SADEL = [-0.75, 2.25, 0], SETANG = [1.35, 2.75, 0];
const spatbor = () => sekali('spatbor sepeda', () => new THREE.TorusGeometry(1.17, 0.08, 6, 24, 2.3));
const Roda = ({ p }) => (
  <group position={p}>
    <Cincin r={1.03} tebal={0.09} c="#2a2836" /><Cincin r={0.93} tebal={0.03} {...LOGAM} />
    {Array.from({ length: 6 }, (_, i) => <Tabung key={i} ra={0.015} h={1.9} sisi={5} {...LOGAM} rotation={[0, 0, (i * Math.PI) / 6]} />)}
    <Tabung ra={0.1} h={0.36} {...LOGAM} rotation={rebah} />
  </group>
);

// Depan sepeda menghadap +x
export const Benda = memo(() => (
  <group>
    <Roda p={DEPAN} /><Roda p={BELAKANG} />
    <mesh geometry={spatbor()} material={bahan(RANGKA, 0.5)} position={DEPAN} rotation={[0, 0, 0.6]} castShadow />
    <mesh geometry={spatbor()} material={bahan(RANGKA, 0.5)} position={BELAKANG} rotation={[0, 0, 0.35]} castShadow />
    {[[ENGKOL, SADEL], [ENGKOL, [1.45, 2.3, 0]], [SADEL, [1.4, 2.5, 0]], [ENGKOL, BELAKANG], [SADEL, BELAKANG], [DEPAN, SETANG]].map(([a, b], i) => <Batang key={i} a={a} b={b} r={0.075} c={RANGKA} />)}
    <Tabung ra={0.32} h={0.08} {...LOGAM} position={[ENGKOL[0], ENGKOL[1], 0.14]} rotation={rebah} />
    {[-1, 1].map((k) => <group key={k}><Batang a={[ENGKOL[0], ENGKOL[1], k * 0.2]} b={[ENGKOL[0] + k * 0.3, ENGKOL[1] - k * 0.42, k * 0.24]} r={0.04} {...LOGAM} /><Kotak s={[0.4, 0.1, 0.28]} c="#2a2836" r={0.04} position={[ENGKOL[0] + k * 0.3, ENGKOL[1] - k * 0.42, k * 0.4]} /></group>)}
    <Kotak s={[1.9, 0.34, 0.07]} c={RANGKA} r={0.05} position={[-1.15, 1.08, 0.17]} rotation={[0, 0, -0.09]} />
    <Kotak s={[0.95, 0.24, 0.62]} c={KULIT} r={0.12} position={[-0.75, 2.4, 0]} />
    <Kotak s={[1.5, 0.07, 0.6]} {...LOGAM} r={0.03} position={[-2.1, 2.36, 0]} />
    {[-0.25, 0.25].map((z) => <Batang key={z} a={[-2.55, 2.33, z]} b={[-2, 1.15, z * 0.7]} r={0.03} {...LOGAM} />)}
    <Tabung ra={0.05} h={1.7} {...LOGAM} position={SETANG} rotation={rebah} />
    {[-1, 1].map((k) => <group key={k}><Batang a={[1.35, 2.75, k * 0.85]} b={[0.7, 2.68, k * 0.95]} r={0.05} {...LOGAM} /><Batang a={[0.95, 2.71, k * 0.91]} b={[0.55, 2.66, k * 0.97]} r={0.09} c={KULIT} /></group>)}
    <Bola r={0.26} c="#fff3cf" kasar={0.25} mat={{ emissive: '#ffe9a8', emissiveIntensity: 0.3 }} position={[1.72, 2.42, 0]} />
    <Tabung ra={0.1} rb={0.12} h={0.12} {...LOGAM} position={[1.3, 2.86, 0.4]} />
    <Batang a={[-0.5, 1, -0.15]} b={[-0.7, 0.04, -0.7]} r={0.045} {...LOGAM} />
  </group>
));
