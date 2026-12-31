// THROWAWAY SPIKE: 3D sets behind the 2D characters. 1 unit = 100 px on the character plane (z = 0).
import React, { memo, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, ease, lerp, spr } from './rig.jsx';

const FOV = 50, TAN = Math.tan((FOV * Math.PI) / 360);
const makeCam = () => { const c = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 400); c.manual = true; return c; };
export const placeCam = (cam, { x, y, zoom, yaw = 0, pitch = 0.05 }) => {
  const f = new THREE.Vector3((x - 540) / 100, (1400 - y) / 100, 0), d = 9.6 / TAN / zoom;
  cam.position.set(f.x + d * Math.sin(yaw) * Math.cos(pitch), f.y + d * Math.sin(pitch), d * Math.cos(yaw) * Math.cos(pitch));
  cam.lookAt(f); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  return cam;
};
const probe = makeCam();
// Where a character standing at world (x, 0, z) lands on screen, and how big it is there.
export const project = (shot, x, z) => {
  placeCam(probe, shot);
  const v = new THREE.Vector3(x, 0, z), depth = -v.clone().applyMatrix4(probe.matrixWorldInverse).z;
  v.project(probe);
  return { x: (v.x + 1) * 540, y: (1 - v.y) * 960, s: 960 / TAN / depth / 100 };
};
const Rig = ({ shot }) => { const cam = useThree((s) => s.camera); useLayoutEffect(() => { placeCam(cam, shot); }); return null; };

const rnd = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
const tex = (w, h, draw, rx, ry) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
};
const once = (f) => { let v; return () => (v ??= f()); };
const glowTex = once(() => tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));
const coneTex = once(() => tex(4, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); }));
const paveTex = once(() => tex(512, 512, (g) => {
  g.fillStyle = '#4b4a60'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { const k = rnd(r * 17 + ((c + 4) % 4)); g.fillStyle = `hsl(${244 - k * 14} ${10 + k * 6}% ${44 + k * 11}%)`; g.beginPath(); g.roundRect(c * 128 + (r % 2) * 64 + 4, r * 64 + 4, 120, 56, 9); g.fill(); }
}, 7, 22));
const skyTex = once(() => tex(8, 512, (g) => { const r = g.createLinearGradient(0, 0, 0, 512); [[0, '#071a33'], [0.3, '#12405c'], [0.44, '#3f7c86'], [0.5, '#f0a56c'], [0.54, '#ffd49a'], [1, '#ffd49a']].forEach(([a, c]) => r.addColorStop(a, c)); g.fillStyle = r; g.fillRect(0, 0, 8, 512); }));

const M = ({ c, r = 0.82, ...p }) => <meshStandardMaterial color={c} roughness={r} {...p} />;
const Box = ({ s, c, r = 0.12, mat, children, ...p }) => {
  const g = useMemo(() => new RoundedBoxGeometry(s[0], s[1], s[2], 3, Math.min(r, ...s.map((v) => v / 2.05))), []);
  return <mesh geometry={g} castShadow receiveShadow {...p}><M c={c} {...mat} />{children}</mesh>;
};
const Inst = ({ list, geo, c, mat }) => {
  const ref = useRef();
  useLayoutEffect(() => { const o = new THREE.Object3D(); list.forEach((l, i) => { o.position.set(...l.p); o.rotation.set(...(l.r ?? [0, 0, 0])); o.scale.set(...(l.s ?? [1, 1, 1])); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); }); ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere(); }, []);
  return <instancedMesh ref={ref} args={[geo, undefined, list.length]} castShadow receiveShadow><M c={c} {...mat} /></instancedMesh>;
};
const Glow = ({ c, s, o = 1, ...p }) => <sprite scale={[s, s, 1]} {...p}><spriteMaterial map={glowTex()} color={c} transparent opacity={o} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>;

const Roof = ({ w, d, h, c, c2, wall }) => {
  const o = 0.9, run = d / 2 + o, a = Math.atan2(h, run), L = Math.hypot(h, run), W = w + 1.4;
  const rib = useMemo(() => new THREE.CylinderGeometry(0.19, 0.19, L, 10).rotateX(Math.PI / 2), []);
  const step = useMemo(() => new THREE.BoxGeometry(W, 0.12, 0.16), []);
  const ribs = useMemo(() => Array.from({ length: Math.floor(W / 0.58) + 1 }, (_, i) => ({ p: [-W / 2 + 0.1 + i * 0.58, 0.14, 0] })), []);
  const steps = useMemo(() => [-0.36, -0.12, 0.12, 0.36].map((k) => ({ p: [0, 0.27, k * L] })), []);
  const tri = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h * 0.86); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2); }, []);
  return (<group>
    <mesh geometry={tri} castShadow><M c={wall} /></mesh>
    {[1, -1].map((s) => (<group key={s} position={[0, h / 2, (s * run) / 2]} rotation={[s * a, 0, 0]}>
      <Box s={[W, 0.24, L]} c={c2} r={0.06} /><Inst list={ribs} geo={rib} c={c} mat={{ roughness: 0.6 }} /><Inst list={steps} geo={step} c={c2} />
    </group>))}
    <mesh position={[0, h + 0.12, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><capsuleGeometry args={[0.32, W - 0.4, 6, 14]} /><M c={c} /></mesh>
  </group>);
};
const Window = ({ x, y, w = 2, h = 2.5, on, warm = '#ffc45e', curtain = '#e0574f' }) => (<group position={[x, y, 0]}>
  <Box s={[w + 0.5, h + 0.5, 0.36]} c="#6b3f2f" r={0.08} />
  <mesh position={[0, 0, 0.2]}><planeGeometry args={[w, h]} /><meshStandardMaterial color={on ? '#7a4a18' : '#142031'} emissive={warm} emissiveIntensity={on ? 1.9 : 0} roughness={0.25} /></mesh>
  {[-1, 1].map((s) => <Box key={s} s={[w * 0.2, h - 0.1, 0.1]} c={curtain} position={[s * w * 0.4, 0, 0.26]} />)}
  <Box s={[0.12, h, 0.16]} c="#6b3f2f" r={0.03} position={[0, 0, 0.3]} /><Box s={[w, 0.12, 0.16]} c="#6b3f2f" r={0.03} position={[0, 0.3, 0.3]} />
  <Box s={[w + 0.9, 0.22, 0.75]} c="#f3e2c4" r={0.08} position={[0, -h / 2 - 0.3, 0.3]} />
</group>);
const Door = ({ x, c = '#8a4f35' }) => (<group position={[x, 0, 0]}>
  <Box s={[3.3, 7, 0.4]} c="#f3e2c4" position={[0, 3.5, 0]} /><Box s={[2.7, 6.6, 0.4]} c={c} position={[0, 3.35, 0.12]} />
  {[1.9, 4.8].map((y) => <Box key={y} s={[1.9, 2.1, 0.16]} c="#a8674a" position={[0, y, 0.36]} />)}
  <mesh position={[0.95, 3.3, 0.5]}><sphereGeometry args={[0.16, 14, 14]} /><M c="#ffcf5a" r={0.25} metalness={0.7} /></mesh>
  <Box s={[4.4, 0.4, 1.7]} c="#b9b0b6" position={[0, 0.2, 0.8]} />
</group>);
const Pot = ({ t, k = 0, s = 1, ...p }) => (<group scale={s} {...p}>
  <mesh position={[0, 0.5, 0]} castShadow receiveShadow><cylinderGeometry args={[0.62, 0.42, 1, 20]} /><M c="#cc6238" /></mesh>
  <mesh position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.6, 0.1, 10, 24]} /><M c="#dd7446" /></mesh>
  {Array.from({ length: 9 }, (_, i) => (<group key={i} position={[0, 1, 0]} rotation={[0, i * 2.4, 0]}><group rotation={[0.28 + (i % 3) * 0.26 + 0.05 * Math.sin(t * 1.6 + i + k), 0, 0]}>
    <mesh position={[0, 1.05, 0]} scale={[0.27, 1.15, 0.09]} castShadow><sphereGeometry args={[1, 14, 12]} /><M c={i % 2 ? '#3aa06b' : '#23805a'} /></mesh></group></group>))}
</group>);
const House = memo(({ w, d = 7, h = 9, wall, roof, roof2, on, door = 0, wins = [], rh = 3.6, toren, curtain, ...p }) => (<group {...p}>
  <Box s={[w, h, d]} c={wall} position={[0, h / 2, -d / 2]} /><Box s={[w + 0.24, 1.3, d + 0.24]} c="#7c6670" position={[0, 0.65, -d / 2]} />
  <Box s={[w + 0.2, 0.32, 0.5]} c="#f3e2c4" position={[0, h - 0.7, 0]} />
  <group position={[0, h - 0.05, -d / 2]}><Roof w={w} d={d} h={rh} c={roof} c2={roof2} wall={wall} /></group>
  {door !== null && <Door x={door} />}{wins.map((x) => <Window key={x} x={x} y={4.6} on={on} curtain={curtain} />)}
  {toren && <group position={[toren, h + rh * 0.55, -d / 2 - 0.4]}><mesh position={[0, 1.9, 0]} castShadow><cylinderGeometry args={[1.05, 1.05, 2.4, 24]} /><M c="#f08a2c" r={0.5} /></mesh>{[1.2, 1.9, 2.6].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.06, 0.07, 8, 28]} /><M c="#c9641a" /></mesh>)}<mesh position={[0, 3.1, 0]} scale={[1, 0.4, 1]}><sphereGeometry args={[1.05, 24, 12]} /><M c="#f7a04a" r={0.5} /></mesh></group>}
</group>));
const Tree = memo(({ s = 1, ...p }) => (<group scale={s} {...p}>
  <mesh position={[0, 2.5, 0]} castShadow><cylinderGeometry args={[0.35, 0.55, 5, 12]} /><M c="#6a4434" /></mesh>
  {[[0, 6.4, 0, 2.5], [-1.7, 5.5, 0.5, 1.8], [1.8, 5.7, 0.3, 1.9], [0.5, 7.9, -0.3, 1.7], [0.2, 5.4, 1.4, 1.6]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} castShadow receiveShadow><sphereGeometry args={[r, 22, 18]} /><M c={['#2f7d5c', '#27704f', '#38906a', '#45a077', '#2c7957'][i]} /></mesh>)}
</group>));
const cable = (a, b, sag, r = 0.045) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return new THREE.Vector3(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)); })), 40, r, 6);
const Cable = ({ a, b, sag }) => { const g = useMemo(() => cable(a, b, sag), []); return <mesh geometry={g}><M c="#151a2a" /></mesh>; };
const Pole = ({ h = 11, ...p }) => (<group {...p}><mesh position={[0, h / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[0.15, 0.2, h, 16]} /><M c="#8b7a72" /></mesh><Box s={[2.2, 0.2, 0.22]} c="#5e4a44" position={[0, h - 0.8, 0]} />{[-0.9, 0, 0.9].map((x) => <mesh key={x} position={[x, h - 0.58, 0]}><cylinderGeometry args={[0.08, 0.11, 0.28, 10]} /><M c="#e8e2d6" r={0.3} /></mesh>)}</group>);

const BULBS = ['#ffd36b', '#ff8a6b', '#7fe0d0', '#ffd36b', '#ff9ac2'];
const StringLights = ({ z, t, on, y = 9.4 }) => {
  const a = [-7.4, y, z], b = [7.4, y + 0.3, z - 1.2];
  return (<group><Cable a={a} b={b} sag={1.7} />{Array.from({ length: 11 }, (_, i) => { const u = (i + 0.5) / 11, c = BULBS[i % 5], px = lerp(a[0], b[0], u), py = lerp(a[1], b[1], u) - 6.8 * u * (1 - u) - 0.26, pz = lerp(a[2], b[2], u), o = 0.62 + 0.18 * Math.sin(t * 2.1 + i * 1.9 + z);
    return (<group key={i} position={[px + 0.05 * Math.sin(t * 1.3 + i), py, pz]}><mesh><sphereGeometry args={[0.17, 12, 12]} /><meshStandardMaterial color={on ? c : '#39404f'} emissive={c} emissiveIntensity={on ? 1.6 : 0} /></mesh>{on && <Glow c={c} s={1.7} o={o} />}</group>); })}</group>);
};
// Invisible stand-ins so the 2D characters cast real shadows on the 3D ground.
const ShadowBody = ({ x, z }) => (<group position={[x, 0, z]}>{[[0, 3.6, 0.95, 1.5], [0, 6, 1.5, 1.45], [-0.4, 1.2, 0.16, 1.3], [0.4, 1.2, 0.16, 1.3]].map(([a, y, rx, ry], i) => <mesh key={i} position={[a, y, 0]} scale={[rx, ry, 0.5]} castShadow><sphereGeometry args={[1, 18, 14]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>)}</group>);

const Town = memo(({ on }) => {
  const stars = useMemo(() => { const g = new THREE.BufferGeometry(), v = []; for (let i = 0; i < 170; i++) v.push((rnd(i) - 0.5) * 190, 32 + rnd(i + 300) * 80, -118); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; }, []);
  return (<group>
    <mesh position={[0, 6, -125]}><planeGeometry args={[420, 260]} /><meshBasicMaterial map={skyTex()} fog={false} toneMapped={false} /></mesh>
    <points geometry={stars}><pointsMaterial color="#dff0ff" size={0.55} transparent opacity={0.75} fog={false} /></points>
    <group position={[17, 41, -110]}><mesh><sphereGeometry args={[6, 32, 32]} /><meshBasicMaterial color="#fff2cc" fog={false} toneMapped={false} /></mesh><Glow c="#ffe9b5" s={34} o={0.5} /></group>
    {[[-42, -96, 30, '#2d6470'], [6, -104, 34, '#27586a'], [48, -92, 28, '#336d74']].map(([x, z, r, c]) => <mesh key={x} position={[x, -7, z]} scale={[1.5, 0.75, 0.6]}><sphereGeometry args={[r, 40, 24]} /><M c={c} /></mesh>)}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -28]} receiveShadow><planeGeometry args={[34, 108]} /><meshStandardMaterial map={paveTex()} roughness={0.78} /></mesh>
    {[-1, 1].map((s) => <Box key={s} s={[1.2, 0.36, 60]} c="#b7b0b8" position={[s * 7.1, 0.16, -22]} />)}
    <House position={[1.2, 0, -25]} w={15} h={9.6} rh={4.4} wall="#f3cf9b" roof="#dd6a3f" roof2="#a3432f" on={on} door={0} wins={[-4.6, 4.6]} />
    <House position={[-8.2, 0, -5]} rotation={[0, Math.PI / 2, 0]} w={9.5} wall="#79b5a4" roof="#b9524a" roof2="#7d3338" on={on} door={-2} wins={[2]} curtain="#f1d27a" />
    <House position={[-8.6, 0, -16.4]} rotation={[0, Math.PI / 2, 0]} w={10.5} h={11} wall="#e79a83" roof="#55789a" roof2="#365370" on={on} door={2.6} wins={[-2]} toren={2.4} curtain="#5aa7a0" />
    <House position={[8.4, 0, -7.4]} rotation={[0, -Math.PI / 2, 0]} w={10.5} h={8.6} wall="#f0b46f" roof="#4f8a80" roof2="#2f5f5c" on={on} door={-2.4} wins={[2.2]} toren={-2} curtain="#c95b7c" />
    <House position={[8.6, 0, -18.6]} rotation={[0, -Math.PI / 2, 0]} w={10} h={10.4} wall="#8fa7cf" roof="#d0733f" roof2="#96472c" on={on} door={null} wins={[-2.4, 2.2]} />
    <Tree position={[-13, 0, -31]} s={1.7} /><Tree position={[13.5, 0, -33]} s={1.9} /><Tree position={[-3, 0, -40]} s={2.1} />
    {[[-7, -28], [9.6, -28]].map(([x, z]) => <Box key={x} s={[5.4, 3, 0.7]} c="#d9c3b0" position={[x - (x < 0 ? 2 : -2), 1.5, z]} />)}
    <Pole position={[-3.26, 0, -0.35]} /><Pole position={[-6.4, 0, -13]} h={11.6} /><Pole position={[-6.4, 0, -27]} h={11.8} />
    {[-0.9, 0, 0.9].map((k) => <group key={k}><Cable a={[-3.26 + k, 10.45, -0.35]} b={[-6.4 + k, 11.05, -13]} sag={0.9} /><Cable a={[-6.4 + k, 11.05, -13]} b={[-6.4 + k, 11.25, -27]} sag={0.9} /><Cable a={[-3.26 + k, 10.45, -0.35]} b={[13, 12 + k * 0.5, -5]} sag={1.5} /></group>)}
    <group position={[-3.26, 9.5, -0.35]}><mesh position={[0.9, 0.1, 0.1]} rotation={[0, 0, Math.PI / 2 - 0.12]}><cylinderGeometry args={[0.08, 0.08, 1.9, 10]} /><M c="#4a4f63" /></mesh><mesh position={[1.85, 0.05, 0.1]} castShadow><coneGeometry args={[0.62, 0.6, 24, 1, true]} /><M c="#4a5168" side={THREE.DoubleSide} /></mesh></group>
  </group>);
});

const LAMP = [-1.41, 9.4, -0.25];
const streetCam = makeCam(), tableCam = makeCam(), podiumCam = makeCam();
export const Street = ({ t, shot, on, blur, bodies }) => {
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0.2, 0, -0.6); return o; }, []);
  placeCam(streetCam, shot);
  return (<ThreeCanvas width={1080} height={1920} shadows camera={streetCam} style={blur ? { filter: `blur(${blur}px)`, transform: 'scale(1.015)' } : undefined}>
    <Rig shot={shot} /><fog attach="fog" args={['#e0a27c', 34, 150]} />
    <hemisphereLight args={['#8fc4e6', '#a0604a', on ? 1.15 : 0.35]} />
    <directionalLight position={[12, 22, 12]} intensity={on ? 1.25 : 0.3} color="#bcd6ff" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={24} shadow-camera-bottom={-24} shadow-camera-far={80} shadow-bias={-0.0005} shadow-normalBias={0.05} />
    <primitive object={target} /><spotLight position={[-1.2, 11, 4.5]} target={target} angle={0.72} penumbra={0.7} decay={0} intensity={on ? 3.6 : 0} color="#ffcf80" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.04} />
    {[[-5, 4.5, -7], [5.4, 4.5, -9], [1.2, 5, -21]].map((p, i) => <pointLight key={i} position={p} color="#ffb056" intensity={on ? 1.5 : 0} distance={13} decay={0} />)}
    <Town on={on} />
    {[-6, -12.5, -19].map((z) => <StringLights key={z} z={z} t={t} on={on} />)}
    <Pot t={t} position={[4.9, 0, -3]} s={1.15} /><Pot t={t} k={2} position={[6, 0, -4.8]} s={0.95} /><Pot t={t} k={4} position={[-5.7, 0, -8.6]} s={1.1} /><Pot t={t} k={1} position={[-2.4, 0, -22.8]} s={1.3} /><Pot t={t} k={3} position={[4.8, 0, -22.8]} s={1.3} />
    {on && <group position={LAMP}><Glow c="#ffa640" s={4.2} o={0.7} /><mesh><sphereGeometry args={[0.24, 16, 16]} /><meshBasicMaterial color="#fffbe6" toneMapped={false} /></mesh>
      <mesh position={[0.3, -4.6, 0.3]}><cylinderGeometry args={[0.5, 4.3, 9.2, 40, 1, true]} /><meshBasicMaterial map={coneTex()} color="#ffa84a" transparent opacity={0.32} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} position={[0.7 * Math.cos(t * (3 + i) + i * 2), -0.35 + 0.3 * Math.sin(t * (4.3 + i)), 0.7 * Math.sin(t * (3 + i) + i * 2)]}><sphereGeometry args={[0.05, 8, 8]} /><M c="#5a4a3c" /></mesh>)}</group>}
    {bodies.map((b) => <ShadowBody key={b[0]} x={b[0]} z={b[1]} />)}
  </ThreeCanvas>);
};

const faceTex = once(() => tex(256, 300, (g) => {
  g.fillStyle = '#93cdc8'; g.fillRect(0, 0, 256, 300); g.lineWidth = 9; g.strokeStyle = '#1d1a2b'; g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#ffb52e'; g.beginPath(); g.ellipse(128, 300, 74, 74, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#fbe3c6'; g.beginPath(); g.ellipse(128, 160, 80, 72, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#5b2f22'; g.beginPath(); [[48, 140], [60, 92], [84, 100], [96, 58], [122, 88], [150, 52], [164, 90], [196, 84], [208, 140], [168, 116], [128, 122], [88, 114]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1d1a2b'; [102, 154].forEach((x) => { g.beginPath(); g.arc(x, 160, 9, 0, 7); g.fill(); }); g.beginPath(); g.arc(128, 178, 24, 0.3, 2.84); g.stroke();
}));
export const Table = ({ t }) => {
  const s = t - 3.5, u = ease(s / 1.6), flap = -2.05 * spr(s - 0.55, 12, 0.5), hop = Math.sin(clamp((s - 0.45) / 0.22) * Math.PI) * 0.22, m = Math.max(0, s - 0.66), flapW = Math.sin(m * 34) * 0.95;
  const shot = { x: 540, y: 1400 - lerp(330, 270, u), zoom: lerp(1.25, 1.65, u), yaw: lerp(-0.34, 0.1, u), pitch: lerp(0.44, 0.36, u) };
  placeCam(tableCam, shot);
  const stitch = useMemo(() => [...Array.from({ length: 13 }, (_, i) => ({ p: [-2.1 + i * 0.35, 0.63, 1.42] })), ...Array.from({ length: 7 }, (_, i) => [-1, 1].map((k) => ({ p: [k * 2.22, 0.63, -0.95 + i * 0.35], r: [0, Math.PI / 2, 0] }))).flat()], []);
  const sg = useMemo(() => new RoundedBoxGeometry(0.22, 0.05, 0.06, 2, 0.02), []);
  return (<ThreeCanvas width={1080} height={1920} shadows camera={tableCam}>
    <Rig shot={shot} /><color attach="background" args={['#8a5148']} />
    <hemisphereLight args={['#ffe2b8', '#7a4a3c', 1.1]} /><directionalLight position={[-7, 13, 8]} intensity={2.3} color="#ffd79a" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0005} shadow-normalBias={0.03} />
    <mesh position={[0, 6, -9]} receiveShadow><planeGeometry args={[60, 40]} /><M c="#efb679" /></mesh>
    {Array.from({ length: 15 }, (_, i) => <Box key={i} s={[0.9, 40, 0.1]} c="#e3a368" position={[-17 + i * 2.4, 6, -8.98]} />)}
    {[-3.6, -1.2, 1.2, 3.6, 6, 8.4].map((z, i) => <Box key={z} s={[40, 0.7, 2.36]} c={['#b56c3d', '#c27a48', '#b97243', '#c98251'][i % 4]} position={[0, -0.35, z]} r={0.1} />)}
    <group position={[-3.1, 2.35, -4]} rotation={[-0.14, 0.24, 0]}><Box s={[3.7, 4.3, 0.36]} c="#7a4a35" /><mesh position={[0, 0, 0.2]}><planeGeometry args={[2.95, 3.5]} /><meshStandardMaterial map={faceTex()} roughness={0.5} /></mesh></group>
    <group position={[3.3, 0, -3.3]}><mesh position={[0, 0.15, 0]} castShadow><cylinderGeometry args={[0.95, 1.05, 0.3, 28]} /><M c="#2fa39a" r={0.4} /></mesh><mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.11, 0.11, 2.9, 12]} /><M c="#ffcf5a" r={0.3} metalness={0.5} /></mesh><mesh position={[0, 3.7, 0]} castShadow><cylinderGeometry args={[0.8, 1.55, 1.8, 32, 1, true]} /><meshStandardMaterial color="#ffd98f" emissive="#ffb347" emissiveIntensity={0.85} side={THREE.DoubleSide} /></mesh><Glow position={[0, 3.4, 0.6]} c="#ffcf7d" s={8} o={0.5} /></group>
    <Pot t={t} position={[5.3, 0, -1]} s={0.95} />
    <group position={[0, hop, 0.4]} rotation={[0, 0.16, 0.03 * Math.sin(s * 22) * Math.exp(-s * 3)]}>
      <Box s={[5, 0.6, 3.3]} c="#8d4c2d" r={0.26} position={[0, 0.3, 0]} /><Box s={[4.4, 0.08, 1.7]} c="#2c1614" r={0.03} position={[0, 0.6, -0.55]} /><Box s={[4.9, 0.3, 1.5]} c="#a35a35" r={0.14} position={[0, 0.5, 0.86]} />
      <Inst list={stitch} geo={sg} c="#ffd9a0" />
      <group position={[0, 0.68, -1.5]} rotation={[flap, 0, 0]}><Box s={[5, 0.26, 2.9]} c="#b2683d" r={0.12} position={[0, 0.06, 1.42]} /><mesh position={[0, 0.22, 2.45]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.12, 24]} /><M c="#ffcf5a" r={0.25} metalness={0.7} /></mesh></group>
    </group>
    {m > 0 && <group position={[0.8 * Math.sin(m * 7) + m * 0.7, 0.9 + m * 3.6, 0.2 + 0.5 * Math.cos(m * 5)]} rotation={[0.5, 0.3 * Math.sin(m * 6), 0]}><mesh castShadow scale={[0.09, 0.09, 0.32]}><sphereGeometry args={[1, 12, 10]} /><M c="#6b5647" /></mesh>
      {[-1, 1].map((k) => <group key={k} rotation={[0, 0, k * flapW]}><mesh position={[k * 0.38, 0, 0]} scale={[0.38, 0.03, 0.32]} castShadow><sphereGeometry args={[1, 16, 10]} /><M c="#fbeed2" /></mesh></group>)}</group>}
  </ThreeCanvas>);
};

export const Podium = ({ t, shot, bodies }) => {
  placeCam(podiumCam, shot);
  return (<ThreeCanvas width={1080} height={1920} shadows camera={podiumCam}>
    <Rig shot={shot} /><hemisphereLight args={['#fff0c4', '#d4552f', 1.5]} />
    <directionalLight position={[-5, 18, 9]} intensity={2.4} color="#fff0c0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={16} shadow-camera-bottom={-14} shadow-bias={-0.0005} />
    {[[4.7, 0.9, '#ffd052'], [5.9, 1, '#f39a35'], [7.3, 1.1, '#d9572f']].map(([r, h, c], i) => <mesh key={r} position={[0.5, -h / 2 - i * 1, 0]} castShadow receiveShadow><cylinderGeometry args={[r, r + 0.12, h, 72]} /><M c={c} r={0.4} /></mesh>)}
    {Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2 + t * 0.25; return <group key={i} position={[0.5 + 5.95 * Math.cos(a), -1.5, 5.95 * Math.sin(a)]}><mesh><sphereGeometry args={[0.2, 14, 14]} /><meshBasicMaterial color="#fff6cf" toneMapped={false} /></mesh><Glow c="#ffe08a" s={1.3} o={0.7} /></group>; })}
    {Array.from({ length: 70 }, (_, i) => { const v = (rnd(i + 9) + t * (0.09 + rnd(i) * 0.07)) % 1; return <mesh key={i} position={[(rnd(i + 50) - 0.5) * 17 + Math.sin(t * 2 + i) * 0.4, 14 - v * 22, -1.6 - rnd(i + 80) * 9]} rotation={[t * 3 + i, t * 2.2 + i * 2, i]}><boxGeometry args={[0.34, 0.2, 0.03]} /><M c={['#ff5d5d', '#ffd84d', '#4fd1c5', '#8d6be8', '#fff'][i % 5]} /></mesh>; })}
    {bodies.map((b) => <ShadowBody key={b[0]} x={b[0]} z={b[1]} />)}
  </ThreeCanvas>);
};
