import React, { memo, useMemo } from 'react';
import * as THREE from 'three';
import {
  Banyak, Bola, Kabel, Kotak, LampuHias, LampuTudung, Pendar, Pohon, PotTanaman, Rumah, Tabung, TiangListrik, acak, berelief, gradasi, sekali,
} from '../../engines/animation/src/stage/parts.jsx';

// Gang yang sama untuk gang-malam dan gang-siang; yang berbeda hanya baris di SUASANA.
export const SUASANA = {
  malam: {
    cahaya: { warna: '#ffd9ac', kuat: 0.3 }, kabut: ['#c98a78', 34, 150], tebal: '#6d6f9f',
    langit: [[0, '#0a1233'], [0.3, '#1c2a63'], [0.43, '#4b4a86'], [0.5, '#e0906a'], [0.54, '#ffc58c'], [1, '#ffc58c']],
    udara: ['#8fa8ea', '#a0604a', 1.1], matahari: [[12, 22, 12], '#c6d0f2', 1.2], sorot: 3.6, teras: 1.5,
    bulan: '#fff2cc', bintang: 0.75, jendela: true, hias: true, lampu: 1, bukit: ['#33406f', '#2b3565', '#3b4877'],
  },
  mencekam: {
    cahaya: { warna: '#8f8ed0', kuat: 0.55 }, kabut: ['#3b2f5c', 20, 85], tebal: '#5b5189',
    langit: [[0, '#05040f'], [0.3, '#150f30'], [0.43, '#35204a'], [0.5, '#7a2f45'], [0.54, '#8a3b46'], [1, '#8a3b46']],
    udara: ['#7677b8', '#2c1e3a', 0.75], matahari: [[-9, 20, 9], '#a6a8dc', 0.85], sorot: 1.5, teras: 0.15,
    bulan: '#ffd9b0', bintang: 0.25, jendela: false, hias: false, lampu: 0.8, kedip: true, bukit: ['#1f1a3a', '#191433', '#252042'],
  },
  siang: {
    cahaya: { warna: '#ffffff', kuat: 0 }, kabut: ['#cfe6f5', 60, 190], tebal: '#e3ecef',
    langit: [[0, '#2f8fdc'], [0.35, '#6bbcf0'], [0.5, '#d8f0fb'], [1, '#d8f0fb']],
    udara: ['#fff6ea', '#d8b698', 1.9], matahari: [[-9, 24, 13], '#fff0d0', 3.3], sorot: 0, teras: 0,
    awan: '#ffffff', jendela: false, hias: false, lampu: 0, bukit: ['#7fbf9a', '#6fb391', '#8bc9a0'],
  },
  senja: {
    cahaya: { warna: '#ffc493', kuat: 0.5 }, kabut: ['#f0a07a', 34, 130], tebal: '#d79c8c',
    langit: [[0, '#4a3f86'], [0.25, '#a85c94'], [0.4, '#f0866a'], [0.5, '#ffc46e'], [0.55, '#ffe0a0'], [1, '#ffe0a0']],
    udara: ['#f3b0b8', '#a0583c', 1.15], matahari: [[-17, 11, 7], '#ff9a4a', 3.1], sorot: 0.5, teras: 0.8,
    awan: '#ffc0a8', mataharian: '#fff0b8', jendela: true, hias: true, lampu: 0.5, bukit: ['#8a5a7c', '#7a4f78', '#9a6480'],
  },
};
const kedipan = (t) => (Math.sin(t * 13) * Math.sin(t * 7.3 + 1) > 0.62 ? 0.2 : 1);
const kuatLampu = ({ lampu, kedip }, t) => lampu * (kedip ? kedipan(t) : 1);

export const Cahaya = ({ t, suasana }) => {
  const s = SUASANA[suasana], [posisi, warna, kuat] = s.matahari;
  const sasaran = useMemo(() => { const o = new THREE.Object3D(); o.position.set(-0.8, 0, -0.6); return o; }, []);
  return (
    <>
      <hemisphereLight args={s.udara} />
      <directionalLight position={posisi} intensity={kuat} color={warna} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20}
        shadow-camera-top={24} shadow-camera-bottom={-24} shadow-camera-far={80} shadow-bias={-0.0005} shadow-normalBias={0.05} />
      <primitive object={sasaran} />
      {s.sorot > 0 && (
        <spotLight position={[-2.2, 12.5, 5]} target={sasaran} angle={0.8} penumbra={0.75} decay={0} intensity={s.sorot * (s.kedip ? kedipan(t) : 1)} color="#ffc47a"
          castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.04} />
      )}
      {s.teras > 0 && [[-6, 5.5, -7], [6.4, 5.5, -9], [1.2, 6, -21]].map((p, i) => <pointLight key={i} position={p} color="#ffab56" intensity={s.teras} distance={14} decay={0} />)}
    </>
  );
};

const paving = () => berelief('paving', 512, 512, (g) => {
  g.fillStyle = '#4c4759';
  g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
    const k = acak(r * 17 + ((c + 4) % 4));
    g.fillStyle = `hsl(${262 - k * 26} ${8 + k * 6}% ${46 + k * 11}%)`;
    g.beginPath();
    g.roundRect(c * 128 + (r % 2) * 64 + 4, r * 64 + 4, 120, 56, 9);
    g.fill();
  }
}, [16, 34]);

const Langit = memo(({ suasana }) => {
  const s = SUASANA[suasana];
  const bintang = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(
    Array.from({ length: 170 }, (_, i) => [(acak(i) - 0.5) * 190, 32 + acak(i + 300) * 80, -118]).flat(), 3)), []);
  const bundar = s.bulan ?? s.mataharian;
  return (
    <group>
      <mesh position={[0, 6, -125]}><planeGeometry args={[420, 260]} /><meshBasicMaterial map={gradasi(`langit ${suasana}`, s.langit)} fog={false} toneMapped={false} /></mesh>
      {s.bintang && <points geometry={bintang}><pointsMaterial color="#dfe6ff" size={0.55} transparent opacity={s.bintang} fog={false} /></points>}
      {bundar && (
        <group position={s.bulan ? [17, 43, -110] : [-20, 24, -110]}>
          <mesh><sphereGeometry args={[6, 32, 32]} /><meshBasicMaterial color={bundar} fog={false} toneMapped={false} /></mesh>
          <Pendar c="#ffdf9d" s={36} o={0.5} />
        </group>
      )}
      {s.awan && [[-26, 46, 1.2], [16, 56, 1.5], [34, 38, 1], [-4, 34, 0.8]].map(([x, y, k], i) => (
        <group key={i} position={[x, y, -112]} scale={k}>
          {[[0, 0, 5], [-6, -1.2, 3.6], [6, -1, 4], [2.5, 2.4, 3.8], [-11, -2, 2.2]].map(([a, b, r], j) => (
            <mesh key={j} position={[a, b, 0]} scale={[r * 1.25, r * 0.8, r * 0.4]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color={s.awan} fog={false} toneMapped={false} /></mesh>
          ))}
        </group>
      ))}
      {[[-42, -96, 30], [6, -104, 34], [48, -92, 28]].map(([x, z, r], i) => <Bola key={x} r={r} halus={40} c={s.bukit[i]} position={[x, -7, z]} scale={[1.5, 0.75, 0.6]} castShadow={false} />)}
    </group>
  );
});

const TIANG = [-4.7, 0, -2.7];
const Kampung = memo(({ nyala }) => (
  <group>
    <mesh name="lantai" rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -20]} receiveShadow><planeGeometry args={[78, 166]} /><meshStandardMaterial {...paving()} roughness={0.8} /></mesh>
    {[-1, 1].map((s) => <Kotak key={s} s={[1.2, 0.36, 92]} c="#b7b0b8" serat="semen" position={[s * 8.5, 0.16, -8]} />)}
    <Rumah position={[1.2, 0, -26]} w={17} h={11} ha={4.6} dinding="#f3cf9b" atap="#dd6a3f" atap2="#a3432f" nyala={nyala} pintu={0} jendela={[-5.2, 5.2]} />
    <Rumah position={[-9.6, 0, 12]} rotation={[0, Math.PI / 2, 0]} w={12} dinding="#d9a7a0" atap="#8a5a78" atap2="#5d3c56" nyala={nyala} pintu={null} />
    <Rumah position={[-9.4, 0, -5]} rotation={[0, Math.PI / 2, 0]} w={11} dinding="#7fb3b8" atap="#b9524a" atap2="#7d3338" nyala={nyala} pintu={-2.2} jendela={[2.8]} tirai="#f1d27a" />
    <Rumah position={[-9.8, 0, -17.4]} rotation={[0, Math.PI / 2, 0]} w={11} h={12.4} dinding="#e79a83" atap="#55789a" atap2="#365370" nyala={nyala} pintu={2.6} jendela={[-2.6]} toren={2.4} tirai="#5a8fb5" />
    <Rumah position={[9.6, 0, 9]} rotation={[0, -Math.PI / 2, 0]} w={12} dinding="#c7b4dc" atap="#5c7f9a" atap2="#3b566d" nyala={nyala} pintu={null} />
    <Rumah position={[9.4, 0, -7.4]} rotation={[0, -Math.PI / 2, 0]} w={12} h={10.6} dinding="#f0b46f" atap="#5a7fa8" atap2="#38567a" nyala={nyala} pintu={-2.6} jendela={[2.8]} toren={-2} tirai="#c95b7c" />
    <Rumah position={[9.8, 0, -19.6]} rotation={[0, -Math.PI / 2, 0]} w={11} h={12} dinding="#8fa7cf" atap="#d0733f" atap2="#96472c" nyala={nyala} pintu={null} jendela={[-2.6, 2.4]} />
    <Pohon position={[-14, 0, -32]} s={1.9} /><Pohon position={[14.5, 0, -34]} s={2.1} /><Pohon position={[-3, 0, -41]} s={2.3} />
    {[-10.4, 12.8].map((x) => <Kotak key={x} s={[6, 3.4, 0.7]} c="#d9c3b0" serat="bata" position={[x, 1.7, -29]} />)}
    <TiangListrik position={TIANG} /><TiangListrik position={[-7.6, 0, -14]} h={12.4} /><TiangListrik position={[-7.6, 0, -28]} h={12.6} />
    {[-0.9, 0, 0.9].map((k) => (
      <group key={k}>
        <Kabel a={[TIANG[0] + k, 11.45, TIANG[2]]} b={[-7.6 + k, 11.85, -14]} kendur={0.9} /><Kabel a={[-7.6 + k, 11.85, -14]} b={[-7.6 + k, 12.05, -28]} kendur={0.9} />
        <Kabel a={[TIANG[0] + k, 11.45, TIANG[2]]} b={[14, 13 + k * 0.5, -6]} kendur={1.5} />
      </group>
    ))}
    <Tabung ra={0.08} h={2} sisi={10} c="#4a4f63" position={[TIANG[0] + 0.95, 10.35, TIANG[2] + 0.1]} rotation={[0, 0, Math.PI / 2 - 0.12]} />
  </group>
));

const papan = () => sekali('papan peti', () => new THREE.BoxGeometry(1, 1, 1));
const Peti = memo(({ s: [w, h, d], c = '#b9814a', c2 = '#8f5d33', ...p }) => {
  const rangka = useMemo(() => [
    ...[-1, 1].flatMap((a) => [{ p: [(a * (w - 0.2)) / 2, 0, d / 2], s: [0.24, h, 0.14] }, { p: [0, (a * (h - 0.2)) / 2, d / 2], s: [w, 0.24, 0.15] }]),
    { p: [0, 0, d / 2], r: [0, 0, Math.atan2(h, w)], s: [Math.hypot(w, h) - 0.3, 0.2, 0.1] },
  ], []);
  return <group {...p}><Kotak s={[w, h, d]} c={c} r={0.05} serat="kayu" /><Banyak daftar={rangka} geo={papan()} c={c2} /></group>;
});

// Tumpukan peti di titik "tiang"
export const Depan = () => (
  <group>
    <Peti s={[1.9, 1.7, 1.3]} position={[-6.25, 0.85, -0.75]} rotation={[0, 0.05, 0]} />
    <Peti s={[1.5, 1.25, 1.1]} c="#c9915a" position={[-6.15, 2.33, -0.8]} rotation={[0, -0.12, 0]} />
    <Peti s={[1.6, 1.5, 1.2]} c="#a8743f" position={[-8.0, 0.75, -0.8]} rotation={[0, 0.1, 0]} />
  </group>
);

export const Belakang = ({ t, suasana }) => {
  const s = SUASANA[suasana], lampu = kuatLampu(s, t);
  const pusat = [TIANG[0] + 1.95, 10.3, TIANG[2] + 0.1];
  return (
    <group>
      <Langit suasana={suasana} />
      <Kampung nyala={s.jendela} />
      <Depan />
      {[-7, -13.5, -20].map((z) => <LampuHias key={z} a={[-8.6, 10.6, z]} b={[8.6, 10.9, z - 1.2]} t={t} nyala={s.hias} />)}
      <PotTanaman t={t} position={[6.6, 0, -3]} s={1.15} /><PotTanaman t={t} k={2} position={[7.5, 0, -5]} s={0.95} />
      <PotTanaman t={t} k={4} position={[-7.3, 0, -9]} s={1.1} /><PotTanaman t={t} k={1} position={[-2.4, 0, -23.8]} s={1.3} /><PotTanaman t={t} k={3} position={[4.8, 0, -23.8]} s={1.3} />
      <LampuTudung position={pusat} kuat={lampu} />
      {lampu > 0 && [0, 1, 2].map((i) => (
        <Bola key={i} r={0.05} halus={8} c="#ffe6b0" mat={{ emissive: '#ffd890', emissiveIntensity: 0.8 * lampu }} position={[pusat[0] + 0.7 * Math.cos(t * (3 + i) + i * 2), pusat[1] - 1.1 + 0.4 * Math.sin(t * (4.3 + i)), pusat[2] + 0.7 * Math.sin(t * (3 + i) + i * 2)]} />
      ))}
    </group>
  );
};
