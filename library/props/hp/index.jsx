import React from 'react';
import { Kotak, Tabung, tekstur } from '../../../engines/animation/src/stage/parts.jsx';

const layar = () => tekstur('layar hp', 256, 512, (g) => {
  const r = g.createLinearGradient(0, 0, 256, 512);
  r.addColorStop(0, '#3f7fd6'); r.addColorStop(1, '#9a5fd0');
  g.fillStyle = r; g.fillRect(0, 0, 256, 512);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.roundRect(28, 60, 200, 92, 18); g.fill();
  g.fillStyle = '#5b6b8c'; g.fillRect(48, 84, 120, 12); g.fillRect(48, 112, 154, 12);
  ['#ffcf5a', '#ff7f6b', '#6fd39a', '#7fd0e8', '#fff1dc', '#ff9ac2'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.roundRect(34 + (i % 3) * 68, 300 + Math.floor(i / 3) * 78, 52, 52, 14); g.fill(); });
});
export const Benda = () => (
  <group rotation={[0, 0.25, 0]}>
    <Kotak s={[0.62, 0.09, 1.2]} c="#2a2836" r={0.04} kasar={0.4} position={[0, 0.05, 0]} />
    <mesh position={[0, 0.098, 0.01]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.54, 1.04]} /><meshBasicMaterial map={layar()} toneMapped={false} /></mesh>
    <Tabung ra={0.025} h={0.01} c="#8d93a3" position={[0, 0.098, -0.55]} />
  </group>
);

export const Tangan = ({ cat }) => (
  <g transform="rotate(8)" stroke="#1d1a2b" strokeLinejoin="round">
    <rect x="-29" y="-82" width="58" height="98" rx="11" fill={cat('#3a3850')} strokeWidth="8" />
    <rect x="-20" y="-71" width="40" height="66" rx="4" fill="#7fa8ff" strokeWidth="3" />
    <path d="M-12 -58H12M-12 -46H4" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
  </g>
);
