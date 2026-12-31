import React from 'react';
import * as THREE from 'three';
import { clamp, lerp } from '../../../engines/animation/src/motion.js';
import { Batang, Kotak, bahan, sekali } from '../../../engines/animation/src/stage/parts.jsx';

const CAT = ['#d8433a', '#fff1dc'];
// Tertutup dan rebah di lantai
export const Benda = () => (
  <group rotation={[0, 0.5, 0]} position={[0, 0.13, 0]}>
    {CAT.map((c, i) => <mesh key={c} geometry={sekali(`payung ${i}`, () => new THREE.ConeGeometry(0.13 + i * 0.002, 0.78, 8, 1, false, i * 0.4).rotateZ(Math.PI / 2))} material={bahan(c)} position={[-0.12, 0, 0]} rotation={[i * 0.4, 0, 0]} castShadow />)}
    <Kotak s={[0.07, 0.24, 0.24]} c="#a72f2c" r={0.03} position={[0.0, 0, 0]} />
    <Batang a={[0.2, 0, 0]} b={[0.6, 0, 0]} r={0.025} c="#8a5a3a" />
    <Batang a={[0.6, 0, 0]} b={[0.66, 0, 0.1]} r={0.035} c="#6b3f2f" /><Batang a={[0.66, 0, 0.1]} b={[0.58, 0, 0.17]} r={0.035} c="#6b3f2f" />
  </group>
);

// Terbuka hanya saat kepalan diangkat ke samping badan; di pinggang tetap kuncup, supaya tidak menutupi wajah.
export const Tangan = ({ cat, pose }) => {
  const [x, y] = pose[pose.hadap > 0 ? 'tanganR' : 'tanganL'], buka = clamp(Math.min((-45 - y) / 40, (Math.abs(x) - 85) / 35));
  const lebar = lerp(16, 290, buka), tinggi = lerp(150, 118, buka), sudut = lerp(180, 0, buka), panjang = lerp(60, 465, buka);
  return (
    <g transform={`rotate(${sudut})`} stroke="#1d1a2b" strokeLinejoin="round" strokeLinecap="round">
      <path d={`M0 ${lerp(34, 46, buka)}V${-panjang}`} fill="none" strokeWidth="15" /><path d={`M0 ${lerp(34, 46, buka)}V${-panjang}`} fill="none" stroke={cat('#a8734a')} strokeWidth="6" />
      <g transform={`translate(0 ${-panjang})`} strokeWidth="8">
        <path d={`M${-lebar} 0C${-lebar * 0.92} ${-tinggi * 0.9} ${-lebar * 0.4} ${-tinggi} 0 ${-tinggi}S${lebar * 0.92} ${-tinggi * 0.9} ${lebar} 0Q${lebar * 0.8} -20 ${lebar * 0.6} 0Q${lebar * 0.4} -20 ${lebar * 0.2} 0Q0 -20 ${-lebar * 0.2} 0Q${-lebar * 0.4} -20 ${-lebar * 0.6} 0Q${-lebar * 0.8} -20 ${-lebar} 0Z`} fill={cat(CAT[0])} />
        {[-1, 1].map((s) => <path key={s} d={`M${s * lebar * 0.6} 0C${s * lebar * 0.55} ${-tinggi * 0.6} ${s * lebar * 0.25} ${-tinggi * 0.95} 0 ${-tinggi}C${s * lebar * 0.1} ${-tinggi * 0.7} ${s * lebar * 0.2} ${-tinggi * 0.4} ${s * lebar * 0.2} 0Q${s * lebar * 0.4} -20 ${s * lebar * 0.6} 0Z`} fill={cat(CAT[1])} strokeWidth="5" />)}
        <path d={`M0 ${-tinggi}v-16`} strokeWidth="9" />
      </g>
    </g>
  );
};
