import React from 'react';
import { Cincin, Kotak, Tabung } from '../../../engines/animation/src/stage/parts.jsx';

const LOGAM = { c: '#f2c14e', kasar: 0.3, mat: { metalness: 0.45 } };
const rebah = [Math.PI / 2, 0, 0];

// Kepalan kanan menggenggam cincin; tangan kiri di pinggang.
export const GENGGAM = [[-115, 60], [0, -13]];

export const Benda = () => (
  <group>
    <Cincin r={0.17} tebal={0.025} c="#cfd3dc" kasar={0.25} mat={{ metalness: 0.6 }} position={[0, 0.06, -0.12]} rotation={rebah} />
    <group position={[0.1, 0, 0]} rotation={[0, 0.55, 0]}>
      <Cincin r={0.13} tebal={0.045} {...LOGAM} position={[0, 0.05, 0.16]} rotation={rebah} />
      <Tabung ra={0.04} h={0.46} sisi={14} {...LOGAM} position={[0, 0.05, 0.5]} rotation={rebah} />
      {[0.52, 0.64].map((z, i) => <Kotak key={z} s={[0.15 - i * 0.03, 0.06, 0.07]} r={0.015} {...LOGAM} position={[0.09, 0.05, z]} />)}
    </group>
    <group position={[-0.1, 0, 0]} rotation={[0, -0.6, 0]}>
      <Kotak s={[0.09, 0.05, 0.22]} r={0.02} c="#8e2430" position={[0, 0.06, 0.12]} />
      <Kotak s={[0.36, 0.1, 0.46]} r={0.05} c="#e2323c" kasar={0.4} position={[0, 0.06, 0.42]} />
      <Kotak s={[0.2, 0.03, 0.2]} r={0.014} c="#ffe9c9" position={[0, 0.115, 0.42]} />
    </group>
  </group>
);

export const Tangan = ({ cat }) => (
  <g stroke="#1d1a2b" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
    <g transform="rotate(20)">
      <path d="M0 14V66M0 50H12M0 62H12" fill="none" strokeWidth="17" />
      <path d="M0 14V66M0 50H12M0 62H12" fill="none" stroke={cat('#f2c14e')} strokeWidth="7" />
    </g>
    <rect x="-32" y="20" width="26" height="40" rx="7" fill={cat('#e2323c')} transform="rotate(14)" />
  </g>
);
