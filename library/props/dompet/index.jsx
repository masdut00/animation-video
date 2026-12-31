import React, { useMemo } from 'react';
import { Banyak, Kotak, Tabung, sekali } from '../../../engines/animation/src/stage/parts.jsx';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const Benda = () => {
  const jahitan = useMemo(() => [
    ...Array.from({ length: 13 }, (_, i) => ({ p: [-2.1 + i * 0.35, 0.86, 1.36] })),
    ...[-1, 1].flatMap((k) => Array.from({ length: 8 }, (_, i) => ({ p: [k * 2.28, 0.86, -1.2 + i * 0.35], r: [0, Math.PI / 2, 0] }))),
  ], []);
  return (
    <group scale={0.24}>
      <Kotak s={[5, 0.6, 3.3]} c="#8d4c2d" r={0.26} position={[0, 0.3, 0]} />
      <Kotak s={[4.5, 0.2, 2.9]} c="#6fae7a" r={0.04} position={[0.1, 0.6, 0.12]} rotation={[0, 0.02, 0]} />
      <Kotak s={[5, 0.26, 3.1]} c="#b2683d" r={0.12} position={[0, 0.72, 0]} />
      <Banyak daftar={jahitan} geo={sekali('jahitan', () => new RoundedBoxGeometry(0.22, 0.05, 0.06, 2, 0.02))} c="#ffd9a0" />
      <Tabung ra={0.26} h={0.14} c="#ffcf5a" kasar={0.25} mat={{ metalness: 0.6 }} position={[0, 0.9, 1.05]} />
    </group>
  );
};

export const Tangan = ({ cat }) => (
  <g transform="rotate(-6)" stroke="#1d1a2b" strokeWidth="8" strokeLinejoin="round">
    <rect x="-46" y="-58" width="92" height="60" rx="11" fill={cat('#8d4c2d')} />
    <path d="M-46 -50Q-46 -58 -36 -58H36Q46 -58 46 -50V-24H-46Z" fill={cat('#b2683d')} />
    <circle cy="-24" r="7" fill={cat('#ffcf5a')} strokeWidth="5" />
  </g>
);
