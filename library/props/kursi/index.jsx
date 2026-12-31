import React, { memo } from 'react';
import { Batang, Kotak } from '../../../engines/animation/src/stage/parts.jsx';

const HIJAU = '#3fa06a', TUA = '#2f8455';
export const Benda = memo(() => (
  <group>
    <Kotak s={[2.1, 0.22, 2]} c={HIJAU} kasar={0.45} r={0.1} position={[0, 1.29, 0]} />
    <Kotak s={[2.14, 0.3, 0.12]} c={TUA} kasar={0.45} r={0.05} position={[0, 1.12, 0.92]} />
    {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Batang key={`${x}${z}`} a={[x * 1.05, 0, z * 1]} b={[x * 0.88, 1.25, z * 0.82]} r={0.11} c={TUA} />))}
    <group position={[0, 1.35, -0.9]} rotation={[-0.14, 0, 0]}>
      {[-0.9, 0.9].map((x) => <Kotak key={x} s={[0.24, 2.2, 0.16]} c={HIJAU} kasar={0.45} r={0.07} position={[x, 1.05, 0]} />)}
      {[-0.45, 0, 0.45].map((x) => <Kotak key={x} s={[0.22, 1.7, 0.1]} c={HIJAU} kasar={0.45} r={0.05} position={[x, 1.1, 0]} />)}
      <Kotak s={[2.04, 0.42, 0.18]} c={HIJAU} kasar={0.45} r={0.09} position={[0, 2.1, 0]} />
    </group>
  </group>
));
