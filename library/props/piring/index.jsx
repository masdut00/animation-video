import React from 'react';
import { Banyak, Bola, Cincin, Tabung, acak, sekali } from '../../../engines/animation/src/stage/parts.jsx';
import * as THREE from 'three';

const nasi = Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, r = 0.03 + 0.24 * Math.sqrt(i / 46); return { p: [-0.12 + Math.cos(a) * r, 0.25 - r * r * 2.1, Math.sin(a) * r], r: [acak(i) * 3, acak(i + 9) * 3, 0] }; });
export const Benda = () => (
  <group>
    <Tabung ra={0.6} rb={0.34} h={0.09} sisi={36} c="#fff8ea" kasar={0.3} position={[0, 0.05, 0]} />
    <Cincin r={0.57} tebal={0.025} c="#4f8fc0" kasar={0.3} position={[0, 0.095, 0]} rotation={[Math.PI / 2, 0, 0]} />
    <Bola r={0.29} c="#fffdf4" position={[-0.12, 0.08, 0]} scale={[1, 0.55, 1]} />
    <Banyak daftar={nasi} geo={sekali('butir nasi', () => new THREE.CapsuleGeometry(0.014, 0.04, 3, 6))} c="#fffdf4" />
    <Bola r={0.21} c="#fff6e2" position={[0.28, 0.11, 0.12]} scale={[1, 0.16, 0.9]} /><Bola r={0.09} c="#ffb52e" kasar={0.35} position={[0.28, 0.14, 0.12]} scale={[1, 0.6, 1]} />
    <Bola r={0.1} c="#c8322a" kasar={0.35} position={[0.2, 0.12, -0.24]} scale={[1.2, 0.45, 0.8]} />
    {[0, 1, 2].map((i) => <Tabung key={i} ra={0.075} h={0.02} c="#a9d67f" position={[-0.05 + i * 0.09, 0.12 + i * 0.012, 0.36 - i * 0.03]} rotation={[0.25, 0, 0]} />)}
  </group>
);

export const Tangan = ({ cat }) => (
  <g stroke="#1d1a2b" strokeWidth="7" strokeLinejoin="round">
    <path d="M-40 -22Q-34 -52 0 -52T40 -22Z" fill={cat('#fffdf4')} /><circle cx="24" cy="-33" r="9" fill={cat('#ffb52e')} strokeWidth="4" /><path d="M-26 -36q8 -10 16 0" fill="none" stroke={cat('#c8322a')} />
    <path d="M-62 -24H62Q50 2 26 4H-26Q-50 2 -62 -24Z" fill={cat('#fff8ea')} /><path d="M-48 -13H48" stroke={cat('#4f8fc0')} strokeWidth="4" />
  </g>
);
