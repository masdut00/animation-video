import React, { memo } from 'react';
import { Banyak, Batang, Bola, Kotak, LampuTudung, Pohon, PotTanaman, Tabung, sekali } from '../../../engines/animation/src/stage/parts.jsx';
import * as THREE from 'three';
import { CahayaLuar, KabelTiang, Langit, MejaWarung, Pagar, PohonPisang, RumahNek, Rumput, SUASANA, Semak, Tanah, TiangLampu, Warung, kuatLampu, teksturTanah } from '../kampung.jsx';

export { SUASANA };
export const Cahaya = (p) => <CahayaLuar {...p} lampu={[-1.5, 13, 9]} arah={[0.4, 0, -1.4]} teduh={[0.4, 6.4, 2.6]} teras={[[0.4, 7.6, -1.6], [0.2, 7, -4.2], [12, 6, -9]]} />;

const botol = [0, 1, 2, 3, 4, 5].map((i) => ({ p: [-0.62 + (i % 3) * 0.62, 0.5, i < 3 ? -0.3 : 0.3] }));
const leher = botol.map(({ p: [x, y, z] }) => ({ p: [x, y + 0.62, z] }));
const Sekitar = memo(({ nyala }) => (
  <group>
    <Tanah peta={teksturTanah()} />
    <Rumput daftar={[[-7.6, 1.6], [-9.8, -0.4], [-7, -3.8], [7, -3.6], [11.6, 1.2], [11, -2.6], [-10.5, 3.4], [12.4, 4.6], [-8.4, 6]]} />
    <Kotak s={[60, 0.1, 9]} c="#7fae62" r={0.04} position={[0, 0, -12]} />
    <Warung nyala={nyala} />
    <RumahNek position={[16.5, 0, -15]} rotation={[0, -0.5, 0]} nyala={nyala} />
    <Pohon position={[-10.5, 0, -8]} s={1.75} /><PohonPisang position={[8.6, 0, -6.8]} s={1.2} /><Semak position={[11.6, 0, -5.4]} s={1.1} /><Semak position={[-8.2, 0, -5]} s={0.9} />
    <Pohon position={[3, 0, -26]} s={2.4} /><Pohon position={[-14, 0, -24]} s={2.2} />
    <Pagar w={8} position={[-12, 0, -2.6]} />
    <KabelTiang a={[-7.4, -3.4]} b={[14, -10]} /><KabelTiang a={[-7.4, -3.4]} b={[-16, -30]} />
    {/* bangku panjang: dudukan 1.4 */}
    <group position={[8.6, 0, -0.55]}>
      <Kotak s={[3.9, 0.2, 1.3]} c="#b9764a" r={0.07} position={[0, 1.3, 0]} />{[-1.6, 1.6].flatMap((x) => [-0.45, 0.45].map((z) => <Batang key={`${x}${z}`} a={[x * 1.05, 0, z * 1.1]} b={[x, 1.25, z]} r={0.1} c="#8a5a3a" />))}<Batang a={[-1.6, 0.5, 0]} b={[1.6, 0.5, 0]} r={0.07} c="#8a5a3a" />
    </group>
    {/* krat botol dan karung beras */}
    <group position={[4.3, 0.1, -4.7]}>
      <Kotak s={[1.9, 1, 1.25]} c="#d8433a" r={0.07} position={[0, 0.5, 0]} /><Kotak s={[1.5, 0.3, 0.06]} c="#a72f2c" r={0.03} position={[0, 0.6, 0.63]} />
      <group position={[0, 0.45, 0]}><Banyak daftar={botol} geo={sekali('botol', () => new THREE.CylinderGeometry(0.22, 0.22, 0.9, 12))} c="#8a4a26" kasar={0.2} /><Banyak daftar={leher} geo={sekali('leher botol', () => new THREE.CylinderGeometry(0.08, 0.18, 0.4, 12))} c="#8a4a26" kasar={0.2} /></group>
    </group>
    {[[-6.8, 0.75, -2.4, 0], [-8.4, 0.75, -2.8, 0.4]].map(([x, y, z, a]) => <group key={x} position={[x, 0, z]} rotation={[0, a, 0]}><Bola r={0.8} c="#e9dcc0" position={[0, y, 0]} scale={[0.95, 1, 0.75]} /><Tabung ra={0.32} rb={0.18} h={0.34} c="#e9dcc0" position={[0, 1.62, 0]} /><Tabung ra={0.21} h={0.1} c="#c9674a" position={[0, 1.5, 0]} /></group>)}
  </group>
));

export const Depan = MejaWarung;

export const Belakang = ({ t, suasana }) => {
  const s = SUASANA[suasana];
  return (
    <group>
      <Langit suasana={suasana} /><Sekitar nyala={s.jendela} />
      <TiangLampu t={t} suasana={suasana} position={[-7.4, 0, -3.4]} ke={-1} kerucut={0} />
      <LampuTudung position={[2.2, 7.7, -0.9]} kerucut={0} kuat={kuatLampu(suasana, t)} c="#4f9a7a" />
      <PotTanaman t={t} position={[6.8, 0, -2.7]} s={1.1} /><PotTanaman t={t} k={3} position={[-9.4, 0, 0.6]} s={1.2} />
    </group>
  );
};
