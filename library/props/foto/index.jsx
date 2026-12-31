import React from 'react';
import { Kotak, tekstur } from '../../../engines/animation/src/stage/parts.jsx';

const gambar = () => tekstur('foto keluarga', 400, 300, (g) => {
  g.fillStyle = '#a9cfe0'; g.fillRect(0, 0, 400, 300);
  g.fillStyle = '#8fc49a'; g.beginPath(); g.ellipse(200, 330, 300, 120, 0, 0, 7); g.fill();
  g.lineWidth = 7; g.strokeStyle = '#1d1a2b';
  const bulat = (c, x, y, rx, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.stroke(); };
  [[86, 132, 46, '#4f6f9c', '#2f2c40'], [314, 138, 45, '#d9777f', '#7b4f8f'], [162, 184, 38, '#ffb52e', '#5b2f22'], [240, 190, 36, '#6fae7a', '#2f2c40']].forEach(([x, y, r, baju, rambut]) => {
    bulat(baju, x, y + r * 1.75, r, r); bulat(rambut, x, y - 6, r * 1.06, r * 1.04); bulat('#f3d3b0', x, y + 5, r * 0.88, r * 0.8);
    g.fillStyle = '#1d1a2b'; [-1, 1].forEach((s) => { g.beginPath(); g.arc(x + s * r * 0.32, y + 2, 4.5, 0, 7); g.fill(); });
    g.beginPath(); g.arc(x, y + 9, r * 0.32, 0.3, 2.84); g.stroke();
  });
});
export const Benda = () => (
  <group>
    <Kotak s={[1.24, 0.1, 0.98]} c="#8a4f35" r={0.04} position={[0, 0.05, 0]} /><Kotak s={[1.08, 0.04, 0.82]} c="#ffcf5a" r={0.01} position={[0, 0.095, 0]} />
    <mesh position={[0, 0.118, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1, 0.74]} /><meshStandardMaterial map={gambar()} roughness={0.45} /></mesh>
  </group>
);

export const Tangan = ({ cat }) => (
  <g transform="rotate(-5)" stroke="#1d1a2b" strokeWidth="7" strokeLinejoin="round">
    <rect x="-54" y="-76" width="108" height="84" rx="6" fill={cat('#8a4f35')} /><rect x="-42" y="-64" width="84" height="60" fill={cat('#a9cfe0')} strokeWidth="4" />
    {[[-18, '#4f6f9c'], [18, '#d9777f']].map(([x, c]) => <g key={x} strokeWidth="4"><path d={`M${x - 16} -4Q${x} -30 ${x + 16} -4Z`} fill={cat(c)} /><circle cx={x} cy="-34" r="13" fill={cat('#f3d3b0')} /></g>)}
  </g>
);
