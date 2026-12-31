import React, { useId } from 'react';
import { Cincin, Kotak, Tabung } from '../../../engines/animation/src/stage/parts.jsx';

const KUNING = '#f2b632', miring = [0, 0, Math.PI / 2];
export const Benda = () => (
  <group position={[0, 0.2, 0]}>
    <Tabung ra={0.13} h={0.68} c={KUNING} kasar={0.45} position={[-0.2, -0.03, 0]} rotation={miring} />
    {[-0.42, -0.3, -0.18].map((x) => <Cincin key={x} r={0.13} tebal={0.02} c="#c98a1c" position={[x, -0.03, 0]} rotation={[0, Math.PI / 2, 0]} />)}
    <Tabung ra={0.2} rb={0.13} h={0.26} c="#2a2836" position={[0.27, 0, 0]} rotation={[0, 0, -Math.PI / 2]} />
    <Tabung ra={0.17} h={0.04} c="#fff6dc" kasar={0.2} mat={{ emissive: '#ffe9a8', emissiveIntensity: 0.5 }} position={[0.4, 0, 0]} rotation={miring} />
    <Kotak s={[0.14, 0.05, 0.08]} c="#d8433a" r={0.02} position={[-0.05, 0.11, 0]} />
  </group>
);

export const Tangan = ({ cat, pose }) => {
  const id = useId();
  return (
    <g transform={`scale(${pose.hadap > 0 ? 1 : -1} 1) rotate(-8)`} stroke="#1d1a2b" strokeWidth="7" strokeLinejoin="round">
      <defs><linearGradient id={id}><stop offset="0" stopColor="#fff3b0" stopOpacity=".75" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></linearGradient></defs>
      <path d="M62 -16L390 -104V104L62 16Z" fill={`url(#${id})`} stroke="none" />
      <rect x="-40" y="-12" width="74" height="24" rx="6" fill={cat(KUNING)} />
      <path d="M32 -12L58 -21V21L32 12Z" fill={cat('#3a3850')} />
      <path d="M61 -17V17" stroke="#fff6dc" />
    </g>
  );
};
