import React from 'react';
import { Batang, Cincin, Kotak, Tabung } from '../../../engines/animation/src/stage/parts.jsx';

const TEH = '#b9601f';
export const Benda = () => (
  <group>
    <Tabung ra={0.44} rb={0.3} h={0.06} sisi={28} c="#fff4e0" kasar={0.3} position={[0, 0.03, 0]} />
    <Tabung ra={0.22} rb={0.17} h={0.52} sisi={24} c={TEH} kasar={0.15} position={[0, 0.34, 0]} />
    <Tabung ra={0.255} rb={0.2} h={0.68} sisi={24} c="#eaf6ff" kasar={0.1} mat={{ transparent: true, opacity: 0.32, depthWrite: false }} position={[0, 0.41, 0]} castShadow={false} />
    <Cincin r={0.25} tebal={0.014} c="#ffffff" position={[0, 0.75, 0]} rotation={[Math.PI / 2, 0, 0]} />
    <Kotak s={[0.13, 0.13, 0.13]} c="#e6f5ff" kasar={0.15} r={0.03} position={[0.05, 0.6, 0.05]} rotation={[0.4, 0.5, 0.2]} />
    <Batang a={[-0.1, 0.12, 0]} b={[0.2, 1.0, -0.06]} r={0.02} c="#c3c8d2" />
  </group>
);

export const Tangan = ({ cat }) => (
  <g stroke="#1d1a2b" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
    <path d="M6 -40L22 -84" fill="none" strokeWidth="6" />
    <path d="M-27 -62H27L20 26H-20Z" fill={cat('#e4f3fb')} /><path d="M-24 -40H24L18 20H-18Z" fill={cat(TEH)} stroke="none" />
    <path d="M-14 -34V4" stroke="#fff" strokeWidth="5" opacity=".5" />
  </g>
);
