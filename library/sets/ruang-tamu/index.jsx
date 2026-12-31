import React, { memo, useMemo } from 'react';
import * as THREE from 'three';
import { Bola, Cincin, Kabel, Kotak, LampuTudung, Pendar, PotTanaman, Tabung, acak, bahan, berelief, gradasi, sekali, tekstur } from '../../../engines/animation/src/stage/parts.jsx';

export const SUASANA = {
  siang: {
    cahaya: { warna: '#fff1dc', kuat: 0.2 }, kabut: ['#f1dcc0', 60, 220],
    tebal: '#efe4d2',
    udara: ['#fff8ee', '#e2c3a6', 1.8], utama: [[-9, 16, 14], '#fff1da', 2.1], lampu: 0, meja: 0, lorong: 0.9,
    langit: [[0, '#4fa9e8'], [0.6, '#bfe4f7'], [1, '#e6f5fb']], pohon: '#5aa865',
  },
  malam: {
    cahaya: { warna: '#ffcf96', kuat: 0.4 }, kabut: ['#b9785a', 60, 220],
    tebal: '#a58672',
    udara: ['#ffe2c4', '#7a5448', 0.95], utama: [[4, 17, 11], '#ffd9ab', 1.45], lampu: 1, meja: 1, lorong: 0.5,
    langit: [[0, '#0b1338'], [0.7, '#27346e'], [1, '#4a4a86']], pohon: '#1c2a4c', bulan: '#fff2cc',
  },
  mencekam: {
    cahaya: { warna: '#8a8ccc', kuat: 0.6 }, kabut: ['#2c2648', 26, 110],
    tebal: '#554d80',
    udara: ['#8a8cc4', '#2a2038', 0.7], utama: [[-13, 13, 9], '#a9b2ee', 0.9], lampu: 0.55, kedip: true, meja: 0, lorong: 0.04,
    langit: [[0, '#08061a'], [0.7, '#31204f'], [1, '#6b2f4c']], pohon: '#0d0a1e', bulan: '#ffd0a8',
  },
};
const kedipan = (t) => (Math.sin(t * 11) * Math.sin(t * 6.1 + 2) > 0.55 ? 0.15 : 1);

const DINDING = -3.8;
const PINTU = { x: 6.1, w: 4.2, h: 9.4 };
const JENDELA = { x: -5.6, y: 7.9, w: 4.4, h: 4.6 };
const LAMPU = [0.9, 11.6, -0.6];
const KAYU = '#9a5f3a';

export const Cahaya = ({ t, suasana }) => {
  const s = SUASANA[suasana], [posisi, warna, kuat] = s.utama, k = s.kedip ? kedipan(t) : 1;
  return (
    <>
      <hemisphereLight args={s.udara} />
      <directionalLight position={posisi} intensity={kuat} color={warna} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-16} shadow-camera-right={16}
        shadow-camera-top={16} shadow-camera-bottom={-16} shadow-camera-far={60} shadow-bias={-0.0005} shadow-normalBias={0.04} />
      {s.lampu > 0 && <pointLight position={[LAMPU[0], LAMPU[1] - 1.2, 1.5]} color="#ffb45e" intensity={1.5 * s.lampu * k} distance={17} decay={0.4} />}
      {s.meja > 0 && <pointLight position={[5, 5, -1.8]} color="#ffa850" intensity={1.3 * s.meja} distance={8} decay={0.6} />}
      <pointLight position={[8, 7, -7]} color="#ffd9a4" intensity={s.lorong * 2} distance={9} decay={0.3} />
    </>
  );
};

const lantai = () => berelief('lantai kayu', 512, 512, (g) => {
  g.fillStyle = '#4a2415';
  g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) {
    const geser = acak(r) * 300;
    for (let c = -1; c < 2; c++) {
      g.fillStyle = `hsl(${22 + acak(r * 5 + c) * 6} ${44 + acak(r + c * 3) * 8}% ${39 + acak(r * 7 + c + 9) * 9}%)`;
      g.fillRect(c * 512 + geser, r * 64, 510, 61);
    }
    g.fillStyle = 'rgba(60,28,16,.55)';
    g.fillRect(0, r * 64 + 61, 512, 3);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(70,34,18,.16)'; g.fillRect(acak(r * 11 + i) * 400, r * 64 + 8 + i * 10, 60 + acak(i + r) * 160, 2); }
  }
}, [8, 9], 1.2);

const lubangi = (s, { x, y, w, h }) => {
  const p = new THREE.Path();
  p.moveTo(x, y); p.lineTo(x + w, y); p.lineTo(x + w, y + h); p.lineTo(x, y + h); p.closePath();
  s.holes.push(p);
};
const dinding = () => sekali('dinding ruang tamu', () => {
  const s = new THREE.Shape();
  s.moveTo(-9.5, -0.02); s.lineTo(PINTU.x, -0.02); s.lineTo(PINTU.x, PINTU.h); s.lineTo(PINTU.x + PINTU.w, PINTU.h); s.lineTo(PINTU.x + PINTU.w, -0.02);
  s.lineTo(12, -0.02); s.lineTo(12, 26); s.lineTo(-9.5, 26); s.closePath();
  lubangi(s, { x: JENDELA.x - JENDELA.w / 2, y: JENDELA.y - JENDELA.h / 2, w: JENDELA.w, h: JENDELA.h });
  return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }).translate(0, 0, DINDING - 0.4);
});

// Bidang satu sisi: dinding samping dan langit-langit hilang bila dilihat dari luar, jadi kamera bebas.
const Bidang = ({ s, c, peta, ...p }) => (
  <mesh receiveShadow {...p}><planeGeometry args={s} /><meshStandardMaterial {...peta} color={c} roughness={0.85} /></mesh>
);

const wajah = (kunci, latar, rambut, baju, bentuk) => tekstur(`foto ${kunci}`, 256, 300, (g) => {
  g.fillStyle = latar; g.fillRect(0, 0, 256, 300);
  g.lineWidth = 9; g.strokeStyle = '#1d1a2b'; g.lineJoin = g.lineCap = 'round';
  const bulat = (c, x, y, rx, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.stroke(); };
  bulat(baju, 128, 304, 80, 76);
  if (bentuk === 'kerudung') bulat(rambut, 128, 158, 96, 96);
  bulat('#f3d3b0', 128, 164, bentuk === 'kerudung' ? 66 : 80, bentuk === 'kerudung' ? 62 : 72);
  if (bentuk !== 'kerudung') {
    g.fillStyle = rambut; g.beginPath();
    g.moveTo(48, 146); g.bezierCurveTo(44, 60, 212, 60, 208, 146); g.bezierCurveTo(180, 108, 90, 104, 48, 146); g.fill(); g.stroke();
  }
  g.fillStyle = '#1d1a2b';
  [104, 152].forEach((x) => { g.beginPath(); g.arc(x, 164, 8, 0, 7); g.fill(); });
  g.beginPath(); g.arc(128, 180, 22, 0.3, 2.84); g.stroke();
});
const Foto = ({ s: [w, h], peta, ...p }) => (
  <group {...p}>
    <Kotak s={[w + 0.36, h + 0.36, 0.2]} c="#7a4a35" serat="kayu" r={0.06} />
    <mesh position={[0, 0, 0.11]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={peta} roughness={0.5} /></mesh>
  </group>
);
const JamDinding = ({ t, ...p }) => (
  <group {...p}>
    <Tabung ra={0.85} h={0.24} sisi={32} c={KAYU} rotation={[Math.PI / 2, 0, 0]} />
    <Tabung ra={0.7} h={0.26} sisi={32} c="#fff4dc" rotation={[Math.PI / 2, 0, 0]} />
    {[[0.42, 0.09, 2.2], [0.56, 0.06, t * 0.105]].map(([l, w, a]) => <group key={l} rotation={[0, 0, -a]}><Kotak s={[w, l, 0.04]} c="#2b2740" r={0.02} position={[0, l / 2, 0.17]} /></group>)}
  </group>
);

const Ruang = memo(({ suasana }) => {
  const s = SUASANA[suasana], J = JENDELA;
  return (
    <group>
      <Bidang name="lantai" s={[60, 60]} peta={lantai()} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 15]} />
      <mesh geometry={dinding()} material={bahan('#f3c48d', 0.85, { serat: 'semen' })} receiveShadow />
      {Array.from({ length: 9 }, (_, i) => -8.4 + i * 2.4).filter((x) => x < PINTU.x - 0.6 && Math.abs(x - J.x) > 2.6).map((x) => <Kotak key={x} s={[0.9, 9.6, 0.05]} c="#eab072" serat="kayu" r={0.02} position={[x, 8.6, DINDING]} />)}
      <Bidang s={[44, 26]} c="#ebb27a" rotation={[0, Math.PI / 2, 0]} position={[-9.5, 13, 18.2]} />
      <Bidang s={[44, 26]} c="#ebb27a" rotation={[0, -Math.PI / 2, 0]} position={[12, 13, 18.2]} />
      <Bidang s={[24, 44]} c="#f4dfc0" rotation={[Math.PI / 2, 0, 0]} position={[1.2, 14.5, 18.2]} />
      {[[-9.5, PINTU.x - 0.7], [PINTU.x + PINTU.w + 0.7, 12]].map(([a, b]) => (
        <group key={a} position={[(a + b) / 2, 0, DINDING]}>
          <Kotak s={[b - a, 3.4, 0.16]} c="#f6e3c6" r={0.03} position={[0, 1.7, 0]} /><Kotak s={[b - a, 0.24, 0.34]} c={KAYU} serat="kayu" r={0.06} position={[0, 3.45, 0.03]} />
          <Kotak s={[b - a, 0.5, 0.3]} c={KAYU} serat="kayu" r={0.06} position={[0, 0.25, 0.03]} />
        </group>
      ))}
      <Kotak s={[21.5, 0.4, 0.5]} c="#f6e3c6" r={0.1} position={[1.2, 14.2, DINDING]} />

      {/* jendela dan pemandangan luar */}
      <mesh position={[-8, 8, -9]}><planeGeometry args={[17, 16]} /><meshBasicMaterial map={gradasi(`langit tamu ${suasana}`, s.langit)} fog={false} toneMapped={false} /></mesh>
      {s.bulan && <group position={[J.x + 1.4, 10.4, -8.8]}><mesh><circleGeometry args={[0.8, 32]} /><meshBasicMaterial color={s.bulan} fog={false} toneMapped={false} /></mesh><Pendar c="#ffdf9d" s={4.5} o={0.5} /></group>}
      {[[-9, 5, 2.4], [-6.6, 4.4, 1.9], [-4, 5.2, 2.3]].map(([x, y, r]) => <mesh key={x} position={[x, y, -8]} scale={[r, r, 0.5]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color={s.pohon} toneMapped={false} /></mesh>)}
      <group position={[J.x, J.y, DINDING]}>
        {[-1, 1].map((k) => <Kotak key={k} s={[0.34, J.h + 0.6, 0.5]} c={KAYU} serat="kayu" r={0.06} position={[(k * J.w) / 2, 0, 0]} />)}
        {[-1, 0.02, 1].map((k) => <Kotak key={k} s={[J.w + 0.3, k === 0.02 ? 0.16 : 0.34, 0.46]} c={KAYU} serat="kayu" r={0.06} position={[0, (k * J.h) / 2, 0]} />)}
        <Kotak s={[0.16, J.h, 0.4]} c={KAYU} serat="kayu" r={0.05} />
        <Kotak s={[J.w + 1.2, 0.26, 0.9]} c="#f6e3c6" r={0.08} position={[0, -J.h / 2 - 0.28, 0.2]} />
        <Tabung ra={0.09} h={J.w + 2.6} sisi={12} c="#6b3f2f" position={[0, J.h / 2 + 0.7, 0.55]} rotation={[0, 0, Math.PI / 2]} />
        {[-1, 1].flatMap((k) => Array.from({ length: 5 }, (_, i) => <Tabung key={`${k} ${i}`} ra={0.17} rb={0.2} h={J.h + 1.6} sisi={12} c={i % 2 ? '#c9503f' : '#d9604a'} position={[k * (J.w / 2 + 0.85 - i * 0.31), -0.15, 0.55]} />))}
      </group>

      <Foto s={[1.7, 2]} peta={wajah('nenek', '#a9cfe0', '#7b4f8f', '#d9777f', 'kerudung')} position={[0.2, 9.9, DINDING + 0.1]} rotation={[0, 0, 0.02]} />
      <Foto s={[1.3, 1.5]} peta={wajah('cucu', '#f3cf9b', '#5b2f22', '#ffb52e')} position={[-1.95, 9.3, DINDING + 0.1]} rotation={[0, 0, -0.03]} />
      <Foto s={[1.3, 1.5]} peta={wajah('kakek', '#c7d9a8', '#8d8a96', '#4f6f9c')} position={[2.3, 9.4, DINDING + 0.1]} rotation={[0, 0, 0.03]} />

      {/* lorong di balik pintu */}
      <Bidang s={[14, 14]} c="#c98f6a" position={[8.9, 7, -10]} /><Bidang s={[8, 14]} c="#b57c5c" rotation={[0, Math.PI / 2, 0]} position={[4, 7, -7.6]} /><Bidang s={[8, 14]} c="#b57c5c" rotation={[0, -Math.PI / 2, 0]} position={[12.8, 7, -7.6]} />
      <Foto s={[2.2, 1.6]} peta={gradasi('lukisan', [[0, '#f7c98a'], [0.5, '#e58a5f'], [0.52, '#4f7fa8'], [1, '#2f567f']])} position={[7.4, 7.6, -9.9]} />

      {/* sofa: tinggi dudukan 1.4, sama dengan bawaan pose duduk */}
      <Kotak s={[7.6, 1.1, 2.6]} c="#4a6a9a" serat="kain" r={0.18} position={[-1.85, 0.75, -2.25]} />
      <Kotak s={[7.6, 3.2, 0.8]} c="#557aad" serat="kain" r={0.36} position={[-1.85, 2.5, -3.2]} />
      {[-3.45, 0.15].map((x) => (
        <group key={x}>
          <Kotak s={[3.5, 0.55, 2.2]} c="#6b91c4" serat="kain" r={0.24} position={[x, 1.22, -2.05]} />
          <Kotak s={[3.4, 2.3, 0.6]} c="#6b91c4" serat="kain" r={0.28} position={[x, 2.75, -2.75]} rotation={[-0.12, 0, 0]} />
        </group>
      ))}
      <Kotak s={[1.5, 1.4, 0.5]} c="#f0b545" serat="kain" r={0.22} position={[-4.75, 2.2, -2.1]} rotation={[-0.25, 0.2, 0.18]} />
      <Kotak s={[1.4, 1.3, 0.5]} c="#d9604a" serat="kain" r={0.22} position={[1.25, 2.15, -2.1]} rotation={[-0.25, -0.2, -0.14]} />

      {/* meja laci dengan lampu */}
      <group position={[4, 0, -2.85]}>
        <Kotak s={[2.4, 2.1, 1.7]} c="#a9683f" serat="kayu" r={0.08} position={[0, 1.4, 0]} /><Kotak s={[2.7, 0.2, 1.95]} c="#bd7a4c" serat="kayu" r={0.08} position={[0, 2.5, 0]} />
        {[0.95, 1.85].map((y) => <group key={y}><Kotak s={[2.05, 0.75, 0.1]} c="#bd7a4c" serat="kayu" r={0.04} position={[0, y, 0.87]} /><Bola r={0.1} halus={12} c="#ffcf5a" kasar={0.3} mat={{ metalness: 0.5 }} position={[0, y, 0.97]} /></group>)}
        {[-1, 1].map((x) => <Tabung key={x} ra={0.13} rb={0.09} h={0.4} sisi={12} c={KAYU} position={[x, 0.2, 0.6]} />)}
        <group position={[0.8, 2.6, -0.45]}>
          <Tabung ra={0.38} rb={0.46} h={0.16} sisi={24} c="#4f6f9c" kasar={0.4} position={[0, 0.08, 0]} /><Tabung ra={0.06} h={1.3} sisi={12} c="#ffcf5a" kasar={0.3} mat={{ metalness: 0.5 }} position={[0, 0.75, 0]} />
          <mesh position={[0, 1.7, 0]} castShadow geometry={sekali('kap lampu', () => new THREE.CylinderGeometry(0.42, 0.8, 0.95, 32, 1, true))} material={bahan('#ffdba0', 0.8, { side: THREE.DoubleSide, emissive: '#ffae52', emissiveIntensity: 0.12 + 0.85 * s.meja })} />
          {s.meja > 0 && <Pendar c="#ffb65c" s={5} o={0.55} position={[0, 1.6, 0.5]} />}
        </group>
      </group>
      <Kotak s={[9.4, 0.06, 4.4]} c="#b5433c" serat="kain" r={0.02} position={[-0.9, 0.03, 0.9]} /><Kotak s={[8.7, 0.07, 3.7]} c="#efc98d" serat="kain" r={0.02} position={[-0.9, 0.035, 0.9]} /><Kotak s={[8.2, 0.08, 3.2]} c="#c9564a" serat="kain" r={0.02} position={[-0.9, 0.04, 0.9]} />
    </group>
  );
});

const Gelas = (p) => (
  <group {...p}>
    <Tabung ra={0.3} h={0.04} sisi={24} c="#fff4e0" position={[0, 0.02, 0]} /><Tabung ra={0.17} rb={0.13} h={0.36} sisi={20} c="#c8682a" kasar={0.2} position={[0, 0.22, 0]} />
    <Cincin r={0.165} tebal={0.02} c="#fff4e0" position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} />
  </group>
);

// Lengan sofa, meja teh, kusen, dan daun pintu berada di depan tokoh yang duduk atau di balik pintu
export const Depan = memo(() => (
  <group>
    {[-6.05, 2.35].map((x) => <group key={x} position={[x, 0, -1.95]}><Kotak s={[0.95, 2, 2.8]} c="#557aad" serat="kain" r={0.2} position={[0, 1.15, 0]} /><Kotak s={[1.15, 0.7, 2.95]} c="#6b91c4" serat="kain" r={0.34} position={[0, 2.3, 0]} /></group>)}
    <group position={[-1.65, 0, 0.35]}>
      <Kotak s={[1.45, 0.14, 1.2]} c="#bd7a4c" serat="kayu" r={0.06} position={[0, 1.1, 0]} />
      {[-0.55, 0.55].flatMap((x) => [-0.42, 0.42].map((z) => <Tabung key={`${x}${z}`} ra={0.07} rb={0.05} h={1.05} sisi={10} c={KAYU} position={[x, 0.53, z]} />))}
      <Gelas position={[-0.36, 1.17, 0.12]} /><Gelas position={[0.36, 1.17, -0.05]} />
    </group>
    <group position={[PINTU.x, 0, DINDING]}>
      {[-0.3, PINTU.w + 0.3].map((x) => <Kotak key={x} s={[0.7, PINTU.h + 0.6, 0.6]} c={KAYU} serat="kayu" r={0.08} position={[x, PINTU.h / 2 + 0.3, 0]} />)}
      <Kotak s={[PINTU.w + 1.5, 0.7, 0.66]} c={KAYU} serat="kayu" r={0.08} position={[PINTU.w / 2, PINTU.h + 0.3, 0]} />
      <group position={[PINTU.w, 0, 0.25]} rotation={[0, 1.95, 0]}>
        <Kotak s={[4.1, 9.2, 0.26]} c="#a34a3a" serat="kayu" r={0.06} position={[-2.05, 4.65, 0]} />
        {[[2.5, 3.2], [6.7, 3.6]].map(([y, h]) => [-1, 1].map((k) => <Kotak key={`${y}${k}`} s={[2.9, h, 0.1]} c="#bb5c48" serat="kayu" r={0.05} position={[-2.05, y, k * 0.15]} />))}
        {[-1, 1].map((k) => <Bola key={k} r={0.2} halus={14} c="#ffcf5a" kasar={0.25} mat={{ metalness: 0.7 }} position={[-3.75, 4.5, k * 0.3]} />)}
      </group>
    </group>
  </group>
));

export const Belakang = ({ t, suasana }) => {
  const s = SUASANA[suasana];
  return (
    <group>
      <Ruang suasana={suasana} />
      <Depan />
      <JamDinding t={t} position={[4.2, 9.4, DINDING + 0.1]} />
      <Kabel a={[LAMPU[0], 14.5, LAMPU[2]]} b={[LAMPU[0], LAMPU[1] + 0.4, LAMPU[2]]} kendur={0} />
      <LampuTudung position={LAMPU} c="#c9503f" kerucut={0} kuat={s.lampu * (s.kedip ? kedipan(t) : 1)} />
      <PotTanaman t={t} position={[-8, 0, -2.2]} s={1.7} /><PotTanaman t={t} k={3} position={[-8.2, 0, 2.6]} s={1.35} />
    </group>
  );
};
