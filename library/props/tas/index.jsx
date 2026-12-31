import React from 'react';
import { Batang, Bola, Cincin, Kotak } from '../../../engines/animation/src/stage/parts.jsx';

const BIRU = '#3f6fb5', TUA = '#2d5190';
export const Benda = () => (
  <group>
    <Kotak s={[1.15, 1.35, 0.62]} c={BIRU} r={0.24} position={[0, 0.69, 0]} />
    <Kotak s={[0.88, 0.62, 0.24]} c={TUA} r={0.11} position={[0, 0.42, 0.36]} />
    <Kotak s={[0.8, 0.05, 0.05]} c="#ffcf5a" r={0.02} position={[0, 0.66, 0.47]} /><Kotak s={[0.94, 0.05, 0.05]} c="#ffcf5a" r={0.02} position={[0, 1.02, 0.3]} />
    <Kotak s={[0.06, 0.16, 0.05]} c="#fff1dc" r={0.02} position={[0.3, 0.58, 0.5]} />
    <Cincin r={0.15} tebal={0.04} c={TUA} position={[0, 1.38, 0]} />
    {[-1, 1].map((k) => <Batang key={k} a={[k * 0.36, 1.2, -0.3]} b={[k * 0.44, 0.15, -0.36]} r={0.06} c={TUA} />)}
    <Bola r={0.1} halus={12} c="#ff7f6b" position={[0.42, 0.98, 0.36]} />
  </group>
);

export const Tangan = ({ cat }) => (
  <g stroke="#1d1a2b" strokeWidth="8" strokeLinejoin="round">
    <path d="M-20 34Q-22 -4 0 -4T20 34" fill="none" strokeWidth="16" /><path d="M-20 34Q-22 -4 0 -4T20 34" fill="none" stroke={cat(TUA)} strokeWidth="5" />
    <path d="M-52 60Q-52 28 -22 28H22Q52 28 52 60V122Q52 138 36 138H-36Q-52 138 -52 122Z" fill={cat(BIRU)} />
    <rect x="-36" y="86" width="72" height="40" rx="9" fill={cat(TUA)} strokeWidth="6" />
    <path d="M-38 62H38" stroke={cat('#ffcf5a')} strokeWidth="6" />
  </g>
);
