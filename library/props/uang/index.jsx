import React from 'react';
import { Kotak, tekstur } from '../../../engines/animation/src/stage/parts.jsx';

const WARNA = ['#8f6fc0', '#4f9a7a', '#c8705a'];
// Uang karangan: hanya hiasan dan angka, bukan gambar uang asli
const muka = (c) => tekstur(`uang ${c}`, 400, 190, (g) => {
  g.fillStyle = '#fbf1d8'; g.fillRect(0, 0, 400, 190);
  g.fillStyle = c; g.globalAlpha = 0.75; g.fillRect(10, 10, 380, 170); g.globalAlpha = 1;
  g.strokeStyle = '#fbf1d8'; g.lineWidth = 4;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(200, 95, 62 - i * 8, 62 - i * 8, 0, 0, 7); g.stroke(); }
  g.fillStyle = '#fbf1d8'; g.font = '700 46px sans-serif'; g.fillText('10', 28, 62); g.fillText('10', 318, 162);
});
export const Benda = () => (
  <group>
    {WARNA.map((c, i) => (
      <group key={c} position={[(i - 1) * 0.07, 0.02 + i * 0.03, (i - 1) * 0.06]} rotation={[0, (i - 1) * -0.24, 0]}>
        <Kotak s={[1.06, 0.018, 0.5]} c="#fbf1d8" r={0.008} />
        <mesh position={[0, 0.0105, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.04, 0.49]} /><meshStandardMaterial map={muka(c)} roughness={0.9} /></mesh>
      </group>
    ))}
  </group>
);

export const Tangan = ({ cat }) => (
  <g stroke="#1d1a2b" strokeWidth="6" strokeLinejoin="round">
    {WARNA.map((c, i) => (
      <g key={c} transform={`rotate(${(i - 1) * 24})`}><rect x="-20" y="-88" width="40" height="80" rx="3" fill={cat(c)} /><circle cy="-52" r="10" fill="none" stroke={cat('#fbf1d8')} strokeWidth="4" /></g>
    ))}
  </g>
);
