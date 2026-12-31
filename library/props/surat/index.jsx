import React from 'react';
import * as THREE from 'three';
import { Bola, acak, sekali, tekstur } from '../../../engines/animation/src/stage/parts.jsx';

const tulisan = (bagian) => tekstur(`surat ${bagian}`, 512, 300, (g, w, h) => {
  g.fillStyle = '#fbf1d8';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#3b3a5c';
  g.lineWidth = 7;
  g.lineCap = 'round';
  for (let r = 0; r < (bagian ? 3 : 4); r++) {
    const y = 66 + r * 58, akhir = w - 60 - acak(r + bagian * 9) * 150;
    g.beginPath();
    for (let x = 56; x < akhir; x += 5) {
      // jeda antar kata
      if (Math.sin(x * 0.045 + r * 2 + bagian) > 0.93) { g.moveTo(x + 5, y); continue; }
      g.lineTo(x, y + 9 * Math.sin(x * 0.42 + r) * (0.5 + acak(x + r)));
    }
    g.stroke();
  }
});
const lembar = () => sekali('lembar surat', () => new THREE.BoxGeometry(1.06, 0.02, 0.62));
const Lembar = ({ bagian, ...p }) => (
  <group {...p}>
    <mesh geometry={lembar()} castShadow receiveShadow><meshStandardMaterial map={tulisan(bagian)} roughness={0.9} /></mesh>
  </group>
);

// Dua bagian yang masih menyimpan bekas lipatan
export const Benda = () => (
  <group>
    <group position={[0, 0.03, 0]} rotation={[0.16, 0, 0]}><Lembar bagian={0} position={[0, 0, -0.31]} /></group>
    <group position={[0, 0.03, 0]} rotation={[-0.12, 0, 0]}><Lembar bagian={1} position={[0, 0, 0.31]} /></group>
    <Bola r={0.075} c="#c8323c" kasar={0.45} position={[0.36, 0.08, 0.47]} scale={[1, 0.35, 1]} />
  </group>
);

export const Tangan = ({ cat }) => (
  <g transform="rotate(8)" stroke="#1d1a2b" strokeLinejoin="round" strokeLinecap="round">
    <path d="M-36 -78L34 -82L38 -30L36 14H-34L-38 -30Z" fill={cat('#fbf1d8')} strokeWidth="8" />
    <path d="M-38 -30H38" strokeWidth="4" opacity=".35" />
    <path d="M-22 -62H20M-22 -46H12M-20 -14H22" fill="none" stroke={cat('#3b3a5c')} strokeWidth="5" />
  </g>
);
