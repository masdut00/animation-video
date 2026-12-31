import React, { memo } from 'react';
import { Bola, Kotak, LampuHias, Pohon, PotTanaman, Tabung } from '../../../engines/animation/src/stage/parts.jsx';
import { CahayaLuar, KabelTiang, Langit, Pagar, Papan, PohonPisang, PosRonda, RumahNek, Rumput, SUASANA, Semak, Tanah, TiangLampu, Warung, papanTulis, teksturAspal } from '../kampung.jsx';

export { SUASANA };
export const Cahaya = (p) => <CahayaLuar {...p} lampu={[3, 12.6, 5]} arah={[0, 0, -0.6]} teras={[[-6.4, 6, -11], [6.6, 6, -15], [-3, 6, -26]]} />;

const RUMPUT = [[-6.4, 1.4], [-6.6, -4.4], [-6.3, -7], [6.4, 0.6], [6.7, -2.8], [6.3, -5.4], [-7.6, 3.6], [7.8, 4.4], [-5.9, -19], [6, -21], [-9.5, -0.2], [9.4, -1.4]];
const Jalan = memo(({ nyala }) => (
  <group>
    <Tanah peta={teksturAspal()} />
    {[-1, 1].map((s) => <group key={s}><Kotak s={[26, 0.22, 100]} c="#7fae62" r={0.06} position={[s * 18.9, 0.02, -14]} /><Kotak s={[0.5, 0.3, 100]} c="#b7b0b8" r={0.05} position={[s * 5.75, 0.05, -14]} /></group>)}
    {Array.from({ length: 11 }, (_, i) => <Kotak key={i} s={[0.24, 0.02, 1.7]} c="#d9d4c8" r={0.01} position={[0, 0.012, 6 - i * 4]} castShadow={false} />)}
    <Rumput daftar={RUMPUT} y={0.1} />
    <Warung nyala={nyala} position={[-10.4, 0, -13]} rotation={[0, 0.8, 0]} />
    <RumahNek nyala={nyala} position={[12.4, 0, -20]} rotation={[0, -0.72, 0]} />
    <PosRonda nyala={nyala} position={[-7.4, 0, -27.5]} rotation={[0, 0.45, 0]} />
    <Pagar w={7} position={[8.6, 0, -8.2]} rotation={[0, -1.25, 0]} />
    <Pohon position={[-14.5, 0, -20]} s={2} /><Pohon position={[15, 0, -5]} s={1.5} /><PohonPisang position={[9.6, 0, -3.8]} s={1.25} /><PohonPisang position={[-9.4, 0, -4.4]} s={1.1} /><Semak position={[7.7, 0, -2.4]} s={0.75} />
    <Pohon position={[9, 0, -38]} s={2.3} /><Pohon position={[-15, 0, -38]} s={2.4} />
    {/* gapura kampung dan sawah di ujung jalan */}
    <group position={[0.6, 0, -33]}>
      {[-1, 1].map((k) => <group key={k} position={[k * 6, 0, 0]}><Kotak s={[1.5, 9.4, 1.5]} c="#f3e2c4" position={[0, 4.7, 0]} /><Kotak s={[1.9, 1.4, 1.9]} c="#a3432f" position={[0, 0.7, 0]} /><Kotak s={[1.9, 0.4, 1.9]} c="#a3432f" position={[0, 9.3, 0]} /><Kotak s={[1.2, 0.7, 1.2]} c="#dd6a3f" position={[0, 9.9, 0]} /></group>)}
      <Papan s={[10.8, 1.9]} peta={papanTulis('gapura', [1000, 176], '#a3432f', [['SELAMAT DATANG', 92, 92, '#fff1dc']])} c="#f3e2c4" position={[0, 8, 0]} />
    </group>
    {[0, 1, 2, 3].map((i) => <Kotak key={i} s={[90, 0.5 + i * 0.75, 7]} c={['#a9c95a', '#8fbb52', '#b7d066', '#86b04e'][i]} r={0.08} position={[0, 0.2 + i * 0.35, -46 - i * 7]} />)}
    <KabelTiang a={[6.9, -1.4]} b={[6.9, -18]} /><KabelTiang a={[6.9, -18]} b={[-6.9, -31]} /><KabelTiang a={[6.9, -1.4]} b={[-16, -7]} />
  </group>
));

// Pagar dan semak di titik "balik-pagar"
export const Depan = memo(() => (
  <group>
    <Pagar w={4.6} h={2.7} position={[-8, 0, -0.6]} c="#e9d3ac" />
    <Semak position={[-9.3, 0, -0.2]} s={0.8} />
    <group position={[-5.5, 0, -0.75]}><Tabung ra={0.24} rb={0.28} h={3} sisi={12} c="#8a5a3a" position={[0, 1.5, 0]} /><Bola r={0.32} c="#dd6a3f" position={[0, 3.1, 0]} /></group>
  </group>
));

export const Belakang = ({ t, suasana }) => {
  const s = SUASANA[suasana];
  return (
    <group>
      <Langit suasana={suasana} /><Jalan nyala={s.jendela} /><Depan />
      <TiangLampu t={t} suasana={suasana} position={[6.9, 0, -1.4]} ke={-1} /><TiangLampu t={t} suasana={suasana} position={[6.9, 0, -18]} ke={-1} kerucut={0} /><TiangLampu t={t} suasana={suasana} position={[-6.9, 0, -31]} kerucut={0} />
      {[-14, -23].map((z) => <LampuHias key={z} a={[-6.8, 10.4, z]} b={[6.9, 10.8, z - 2]} t={t} nyala={s.hias} />)}
      <PotTanaman t={t} position={[-6.6, 0.1, -5.6]} s={1.1} /><PotTanaman t={t} k={2} position={[7.2, 0.1, -10.6]} s={1.2} />
    </group>
  );
};
