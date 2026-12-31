import React, { createContext, memo, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lerp } from '../motion.js';
import { hembus } from './langit.js';
import { acak, berelief, gradasi, sekali, serat, tekstur } from './tekstur.js';

export { acak, berelief, gradasi, sekali, tekstur };

// Angin 0..1 untuk benda yang bisa bergoyang; diisi panggung menurut cuaca.
export const Angin = createContext(0);
// Basah 0..1 untuk semua `bahan`; diisi panggung sebelum menggambar.
export const BASAH = { value: 0 };
const basahi = (kirim) => {
  kirim.uniforms.basah = BASAH;
  kirim.fragmentShader = kirim.fragmentShader.replace('#include <common>', '#include <common>\nuniform float basah;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float kenaHujan = basah * (0.35 + 0.65 * clamp(inverseTransformDirection(normal, viewMatrix).y, 0.0, 1.0));
    diffuseColor.rgb *= 1.0 - 0.3 * kenaHujan;
    roughnessFactor = mix(roughnessFactor, 0.3, 0.75 * kenaHujan);`);
};

export const teksturPendar = () => tekstur('pendar', 128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 1], [0.3, 0.35], [1, 0]].forEach(([a, o]) => r.addColorStop(a, `rgba(255,255,255,${o})`));
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

// lain.serat = "bata" | "semen" | "kayu" | "kain" | "genteng"
export const bahan = (c, r = 0.82, lain = {}) => sekali(`bahan ${c} ${r} ${JSON.stringify(lain)}`, () => {
  const { serat: nama, ...sisa } = lain;
  return Object.assign(new THREE.MeshStandardMaterial({ color: c, roughness: r, ...(nama && serat(nama)), ...sisa }), { onBeforeCompile: basahi });
});
// UV dalam satuan dunia, supaya serat sama besarnya di benda besar dan kecil
const seukuran = (g, ukuran) => {
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) { const [u, v] = ukuran(i / uv.count, i); uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v); }
  return g;
};

const bulat = (a, b) => sekali(`bola ${a}`, () => new THREE.SphereGeometry(1, a, b));
export const Bola = ({ r = 1, c, halus = 20, kasar, mat, scale = [1, 1, 1], ...p }) =>
  <mesh geometry={bulat(halus, Math.round(halus * 0.75))} material={bahan(c, kasar, mat)} scale={scale.map((v) => v * r)} castShadow receiveShadow {...p} />;

const berserat = (mat, nama) => (nama ? { ...mat, serat: nama } : mat);
// s = [lebar, tinggi, tebal], r = jari-jari sudut
export const Kotak = ({ s, c, r = 0.12, kasar, mat, serat: nama, children, ...p }) => {
  const g = sekali(`kotak ${s} ${r}`, () => seukuran(new RoundedBoxGeometry(...s, 3, Math.min(r, ...s.map((v) => v / 2.05))), (k) => (k < 1 / 3 ? [s[2], s[1]] : k < 2 / 3 ? [s[0], s[2]] : [s[0], s[1]])));
  return <mesh geometry={g} material={bahan(c, kasar, berserat(mat, nama === 'kayu' && s[1] > s[0] ? 'kayu-tegak' : nama))} castShadow receiveShadow {...p}>{children}</mesh>;
};
// ra/rb = jari-jari atas/bawah
export const Tabung = ({ ra, rb = ra, h, c, sisi = 20, kasar, mat, serat: nama, ...p }) =>
  <mesh geometry={sekali(`tabung ${ra} ${rb} ${h} ${sisi}`, () => seukuran(new THREE.CylinderGeometry(ra, rb, h, sisi), () => [2 * Math.PI * ra, h]))} material={bahan(c, kasar, berserat(mat, nama === 'kayu' ? 'kayu-tegak' : nama))} castShadow receiveShadow {...p} />;
export const Cincin = ({ r, tebal, c, kasar, mat, ...p }) =>
  <mesh geometry={sekali(`cincin ${r} ${tebal}`, () => new THREE.TorusGeometry(r, tebal, 10, 28))} material={bahan(c, kasar, mat)} castShadow {...p} />;

// Batang bulat dari titik a ke titik b
export const Batang = ({ a, b, r = 0.08, c, sisi = 10, ...p }) => {
  const [m, q, h] = useMemo(() => {
    const u = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(u), n = d.length();
    return [u.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), +n.toFixed(3)];
  }, []);
  return <Tabung ra={r} h={h} sisi={sisi} c={c} position={m} quaternion={q} {...p} />;
};

// daftar = [{ p: posisi, r?: rotasi, s?: skala }]
export const Banyak = ({ daftar, geo, c, kasar, mat }) => {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    daftar.forEach(({ p, r = [0, 0, 0], s = [1, 1, 1] }, i) => {
      o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [daftar]);
  return <instancedMesh ref={ref} args={[geo, bahan(c, kasar, mat), daftar.length]} castShadow receiveShadow />;
};

export const Pendar = ({ c, s, o = 1, ...p }) => (
  <sprite scale={[s, s, 1]} {...p}>
    <spriteMaterial map={teksturPendar()} color={c} transparent opacity={o} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
  </sprite>
);

export const Kabel = ({ a, b, kendur, r = 0.045 }) => {
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => {
    const u = i / 12;
    return new THREE.Vector3(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - kendur * 4 * u * (1 - u), lerp(a[2], b[2], u));
  })), 30, r, 5), []);
  return <mesh geometry={g} material={bahan('#151a2a')} />;
};

const WARNA_BOHLAM = ['#ffd36b', '#ff8a6b', '#7fd0e8', '#ffd36b', '#ff9ac2'];
export const LampuHias = ({ a, b, kendur = 1.7, t, nyala, jumlah = 11 }) => {
  const angin = useContext(Angin);
  return (
    <group>
      <Kabel a={a} b={b} kendur={kendur} />
      {Array.from({ length: jumlah }, (_, i) => {
        const u = (i + 0.5) / jumlah, c = WARNA_BOHLAM[i % 5];
        return (
          <group key={i} position={[lerp(a[0], b[0], u) + 0.05 * Math.sin(t * 1.3 + i) + 0.22 * angin * hembus(t + i * 0.13), lerp(a[1], b[1], u) - kendur * 4 * u * (1 - u) - 0.26, lerp(a[2], b[2], u) + 0.25 * angin * hembus(t * 1.2 + i * 0.4)]}>
            <Bola r={0.17} halus={12} c={nyala ? c : '#8d93a3'} mat={nyala ? { emissive: c, emissiveIntensity: 1.6 } : {}} />
            {nyala && <Pendar c={c} s={1.7} o={0.62 + 0.18 * Math.sin(t * 2.1 + i * 1.9 + a[2])} />}
          </group>
        );
      })}
    </group>
  );
};

export const Atap = ({ w, d, h, c, c2, dinding }) => {
  const run = d / 2 + 0.9, a = Math.atan2(h, run), L = Math.hypot(h, run), W = w + 1.4;
  const g = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h * 0.86);
    return {
      genteng: seukuran(new THREE.CylinderGeometry(0.19, 0.19, L, 8), () => [1.2, L]).rotateX(Math.PI / 2),
      lis: new THREE.BoxGeometry(W, 0.12, 0.16),
      segitiga: new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2),
      bubungan: new THREE.CapsuleGeometry(0.32, W - 0.4, 6, 12),
      daftarGenteng: Array.from({ length: Math.floor(W / 0.58) + 1 }, (_, i) => ({ p: [-W / 2 + 0.1 + i * 0.58, 0.14, 0] })),
      daftarLis: [-0.36, -0.12, 0.12, 0.36].map((k) => ({ p: [0, 0.27, k * L] })),
    };
  }, []);
  return (
    <group>
      <mesh geometry={g.segitiga} material={bahan(dinding, 0.82, { serat: 'semen' })} castShadow />
      {[1, -1].map((s) => (
        <group key={s} position={[0, h / 2, (s * run) / 2]} rotation={[s * a, 0, 0]}>
          <Kotak s={[W, 0.24, L]} c={c2} r={0.06} />
          <Banyak daftar={g.daftarGenteng} geo={g.genteng} c={c} kasar={0.6} mat={{ serat: 'genteng' }} />
          <Banyak daftar={g.daftarLis} geo={g.lis} c={c2} />
        </group>
      ))}
      <mesh geometry={g.bubungan} material={bahan(c)} position={[0, h + 0.12, 0]} rotation={[0, 0, Math.PI / 2]} castShadow />
    </group>
  );
};

export const Jendela = ({ x, y, w = 2.2, h = 2.7, nyala, kaca = '#26384f', tirai = '#e0574f' }) => (
  <group position={[x, y, 0]}>
    <Kotak s={[w + 0.5, h + 0.5, 0.36]} c="#6b3f2f" r={0.08} serat="kayu" />
    {nyala && <Pendar c="#ffab4e" s={1} scale={[w * 2.5, h * 2.1, 1]} o={0.34} position={[0, 0, 0.75]} />}
    <Kotak s={[w, h, 0.06]} c={nyala ? '#7a4a18' : kaca} r={0.01} kasar={0.25} mat={nyala ? { emissive: '#ffc45e', emissiveIntensity: 1.9 } : {}} position={[0, 0, 0.18]} />
    {[-1, 1].map((s) => <Kotak key={s} s={[w * 0.2, h - 0.1, 0.1]} c={tirai} serat="kain" position={[s * w * 0.4, 0, 0.26]} />)}
    <Kotak s={[0.12, h, 0.16]} c="#6b3f2f" r={0.03} position={[0, 0, 0.3]} />
    <Kotak s={[w, 0.12, 0.16]} c="#6b3f2f" r={0.03} position={[0, 0.3, 0.3]} />
    <Kotak s={[w + 0.9, 0.22, 0.75]} c="#f3e2c4" r={0.08} serat="semen" position={[0, -h / 2 - 0.3, 0.3]} />
  </group>
);

// Tokoh tertinggi 8 satuan, jadi daun pintu 8.8
export const Pintu = ({ x = 0, c = '#8a4f35', c2 = '#a8674a' }) => (
  <group position={[x, 0, 0]}>
    <Kotak s={[4.6, 9.2, 0.4]} c="#f3e2c4" serat="kayu" position={[0, 4.6, 0]} />
    <Kotak s={[4, 8.8, 0.4]} c={c} serat="kayu" position={[0, 4.4, 0.12]} />
    {[2.4, 6.3].map((y) => <Kotak key={y} s={[2.9, 3, 0.16]} c={c2} serat="kayu" position={[0, y, 0.36]} />)}
    <Bola r={0.19} halus={14} c="#ffcf5a" kasar={0.25} mat={{ metalness: 0.7 }} position={[1.6, 4.2, 0.5]} />
    <Kotak s={[5.4, 0.4, 1.7]} c="#b9b0b6" serat="semen" position={[0, 0.2, 0.8]} />
  </group>
);

export const PotTanaman = ({ t, k = 0, s = 1, ...p }) => {
  const angin = useContext(Angin);
  return (
    <group scale={s} {...p}>
      <Tabung ra={0.62} rb={0.42} h={1} c="#cc6238" serat="semen" position={[0, 0.5, 0]} />
      <Cincin r={0.6} tebal={0.1} c="#dd7446" position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {Array.from({ length: 9 }, (_, i) => (
        <group key={i} position={[0, 1, 0]} rotation={[0, i * 2.4, 0]}>
          <group rotation={[0.28 + (i % 3) * 0.26 + 0.05 * Math.sin(t * 1.6 + i + k) + 0.16 * angin * hembus(t * 1.3 + i * 0.35 + k), 0, 0]}>
            <Bola halus={12} c={i % 2 ? '#3f9a5c' : '#2a7a4c'} position={[0, 1.05, 0]} scale={[0.27, 1.15, 0.09]} />
          </group>
        </group>
      ))}
    </group>
  );
};

// Dinding depan rumah ada di z = 0, badan rumah ke belakang.
export const Rumah = memo(({ w, d = 7, h = 11.4, dinding, atap, atap2, nyala, pintu = 0, jendela = [], ha = 3.8, toren, tirai, warnaPintu = [], ...p }) => (
  <group {...p}>
    <Kotak s={[w, h, d]} c={dinding} serat="semen" position={[0, h / 2, -d / 2]} />
    <Kotak s={[w + 0.24, 1.3, d + 0.24]} c="#8f7078" serat="bata" position={[0, 0.65, -d / 2]} />
    <Kotak s={[w + 0.2, 0.32, 0.5]} c="#f3e2c4" position={[0, h - 0.7, 0]} />
    <group position={[0, h - 0.05, -d / 2]}><Atap w={w} d={d} h={ha} c={atap} c2={atap2} dinding={dinding} /></group>
    {pintu !== null && <Pintu x={pintu} c={warnaPintu[0]} c2={warnaPintu[1]} />}
    {jendela.map((x) => <Jendela key={x} x={x} y={5.8} nyala={nyala} tirai={tirai} />)}
    {toren !== undefined && (
      <group position={[toren, h + ha * 0.55, -d / 2 - 0.4]}>
        <Tabung ra={1.05} h={2.4} sisi={24} c="#f08a2c" kasar={0.5} position={[0, 1.9, 0]} />
        {[1.2, 1.9, 2.6].map((y) => <Cincin key={y} r={1.06} tebal={0.07} c="#c9641a" position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />)}
        <Bola r={1.05} c="#f7a04a" kasar={0.5} position={[0, 3.1, 0]} scale={[1, 0.4, 1]} />
      </group>
    )}
  </group>
));

const DAUN = [[0, 6.4, 0, 2.5], [-1.7, 5.5, 0.5, 1.8], [1.8, 5.7, 0.3, 1.9], [0.5, 7.9, -0.3, 1.7], [0.2, 5.4, 1.4, 1.6]];
export const Pohon = memo(({ s = 1, ...p }) => (
  <group scale={s} {...p}>
    <Tabung ra={0.35} rb={0.55} h={5} sisi={12} c="#6a4434" serat="kayu" position={[0, 2.5, 0]} />
    {DAUN.map(([x, y, z, r], i) => <Bola key={i} r={r} c={['#3b8a4f', '#327a45', '#469a58', '#55ab62', '#37804a'][i]} position={[x, y, z]} />)}
  </group>
));

export const TiangListrik = ({ h = 12, ...p }) => (
  <group {...p}>
    <Tabung ra={0.2} rb={0.27} h={h} sisi={16} c="#8b7a72" serat="kayu" position={[0, h / 2, 0]} />
    <Kotak s={[2.2, 0.2, 0.22]} c="#5e4a44" position={[0, h - 0.8, 0]} />
    {[-0.9, 0, 0.9].map((x) => <Tabung key={x} ra={0.08} rb={0.11} h={0.28} sisi={10} c="#e8e2d6" kasar={0.3} position={[x, h - 0.58, 0]} />)}
  </group>
);

// Lampu gantung bertudung dengan bohlam menyala dan kerucut cahaya; `kuat` 0..1
export const LampuTudung = ({ kuat = 1, c = '#4a5168', kerucut = 9.2, ...p }) => {
  const kabut = tekstur('kerucut', 4, 128, (g) => {
    const r = g.createLinearGradient(0, 0, 0, 128);
    r.addColorStop(0, 'rgba(255,255,255,.7)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 4, 128);
  });
  return (
    <group {...p}>
      <mesh geometry={sekali('tudung', () => new THREE.ConeGeometry(0.75, 0.7, 24, 1, true))} material={bahan(c, 0.82, { side: THREE.DoubleSide })} position={[0, 0.2, 0]} castShadow />
      <Bola r={0.24} halus={16} c="#fff3d0" position={[0, -0.12, 0]} mat={{ emissive: '#ffd890', emissiveIntensity: 2.2 * kuat }} castShadow={false} />
      {kuat > 0 && <Pendar c="#ff9a3c" s={4.4} o={0.7 * kuat} position={[0, -0.15, 0.3]} />}
      {kuat > 0 && kerucut > 0 && (
        <mesh position={[0, -0.1 - kerucut / 2, 0]} geometry={sekali(`kerucut ${kerucut}`, () => new THREE.CylinderGeometry(0.5, kerucut * 0.46, kerucut, 40, 1, true))}>
          <meshBasicMaterial map={kabut} color="#ffc27a" transparent opacity={0.3 * kuat} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
};
