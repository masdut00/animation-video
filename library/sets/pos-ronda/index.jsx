import React, { memo } from 'react';
import { Banyak, Batang, Bola, Cincin, Kotak, Pohon, PotTanaman, Tabung, sekali, tekstur } from '../../../engines/animation/src/stage/parts.jsx';
import * as THREE from 'three';
import { CahayaLuar, KabelTiang, Langit, Pagar, PohonPisang, PosRonda, RumahNek, Rumput, SUASANA, Semak, Tanah, TiangLampu, Warung, teksturTanah } from '../kampung.jsx';

export { SUASANA };
export const Cahaya = (p) => <CahayaLuar {...p} lampu={[2.6, 13, 8]} arah={[-0.6, 0, -1.4]} teduh={[-1.6, 6, 1.8]} teras={[[-1.65, 6.6, -1.6], [13, 6, -10], [-13, 6, -11]]} />;

const papanCatur = () => tekstur('papan catur', 256, 256, (g) => {
  g.fillStyle = '#8a4f35'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = (r + c) % 2 ? '#6b3f2f' : '#f3dcae'; g.fillRect(12 + c * 29, 12 + r * 29, 29, 29); }
});
const bidak = (n) => [0, 1, 2, 3, 4, 5].map((i) => ({ p: [-0.45 + ((i * 3 + n) % 8) * 0.13, 0.13, (n ? 0.32 : -0.32) - (n ? 1 : -1) * 0.14 * (i % 3)] }));
const Sekitar = memo(({ nyala }) => (
  <group>
    <Tanah peta={teksturTanah()} />
    <Kotak s={[60, 0.08, 6]} c="#7d7a88" r={0.03} position={[0, 0, -10.6]} />{[-1, 1].map((k) => <Kotak key={k} s={[60, 0.16, 0.4]} c="#b7b0b8" r={0.04} position={[0, 0.03, -10.6 + k * 3.1]} />)}
    <Kotak s={[70, 0.14, 30]} c="#7fae62" r={0.05} position={[0, 0, -29]} /><Rumput daftar={[[-7.4, 0.8], [-8.2, -2.6], [3.6, -4.8], [5, -5.6], [10.9, 0.8], [-9.8, 2.6], [11.6, 3.8], [7.4, -5], [-7, -6]]} />
    <PosRonda nyala={nyala} position={[-1.65, 0, 0]} />
    <Warung nyala={nyala} position={[-15, 0, -17]} rotation={[0, 0.5, 0]} /><RumahNek nyala={nyala} position={[13, 0, -18]} rotation={[0, -0.42, 0]} />
    <Pohon position={[8.6, 0, -6.8]} s={1.7} /><Pohon position={[-11, 0, -6.6]} s={1.5} /><PohonPisang position={[-8.4, 0, -4.6]} s={1.1} /><Semak position={[11.8, 0, -4.6]} /><Pohon position={[1, 0, -36]} s={2.5} />
    <Pagar w={7} position={[-12, 0, -1.6]} /><KabelTiang a={[5.4, -6.6]} b={[-16, -13.6]} /><KabelTiang a={[5.4, -6.6]} b={[18, -13]} />
    {/* papan catur, termos, dan sarung di atas bale; bidaknya jauh dari titik permukaan */}
    <group position={[-1.65, 1.46, -2.9]}>
      <Kotak s={[1.4, 0.12, 1.4]} c="#8a4f35" r={0.04} position={[0, 0.06, 0]} /><mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[1.3, 1.3]} /><meshStandardMaterial map={papanCatur()} roughness={0.6} /></mesh>
      {['#2a2836', '#fff1dc'].map((c, n) => <group key={c} position={[0, 0.08, 0]}><Banyak daftar={bidak(n)} geo={sekali('bidak', () => new THREE.CylinderGeometry(0.035, 0.055, 0.2, 10))} c={c} /></group>)}
    </group>
    <group position={[1.7, 1.44, -3.6]}><Tabung ra={0.36} h={1.3} c="#d8433a" kasar={0.35} position={[0, 0.65, 0]} /><Tabung ra={0.3} h={0.32} c="#fff1dc" position={[0, 1.44, 0]} /><Cincin r={0.3} tebal={0.05} c="#2a2836" position={[0.36, 0.75, 0]} rotation={[0, Math.PI / 2, 0]} /></group>
    <group position={[-5, 1.5, -3.4]}><Bola r={0.62} c="#4f7fa8" position={[0, 0.3, 0]} scale={[1.2, 0.55, 0.9]} /><Bola r={0.5} c="#8f5a9a" position={[0.25, 0.62, 0.1]} scale={[1.1, 0.45, 0.9]} /></group>
    {[[-3, '#6a4f8f', '#e9c46a'], [1.2, '#2f7a6a', '#f3e2c4']].map(([x, c, c2]) => <group key={x} position={[x - 1.65, 8.2, -4.7]}><Kotak s={[1.7, 2.2, 0.14]} c={c} r={0.05} position={[0, -1.1, 0]} />{[-0.5, -1.1, -1.7].map((y) => <Kotak key={y} s={[1.72, 0.12, 0.16]} c={c2} r={0.02} position={[0, y, 0]} />)}</group>)}
  </group>
));

// Tumpukan karung pasir di titik "balik-karung"
const KARUNG = [[-1.35, 0.42, 0, 0.05], [0, 0.42, 0.05, -0.06], [1.35, 0.42, 0, 0.04], [-0.7, 1.16, 0, -0.05], [0.68, 1.16, 0.04, 0.07], [-0.05, 1.88, 0, 0.03], [-1.7, 0.42, -0.9, 0.5], [1.75, 0.42, -0.85, -0.4]];
export const Depan = memo(() => (
  <group position={[8.7, 0, -1.2]}>
    {KARUNG.map(([x, y, z, a], i) => <group key={i} position={[x, y, z]} rotation={[0, a, a * 0.5]}><Kotak s={[1.42, 0.82, 0.95]} c={['#d9c39a', '#cdb487', '#e2cda6'][i % 3]} r={0.36} /><Batang a={[0.72, 0.05, 0]} b={[0.9, 0.12, 0]} r={0.12} c="#b79a68" /></group>)}
  </group>
));

export const Belakang = ({ t, suasana }) => {
  const s = SUASANA[suasana];
  return (
    <group>
      <Langit suasana={suasana} /><Sekitar nyala={s.jendela} /><Depan />
      <TiangLampu t={t} suasana={suasana} position={[5.4, 0, -6.6]} ke={-1} kerucut={0} />
      <PotTanaman t={t} position={[-7, 0, -1.6]} s={1.2} /><PotTanaman t={t} k={4} position={[3.9, 0, -3.4]} s={1} />
    </group>
  );
};
