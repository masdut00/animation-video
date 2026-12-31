import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { GRADE } from './langit.js';
import { sekali, tekstur } from './parts.jsx';

const LUMA = [0.2126, 0.7152, 0.0722];
// Satu matriks 4x5 untuk feColorMatrix: jenuh, lalu kontras di sekitar abu tengah, lalu warna. Kilat menambah terang kebiruan.
export function matriks({ jenuh, kontras, kali, tambah }, kilat = 0) {
  return kali.map((k, i) => {
    const g = k * kontras * (1 + 0.12 * kilat);
    return [...LUMA.map((l, j) => g * (l * (1 - jenuh) + (i === j ? jenuh : 0))), 0, 0.5 * k * (1 - kontras) + tambah[i] + kilat * [0.02, 0.035, 0.07][i]];
  }).map((b) => b.map((v) => +v.toFixed(5)).join(' ')).concat('0 0 0 1 0').join(' ');
}

// Chrome kadang membiarkan tokoh dari shot sebelumnya bila seluruh gambarnya kini di luar layar. Penutup tak terlihat yang
// berbeda di tiap frame membuat seluruh lapisannya digambar ulang.
export const Penyegar = () => <rect width="1080" height="1920" fillOpacity={((useCurrentFrame() % 97) + 1) * 1e-5} />;

// Warna akhir berlaku sekaligus untuk kanvas dan tokoh SVG. Pembungkusnya selalu ada supaya kanvas tidak dipasang ulang.
export const WarnaAkhir = ({ grade, kilat, children }) => {
  const id = useId(), tetap = grade === 'netral' && !kilat;
  return (
    <AbsoluteFill style={tetap ? undefined : { filter: `url("#${id}")` }}>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feColorMatrix values={matriks(GRADE[grade], kilat)} /></filter>
      </svg>
      {children}
      <AbsoluteFill style={{ background: grade === 'kenangan'
        ? 'radial-gradient(ellipse at 50% 45%, transparent 48%, rgba(255,244,222,.62) 108%)'
        : 'radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(8,10,30,.5) 100%)' }} />
    </AbsoluteFill>
  );
};

// Berkas cahaya dari jendela: beberapa bidang miring yang memudar ke arah ruangan.
const HELAI = 6;
export const BerkasJendela = ({ jendela: { x, y, z, lebar, tinggi }, warna, kuat }) => {
  // jendela di dinding belakang; berkasnya condong ke tengah ruangan
  const [dx, dy, dz] = [-4.6 * Math.sign(x), -y + tinggi * 0.2, 6];
  const geo = sekali(`berkas ${x} ${y} ${z}`, () => new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: HELAI }, (_, i) => {
      const a = x + lebar * ((i + 0.5) / HELAI - 0.5), b = [y - tinggi / 2, y + tinggi / 2];
      const [p, q, r, s] = [[a, b[0], z], [a, b[1], z], [a + dx, b[0] + dy, z + dz], [a + dx, b[1] + dy, z + dz]];
      return [...p, ...r, ...q, ...q, ...r, ...s];
    }).flat(), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: HELAI }, () => [0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0]).flat(), 2)));
  const peta = tekstur('berkas', 64, 128, (g, w, h) => {
    const d = g.createImageData(w, h);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) d.data.set([255, 255, 255, 255 * Math.min(1, v / h / 0.18) * (1 - v / h) ** 1.6 * Math.sin((Math.PI * (u + 0.5)) / w) ** 0.7], (v * w + u) * 4);
    g.putImageData(d, 0, 0);
  });
  return <mesh geometry={geo}><meshBasicMaterial map={peta} color={warna} transparent opacity={kuat} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} /></mesh>;
};
