import React, { useId, useLayoutEffect, useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import LATAR from '../../../../library/sets/index.js';
import PROPERTI from '../../../../library/props/index.js';
import { ease, lerp } from '../motion.js';
import { Character, warnai } from '../rig/Character.jsx';
import { keRangka, rangka } from '../rig/pose.js';
import { FOV, aturTempat, kendarai, letak, project, tempatBenda } from './camera.js';

const W = 1080, H = 1920;
const ambil = (peta, jenis, id) => {
  if (!peta[id]) throw new Error(`${jenis} "${id}" tidak ada di pustaka. Jalankan: node library/registri.mjs`);
  return peta[id];
};

const Kamera = ({ cam }) => {
  const kamera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    const { posisi, fokus } = letak(cam);
    kamera.position.set(...posisi);
    kamera.lookAt(...fokus);
    kamera.updateMatrixWorld(true);
    kamera.updateProjectionMatrix();
  });
  return null;
};
const Kanvas = ({ cam, kabut, bayangan, buram, children }) => {
  const kamera = useMemo(() => Object.assign(new THREE.PerspectiveCamera(FOV, W / H, 0.1, 400), { manual: true }), []);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={W} height={H} dpr={1} shadows={bayangan} camera={kamera} style={buram ? { filter: `blur(${buram}px)`, transform: 'scale(1.015)' } : undefined}>
        <Kamera cam={cam} />
        <fog attach="fog" args={kabut} />
        {children}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
const Svg = ({ children, style }) => <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: 'absolute', inset: 0, ...style }}>{children}</svg>;

// Kabut dan gelap diberikan per lapisan, bukan lembaran di atas semuanya: jumlah tokoh tidak menambah kabut,
// dan benda di depan tokoh tetap menutupi matanya saat gelap. Pembungkusnya selalu ada supaya kanvas tidak dipasang ulang.
const MALAM = '#050814';
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const Lapis = ({ kabut = 0, warna, gelap, children }) => {
  const id = useId(), k = rgb(warna), m = rgb(MALAM);
  const kanal = (i) => ({ type: 'linear', slope: (1 - kabut) * (1 - gelap), intercept: kabut * k[i] * (1 - gelap) + gelap * m[i] });
  return (
    <AbsoluteFill style={kabut || gelap ? { filter: `url("#${id}")` } : undefined}>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feComponentTransfer><feFuncR {...kanal(0)} /><feFuncG {...kanal(1)} /><feFuncB {...kanal(2)} /></feComponentTransfer>
        </filter>
      </svg>
      {children}
    </AbsoluteFill>
  );
};

// Tubuh tak terlihat yang mengikuti pose, supaya karakter 2D menjatuhkan bayangan 3D.
const TAK_TERLIHAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const BOLA = new THREE.SphereGeometry(1, 16, 12);
// Menyembunyikan bagian benda yang lebih jauh dari tokoh, supaya tokoh lewat di balik benda tanpa meloncat lapisan.
const KEDALAMAN = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
const BIDANG = new THREE.PlaneGeometry(400, 400);
const TubuhBayangan = ({ look, pose }) => {
  const b = rangka(look), t = (x, y) => { const q = keRangka(look, pose, [x, y]); return [q.x / 100, -q.y / 100]; };
  const badan = t(0, -110 * b.tinggi), kepala = t(0, b.kepalaY), pinggul = t(0, 0)[1];
  const bagian = [
    [badan, 0.95 * b.lebar, 1.25 * b.tinggi], [kepala, b.kepalaRX / 100, 1.55 * b.kepala],
    ...[pose.kakiL, pose.kakiR].map(([x, y]) => [[x / 100, (pinggul - y / 100) / 2], 0.17, pinggul / 2 + 0.1]),
    ...[pose.tanganL, pose.tanganR].map(([x, y]) => [t(x, y), 0.3, 0.3]),
  ];
  return (
    <group position={[pose.x, 0, pose.z]}>
      {bagian.map(([[x, y], rx, ry], i) => <mesh key={i} geometry={BOLA} material={TAK_TERLIHAT} position={[x, y, 0]} scale={[rx, ry, 0.4]} castShadow />)}
    </group>
  );
};

// titik badan karakter di layar
const diLayar = (cam, { look, pose }, titik) => {
  const { x, y, s } = project(cam, pose.x, pose.z), k = keRangka(look, pose, titik);
  return { x: x + k.x * s, y: y + k.y * s, skala: s };
};
// Chrome kadang membiarkan tokoh dari shot sebelumnya bila seluruh gambarnya kini di luar layar. Penutup tak terlihat yang
// berbeda di tiap frame membuat seluruh lapisannya digambar ulang.
const Penyegar = () => <rect width={W} height={H} fillOpacity={((useCurrentFrame() % 97) + 1) * 1e-5} />;

// kepalan digambar lagi di atas benda, supaya benda tampak digenggam
const Jari = ({ cam, p, cahaya }) => (
  <Svg>
    {[p.pose.tanganL, p.pose.tanganR].map((h, i) => {
      const { x, y, skala } = diLayar(cam, p, h);
      return <circle key={i} cx={x} cy={y} r={18 * skala} fill={warnai(p.look.warna.kulit, cahaya)} stroke="#1d1a2b" strokeWidth={5 * skala} />;
    })}
  </Svg>
);

// apakah benda b yang ditaruh bisa berada di depan tokoh yang ada di salah satu tempat itu
const menghalangi = (b, tempat) => {
  if (!b.ukuran) return false;
  const [s, c] = [Math.sin(b.putar), Math.cos(b.putar)].map(Math.abs), { panjang, lebar } = b.ukuran;
  const rx = (c * panjang + s * lebar) / 2 + 1.9, xs = tempat.map((p) => p.x);
  return Math.min(...xs) < b.x + rx && Math.max(...xs) > b.x - rx && tempat.some((p) => p.z < b.z + (s * panjang + c * lebar) / 2);
};

const getar = (cam, s) => {
  const a = (4 + 15 * Math.exp(-s * 2.2)) / cam.zoom;
  return { ...cam, x: cam.x + a * Math.sin(s * 71), y: cam.y + a * Math.cos(s * 83) };
};
const KABUT_LATAR = 0.35;
// listrik berkedip sebentar, lalu padam
const GELAP_PENUH = 0.45;
const redup = (s) => (s >= GELAP_PENUH ? 0.93 : Math.sin(s * 47) > 0.1 ? 0.5 : 0);

const GarisKejut = ({ x, y, s }) => {
  const kuat = lerp(0.25, 1, ease((1.3 - s) / 0.7)), acakan = Math.floor(s * 12);
  return (
    <Svg>
      {Array.from({ length: 44 }, (_, i) => {
        const r = (n) => { const v = Math.sin((i + acakan * 44) * 12.9898 + n) * 43758.5453; return v - Math.floor(v); };
        const a = ((i + r(1) * 0.8) / 44) * Math.PI * 2, d = 520 + 170 * r(2) + 200 * (1 - kuat), l = 0.01 + 0.022 * r(3);
        const p = (jari, sudut) => `${x + Math.cos(sudut) * jari * 0.85} ${y + Math.sin(sudut) * jari * 1.35}`;
        return <path key={i} d={`M${p(d, a)}L${p(2300, a - l)}L${p(2300, a + l)}Z`} fill={i % 3 ? '#fff8dc' : '#ffe27a'} opacity={kuat * 0.9} />;
      })}
    </Svg>
  );
};

const KabutRendah = ({ warna, t }) => {
  const id = useId();
  return (
    <Svg>
      <defs><radialGradient id={id}><stop offset="0" stopColor={warna} stopOpacity=".75" /><stop offset="1" stopColor={warna} stopOpacity="0" /></radialGradient></defs>
      {Array.from({ length: 7 }, (_, i) => (
        <ellipse key={i} cx={((i * 397 + t * (22 + 9 * (i % 3))) % 1900) - 400} cy={1330 + 85 * (i % 4) + 12 * Math.sin(t * 0.7 + i)} rx={520} ry={130 + 30 * (i % 3)} fill={`url(#${id})`} />
      ))}
    </Svg>
  );
};

// shot = timeline.shots[i], cam = shotCamera(shot, u, pemain, meta), t = detik sejak awal video, pemain = pemainPada(timeline, t, looks)
export const Stage = ({ shot, cam: kamera, t, pemain: asli }) => {
  const { Belakang, Depan, Cahaya, SUASANA, meta } = ambil(LATAR, 'Latar', shot.latar);
  const { cahaya, kabut, tebal } = ambil(SUASANA, `Suasana latar ${shot.latar}`, shot.suasana);
  const s = t - shot.dari, ada = (id) => shot.efek.includes(id);
  const cam = ada('getar') ? getar(kamera, s) : kamera;
  const berkabut = ada('kabut'), gelap = ada('gelap') ? redup(s) : 0;
  const udara = berkabut ? [tebal, 9, 75] : kabut;

  const jejak = (p) => { const q = shot.pemain.find((r) => r.karakter === p.karakter); return [q, q.posisiBerikut, p.pose].filter(Boolean); };
  // barang yang sedang dipegang tidak ada lagi di tempatnya
  const ditaruh = (shot.benda ?? []).filter((b) => !asli.some((p) => p.properti === b.properti));
  const semua = aturTempat(shot, asli, PROPERTI[shot.sasaran]?.GENGGAM).map((p) => {
    const b = !p.punggung && p.pose.duduk > 0.5 && ditaruh.find((q) => q.posisi && jejak(p).some((r) => r.posisi === q.posisi && Math.hypot(r.x - p.pose.x, r.z - p.pose.z) < 0.01));
    const { pegangan, pijakan } = b ? ambil(PROPERTI, 'Properti', b.properti).meta : {};
    return pegangan ? { ...p, kendaraan: b, pose: kendarai(cam, p, b, pegangan, pijakan) } : p;
  });
  const benda = shot.kamera === 'detail' && { ...tempatBenda(shot, semua, meta), ...ambil(PROPERTI, 'Properti', shot.sasaran) };
  // pada kamera detail hanya pemegang bendanya yang perlu digambar
  const pemain = (benda ? semua.filter((p) => benda.dipegang && p.properti === shot.sasaran) : semua).toSorted((a, b) => a.pose.z - b.pose.z);
  // termasuk yang sedang berjalan ke atau dari balik benda; diputuskan per shot, supaya kanvas tidak muncul di tengah gambar
  const tertutup = pemain.filter((p) => Depan && !benda && !p.punggung && jejak(p).some((r) => r.lapisan === 'belakang-benda'));
  const terbuka = pemain.filter((p) => !tertutup.includes(p));
  const terhalang = (p) => !benda && !p.punggung && ditaruh.some((b) => menghalangi(b, jejak(p)));
  const buram = ['dekat', 'sangat-dekat', 'bahu'].includes(shot.kamera) || benda?.dipegang ? 4 : 0;

  const lapisan = { warna: udara[0], gelap }, latar = { ...lapisan, kabut: berkabut ? KABUT_LATAR : 0 };
  // makin jauh di belakang makin tenggelam dalam kabut; dihitung dari z, supaya sama di setiap shot
  const jauh = (p) => (berkabut ? 0.12 + 0.5 * (1 - Math.exp(-0.3 * Math.max(0, 0.5 - p.pose.z))) : 0);
  const tokoh = (p, bagian) => {
    const q = project(cam, p.pose.x, p.pose.z), Tangan = !benda && p.properti && ambil(PROPERTI, 'Properti', p.properti).Tangan;
    const gambar = (lain) => (
      <Svg style={p.punggung ? { filter: 'blur(3px) brightness(.72)' } : undefined}>
        <Penyegar />
        <g transform={`translate(${q.x} ${q.y}) scale(${q.s})`}><Character look={p.look} pose={p.pose} cahaya={cahaya} bagian={bagian} {...lain} /></g>
      </Svg>
    );
    return (
      <React.Fragment key={bagian}>
        <Lapis {...lapisan} kabut={jauh(p)}>{gambar({ punggung: p.punggung, tangan: Tangan && <Tangan cat={(hex) => warnai(hex, cahaya)} pose={p.pose} /> })}</Lapis>
        {gelap > 0.9 && !p.punggung && bagian !== 'jauh' && gambar({ mataSaja: true })}
      </React.Fragment>
    );
  };
  const gambarBarang = (b) => {
    const { Benda } = ambil(PROPERTI, 'Properti', b.properti);
    return <group key={b.properti} position={[b.x, b.y, b.z]} rotation={[b.miring ?? 0, b.putar, 0]}><Benda t={t} /></group>;
  };
  const barang = ditaruh.map(gambarBarang);
  // `hanya` = kendaraan yang sedang dinaiki, utuh di antara kaki jauh dan badan penunggangnya
  const depan = (id, z, Latar = Depan, hanya) => (
    <Lapis key={`${shot.latar} ${id}`} {...latar}>
      <Kanvas cam={cam} kabut={udara}>
        <Cahaya t={t} suasana={shot.suasana} />
        {z !== undefined && !hanya && <mesh geometry={BIDANG} material={KEDALAMAN} position={[0, 0, z]} renderOrder={-1} />}
        {Latar && !hanya && <Latar t={t} suasana={shot.suasana} />}
        {hanya ? gambarBarang(hanya) : barang}
      </Kanvas>
    </Lapis>
  );

  const penunggang = (p, Latar) => <>{tokoh(p, 'jauh')}{depan(p.karakter, p.pose.z, Latar, p.kendaraan)}{tokoh(p, 'dekat')}</>;

  const Benda = benda?.Benda;
  const bendanya = benda && (
    <group position={[benda.x, benda.y, benda.z]} rotation={benda.dipegang ? [1.3, 0, 0] : [0, 0.05, 0]}><Benda t={t} /></group>
  );
  const sasaran = pemain.find((p) => p.karakter === shot.sasaran);
  const pusat = sasaran ? diLayar(cam, sasaran, [0, rangka(sasaran.look).kepalaY]) : { x: W / 2, y: 760 };
  // garis mengitari wajah tetapi tetap menyentuh keempat tepi layar
  pusat.y = (pusat.y + H / 2) / 2;

  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <Lapis key={shot.latar} {...latar}>
        <Kanvas cam={cam} kabut={udara} bayangan buram={buram}>
          <Cahaya t={t} suasana={shot.suasana} />
          <Belakang t={t} suasana={shot.suasana} />
          {pemain.map((p) => <TubuhBayangan key={p.karakter} {...p} />)}
          {barang}
          {benda && !benda.dipegang && !ditaruh.some((b) => b.properti === shot.sasaran) && bendanya}
        </Kanvas>
      </Lapis>
      {tertutup.length > 0 && depan('semua')}
      {tertutup.map((p) => <React.Fragment key={p.karakter}>{p.kendaraan ? penunggang(p, Depan) : <>{tokoh(p)}{depan(p.karakter, p.pose.z)}</>}</React.Fragment>)}
      {terbuka.map((p) => <React.Fragment key={p.karakter}>{p.kendaraan ? penunggang(p, null) : <>{tokoh(p)}{terhalang(p) && depan(p.karakter, p.pose.z, null)}</>}</React.Fragment>)}
      {benda?.dipegang && (
        <Lapis key="benda" {...lapisan} kabut={jauh(pemain[0])}>
          <Kanvas cam={cam} kabut={udara}><Cahaya t={t} suasana={shot.suasana} />{bendanya}</Kanvas>
          <Jari cam={cam} p={pemain[0]} cahaya={cahaya} />
        </Lapis>
      )}
      {berkabut && <Lapis {...lapisan}><KabutRendah warna={udara[0]} t={t} /></Lapis>}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(8,10,30,.5) 100%)' }} />
      {ada('garis-kejut') && <GarisKejut {...pusat} s={s} />}
    </AbsoluteFill>
  );
};
