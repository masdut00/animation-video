import React, { useId } from 'react';
import { clamp, lerp } from '../motion.js';
import { rangka, tinggiPinggul } from './pose.js';
import { lambai, lentur } from './susulan.js';

const INK = '#1d1a2b';
const GELAP = '#0a0e1e';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const campur = (a, b, u) => {
  const [p, q] = [rgb(a), rgb(b)];
  return `#${p.map((v, i) => Math.round(lerp(v, q[i], u)).toString(16).padStart(2, '0')).join('')}`;
};

// Cahaya mengalikan warna, seperti lampu berwarna. Dipakai untuk semua cat, jadi kelopak mata ikut sama.
export const warnai = (hex, cahaya) => {
  if (!cahaya) return hex;
  const l = rgb(cahaya.warna);
  const kena = `#${rgb(hex).map((v, i) => Math.round((v * l[i]) / 255).toString(16).padStart(2, '0')).join('')}`;
  return campur(hex, kena, cahaya.kuat);
};

// tekuk = arah siku (-1 kiri, 1 kanan); duluan = siku mendahului tangan; kain = ayunan bukaan lengan baju
const lengan = (sx, sy, [ex, ey], tekuk, l, duluan, kain) => {
  const dx = ex - sx, dy = ey - sy, d = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)), px = -dy / d, py = dx / d;
  const k = clamp((px * tekuk + py * 0.55) * 3, -1, 1);
  const cx = sx + dx / 2 + px * h * k * 1.35 + duluan[0], cy = sy + dy / 2 + py * h * k * 1.35 + duluan[1], q = 0.42;
  const ax = lerp(sx, cx, q), ay = lerp(sy, cy, q), bx = lerp(cx, ex, q), by = lerp(cy, ey, q);
  return { penuh: `M${sx} ${sy}Q${cx} ${cy} ${ex} ${ey}`, kain: `M${sx} ${sy}Q${ax} ${ay} ${lerp(ax, bx, q) + clamp(kain * 0.3, -5, 5)} ${lerp(ay, by, q)}` };
};

const Mata = ({ x, p, kulit, putih, r }) => {
  const id = useId();
  const o = clamp(p.mata, 0.03, 1.35), ry = r * 1.18 * Math.max(1, o), atas = -ry + 2 * ry * (1 - clamp(o));
  const px = p.lihatX * r * 0.42, py = p.lihatY * r * 0.42;
  // mata terpejam: garis lengkung ke bawah, atau ke atas saat tersenyum lebar
  if (p.mata < 0.12) return <path d={`M${x - r} 4Q${x} ${4 + lerp(16, -34, clamp(p.senyum))} ${x + r} 4`} fill="none" stroke={INK} strokeWidth="9" />;
  return (
    <g transform={`translate(${x} -8)`}>
      <clipPath id={id}><ellipse rx={r} ry={ry} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <ellipse rx={r} ry={ry} fill={putih} />
        <circle cx={px} cy={py + 2} r={r * p.pupil} fill={INK} />
        <circle cx={px + 5} cy={py - 5} r={r * p.pupil * 0.29} fill={putih} />
        <rect x={-r - 4} y={-ry - 6} width={2 * r + 8} height={atas + ry + 6} fill={kulit} />
        <line x1={-r - 4} x2={r + 4} y1={atas} y2={atas} stroke={INK} strokeWidth="8" />
      </g>
      <ellipse rx={r} ry={ry} fill="none" stroke={INK} strokeWidth="5" />
    </g>
  );
};

const Mulut = ({ p, w }) => {
  const o = p.mulut, l = 30 + 12 * Math.abs(p.senyum) - 6 * o, c = p.senyum * 16, h = o * 58;
  if (o < 0.07) return <path d={`M${-l} ${-c / 2}Q0 ${c} ${l} ${-c / 2}`} fill="none" stroke={INK} strokeWidth="8" />;
  const dasar = h * 1.15 + c * 0.5;
  return (
    <g>
      <path d={`M${-l} ${-c / 2}Q0 ${c * 0.4 - h * 0.35} ${l} ${-c / 2}Q${l * 0.8} ${dasar} 0 ${dasar}Q${-l * 0.8} ${dasar} ${-l} ${-c / 2}Z`} fill={w('#5d1f2e')} stroke={INK} strokeWidth="7" />
      {o > 0.3 && <ellipse cy={h * 0.95 + c * 0.4} rx={l * 0.45} ry={h * 0.2} fill={w('#ef7f7a')} />}
    </g>
  );
};

// Bagian baru cukup melewatkan path-nya ke lentur(d, lambai(yPangkal, yUjung, p.rambut atau p.kain, p.kembang)).
const RAMBUT = {
  jabrik: ({ p, c }) => (
    <g>
      <path d={lentur('M-150 -48C-160 -104 -118 -150 -84 -152L-92 -192L-44 -164L-28 -214L14 -166L54 -204L64 -156L112 -170L108 -128C142 -108 156 -76 150 -44C120 -84 84 -100 56 -88L40 -104L10 -84L-18 -106L-44 -82L-74 -96C-108 -92 -134 -74 -150 -48Z', lambai(-120, -214, p.rambut * 1.8, p.kembang))} fill={c.rambut} stroke={INK} strokeWidth="11" />
      <path d="M-104 -122Q-84 -140 -58 -142" fill="none" stroke="#fff" strokeWidth="8" opacity=".3" />
    </g>
  ),
  'belah-samping': ({ p, c }) => (
    <g>
      <path d={lentur('M-156 -26C-172 -122 -92 -178 0 -174C96 -176 170 -118 156 -26C140 -58 126 -78 104 -92C50 -74 -34 -78 -78 -112C-104 -92 -140 -64 -156 -26Z', lambai(-112, -26, p.rambut, p.kembang))} fill={c.rambut} stroke={INK} strokeWidth="11" />
      <path d="M-104 -126Q-62 -156 -6 -154" fill="none" stroke="#fff" strokeWidth="8" opacity=".3" />
    </g>
  ),
  kerudung: ({ p, c, fx }) => {
    const x = fx * 0.6;
    return (
      <g>
        <path d={`M${x - 104} -70C${x - 84} -128 ${x + 84} -128 ${x + 104} -70C${x + 72} -96 ${x + 26} -100 ${x} -88C${x - 26} -100 ${x - 72} -96 ${x - 104} -70Z`} fill={c.rambut} stroke={INK} strokeWidth="6" />
        <path fillRule="evenodd" d={`${lentur('M-170 14C-184 -112 -100 -176 0 -176S184 -112 170 14C162 104 98 170 0 172C-98 170 -162 104 -170 14Z', lambai(14, 172, p.rambut * 0.7, p.kembang))}M${x - 122} 6a122 113 0 1 0 244 0a122 113 0 1 0 -244 0Z`} fill={c.kerudung} stroke={INK} strokeWidth="11" />
        <path d={`M${x - 138} -34Q${x - 118} -118 ${x - 30} -138M${x - 134} 62Q${x - 104} 118 ${x - 44} 138`} fill="none" stroke="#fff" strokeWidth="8" opacity=".28" />
        <path d={`M${x + 40} 134Q${x + 104} 110 ${x + 132} 50`} fill="none" stroke={INK} strokeWidth="6" opacity=".35" />
      </g>
    );
  },
};

const badanBiasa = ({ lebar: l, tinggi: h }) =>
  `M${-82 * l} ${-60 * h}C${-100 * l} ${-160 * h} ${-72 * l} ${-232 * h} 0 ${-232 * h}S${100 * l} ${-160 * h} ${82 * l} ${-60 * h}C${76 * l} ${6 * h} ${-76 * l} ${6 * h} ${-82 * l} ${-60 * h}Z`;

// Tepi atas celana = ujung baju, jadi baju mengayun tanpa mengubah siluet badan.
const Celana = ({ p, c }) => <path d={lentur('M-120 -40Q0 -14 120 -40L120 20L-120 20Z', (x, y) => (y > 0 ? [x, y] : lambai(-150, -40, p.kain * 0.8, p.kembang)(x, y)))} fill={c.celana} stroke={INK} strokeWidth="7" />;

const BAJU = {
  'kaus-garis': {
    bentuk: badanBiasa,
    Isi: ({ p, c }) => (
      <g>
        <g fill={c.motif} opacity=".92"><path d="M-120 -128Q0 -104 120 -128V-104Q0 -80 -120 -104Z" /><path d="M-120 -88Q0 -64 120 -88V-76Q0 -52 -120 -76Z" /></g>
        <Celana p={p} c={c} />
      </g>
    ),
  },
  kemeja: {
    bentuk: badanBiasa,
    Isi: ({ p, c, fx }) => (
      <g>
        <path d={`M${fx * 0.5} -232V10`} stroke={campur(c.baju2, INK, 0.45)} strokeWidth="5" />
        {[-150, -110, -70].map((y) => <circle key={y} cx={fx * 0.5 + 11} cy={y} r="5" fill={c.motif} />)}
        <path d={`M${fx * 0.5 - 44} -226L${fx * 0.5} -178L${fx * 0.5 + 44} -226`} fill={campur(c.baju, '#ffffff', 0.22)} stroke={INK} strokeWidth="6" />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  daster: {
    rok: true,
    bentuk: ({ lebar: l, tinggi: h, kaki }, p) => {
      // duduk di lantai: ujung rok berhenti di lantai
      const y = lerp(0.42 * kaki, Math.min(62, p.dudukan * 100 - 22), p.duduk), x = lerp(112, 122, p.duduk) * l;
      const d = `M${-x} ${y}C${-88 * l} ${-20 * h} ${-104 * l} ${-232 * h} 0 ${-232 * h}S${88 * l} ${-20 * h} ${x} ${y}Q0 ${y + 24} ${-x} ${y}Z`;
      return lentur(d, lambai(-70 * h, y, p.kain * (1 - 0.6 * p.duduk), p.kembang));
    },
    Isi: ({ p, c }) => (
      <g fill={c.motif}>
        {[-150, -96, -42, 12, 66, 120].flatMap((y, i) => [-105, -63, -21, 21, 63, 105].map((x) => (
          <circle key={`${x} ${y}`} cx={lambai(-70, 120, p.kain * (1 - 0.6 * p.duduk))(x + (i % 2) * 21, y)[0]} cy={y} r="6.5" opacity=".75" />
        )))}
      </g>
    ),
  },
};

const AKSESORI = {
  kacamata: ({ p, w }) => (
    <g transform="translate(0 -6)" fill={w('#dff6ff')} fillOpacity=".14" stroke="#2b2740" strokeWidth="8">
      <circle cx={-49 + p.toleh * 5} r="43" /><circle cx={49 + p.toleh * 5} r="43" />
      <path d={`M${-6 + p.toleh * 5} -4Q${p.toleh * 5} -12 ${6 + p.toleh * 5} -4`} fill="none" />
    </g>
  ),
  'kacamata-baca': ({ p, w }) => (
    <g transform={`translate(${p.toleh * 7} 14)`} fill={w('#dff6ff')} fillOpacity=".22" stroke={w('#8a5a2b')} strokeWidth="6">
      {[-46, 46].map((x) => <path key={x} d={`M${x - 35} 0H${x + 35}Q${x + 33} 31 ${x} 31Q${x - 33} 31 ${x - 35} 0Z`} />)}
      <path d="M-11 2Q0 -7 11 2" fill="none" />
    </g>
  ),
  keriput: () => (
    <g fill="none" stroke={INK} strokeWidth="5" opacity=".5">
      {[-1, 1].map((s) => <path key={s} transform={`scale(${s} 1)`} d="M84 2L97 -4M85 13L98 15M62 56Q76 70 70 88" />)}
          </g>
  ),
};

const pilih = (peta, jenis, nama) => {
  if (!peta[nama]) throw new Error(`${jenis} "${nama}" belum ada di Character.jsx.`);
  return peta[nama];
};

// `bagian`: penunggang kendaraan digambar dua kali, 'jauh' = kaki di balik kendaraan, 'dekat' = sisanya.
// Digambar dengan telapak kaki di (0,0). Pose sudah dicerminkan menurut hadap, jadi jangan dibalik lagi.
export const Character = ({ look, pose: p, skala = 1, mataSaja = false, punggung = false, cahaya, tangan, bagian }) => {
  const u = useId(), b = rangka(look), w = (hex) => warnai(hex, cahaya);
  const motif = look.warna.motif ?? campur(look.warna.baju, '#ffffff', 0.85);
  const c = Object.fromEntries(Object.entries({ ...look.warna, motif }).map(([k, v]) => [k, w(v)]));
  const Rambut = pilih(RAMBUT, 'Rambut', look.rambut);
  const { bentuk, Isi, rok } = pilih(BAJU, 'Baju', look.baju);

  const fx = p.toleh * 40, fy = p.angguk * 22, hx = p.pinggulX, hy = -tinggiPinggul(b, p), sq = p.tekan;
  const keBadan = `translate(${hx} ${hy}) rotate(${p.miring}) scale(${1 + sq * 0.7} ${1 - sq})`;
  const keKepala = `translate(0 ${b.leherY}) rotate(${p.kepala}) translate(0 ${b.kepalaY - b.leherY + 9 * p.angguk}) scale(${b.kepala})`;
  const mata = (
    <g transform={`translate(${fx} ${fy})`}>
      {[-47, 47].map((x) => (
        <Mata key={x} x={x + p.toleh * 5} p={p} kulit={mataSaja ? GELAP : c.kulit} putih={mataSaja ? '#ffffff' : w('#ffffff')}
          r={look.aksesori.some((a) => a.startsWith('kacamata')) ? 28 : 33} />
      ))}
    </g>
  );
  if (mataSaja) return <g transform={`scale(${skala})`} strokeLinecap="round"><g transform={keBadan}><g transform={keKepala}>{mata}</g></g></g>;

  // 0 = menghadap kamera, 1 atau -1 = badan menyamping: pangkal kaki merapat dan kedua siku mengarah ke belakang
  const sisi = (p.kakiL[2] + p.kakiR[2]) / 2;
  const kaki = [[-1, p.kakiL], [1, p.kakiR]].map(([s, [x, y, arah, putar]]) => {
    // telapak berputar di ujung jari saat tumit terangkat, di tumit saat ujung jari terangkat
    const poros = putar > 0 ? 28 : -12, r0 = (putar * Math.PI) / 180, ax = poros + (Math.cos(r0) * -poros - Math.sin(r0) * -14), ay = Math.sin(r0) * -poros + Math.cos(r0) * -14;
    const px = hx + s * lerp(34, 13, Math.abs(sisi)) * b.lebar, py = hy - 6 - 5 * s * p.berat, tx = x + ax * arah, ty = y - p.udara + ay;
    // tekukan sebanding dengan pemendekan kaki; saat duduk lutut maju ke arah penonton
    const tekuk = Math.max(0, 1 - (ty - py) / (b.kaki - 8)) * 230 * (1 - p.duduk);
    const lx = lerp((px + tx) / 2 + (arah || s) * tekuk, hx + (arah * 80 + s * 8 * Math.abs(sisi)) * b.lebar, p.duduk);
    const ly = lerp((py + ty) / 2, hy + 14, p.duduk);
    const r = 0.9 * p.duduk;
    return {
      s, x, y: y - p.udara, arah, poros, putar, lx, ly,
      d: `M${px} ${py}C${lerp((px + 2 * lx) / 3, lx, r)} ${lerp((py + 2 * ly) / 3, ly, r)} ${lerp((tx + 2 * lx) / 3, lx, r)} ${lerp((ty + 2 * ly) / 3, ly, r)} ${tx} ${ty}`,
    };
  });
  const kakiDepan = p.duduk > 0.5 && !rok;
  const kakiJauh = p.hadap > 0 ? -1 : 1;
  const Kaki = kaki.filter((k) => !bagian || (k.s === kakiJauh) === (bagian === 'jauh')).map((k) => (
    <g key={k.s}>
      {[[30, INK, 25], [13, c.celana, 16.5]].map(([tebal, cat, lutut]) => (
        <g key={cat}>
          <path d={k.d} fill="none" stroke={cat} strokeWidth={tebal} />
          {kakiDepan && <circle cx={k.lx - k.s * 5} cy={k.ly + 5} r={lutut * p.duduk} fill={cat} />}
        </g>
      ))}
      {/* telapak yang berbalik tetap terlihat dari depan */}
      <path d="M-18 -4q2 -24 24 -22q28 2 34 22z" transform={`translate(${k.x} ${k.y}) scale(${(k.arah < 0 ? -1 : 1) * Math.max(0.5, Math.abs(k.arah))} 1) rotate(${k.putar} ${k.poros} 0)`} fill={c.sepatu} stroke={INK} strokeWidth="9" />
    </g>
  ));
  if (bagian === 'jauh') return <g transform={`scale(${skala})`} strokeLinecap="round" strokeLinejoin="round">{Kaki}</g>;
  const siluet = bentuk(b, p);
  const depan = p.hadap > 0 ? 'tanganR' : 'tanganL';

  return (
    <g transform={`scale(${skala})`} strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <radialGradient id={`${u}h`} cx=".36" cy=".3" r=".85"><stop offset="0" stopColor={w('#fff6e6')} /><stop offset=".45" stopColor={c.kulit} /><stop offset="1" stopColor={c.kulit2} /></radialGradient>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stopColor={c.baju} /><stop offset="1" stopColor={c.baju2} /></linearGradient>
        <radialGradient id={`${u}s`}><stop offset="0" stopColor="#0b1020" stopOpacity=".6" /><stop offset="1" stopColor="#0b1020" stopOpacity="0" /></radialGradient>
        <clipPath id={`${u}c`}><path d={siluet} /></clipPath>
      </defs>
      {!bagian && <ellipse cx="26" cy="2" rx={150 * b.lebar - p.udara * 0.5} ry={24 - p.udara * 0.08} fill={`url(#${u}s)`} />}
      {!kakiDepan && Kaki}
      <g transform={keBadan}>
        <g clipPath={`url(#${u}c)`}>
          <rect x={-200 * b.lebar} y={-240 * b.tinggi} width={400 * b.lebar} height={240 * b.tinggi + 200} fill={`url(#${u}b)`} />
          <g transform={`scale(${b.lebar} ${b.tinggi})`}>
            <Isi p={p} c={c} fx={fx} />
            <path d="M96 -220Q46 -100 78 10V200H200V-220Z" fill="#141031" opacity=".2" />
          </g>
        </g>
        <path d={siluet} fill="none" stroke={INK} strokeWidth="12" />
        {c.kerudung && look.rambut === 'kerudung' && (
          <path d={lentur(`M${-70 * b.lebar} ${-222 * b.tinggi}C${-104 * b.lebar} ${-150 * b.tinggi} ${-62 * b.lebar} ${-84 * b.tinggi} 0 ${-74 * b.tinggi}C${62 * b.lebar} ${-84 * b.tinggi} ${104 * b.lebar} ${-150 * b.tinggi} ${70 * b.lebar} ${-222 * b.tinggi}Z`, lambai(-200 * b.tinggi, -74 * b.tinggi, p.kain, p.kembang))} fill={c.kerudung} stroke={INK} strokeWidth="10" />
        )}
      </g>
      {kakiDepan && Kaki}
      <g transform={keBadan}>
        <g transform={keKepala}>
          <ellipse rx="158" ry="146" fill={punggung ? c[look.rambut] ?? c.rambut : `url(#${u}h)`} stroke={INK} strokeWidth="13" />
          {!punggung && (
            <g>
              <path d="M-128 -40Q-112 -104 -50 -122" fill="none" stroke="#fff" strokeWidth="9" opacity=".55" />
              {[-96, 96].map((x) => <ellipse key={x} cx={x + fx * 0.8} cy={42 + fy} rx={24 + 6 * p.pipi} ry={14 + 5 * p.pipi} fill={w('#ff6f5e')} opacity={0.32 + 0.38 * p.pipi} />)}
              {mata}
              <g transform={`translate(${fx} ${fy})`}>
                {look.aksesori.map((a) => { const A = pilih(AKSESORI, 'Aksesori', a); return <A key={a} p={p} w={w} />; })}
              </g>
              <g transform={`translate(${fx * 1.12 + 8 * p.serong} ${62 + fy}) rotate(${-11 * p.serong})`}><Mulut p={p} w={w} /></g>
            </g>
          )}
          <g transform={`translate(0 ${look.rambut === 'kerudung' ? 0 : 6 * p.angguk})`}><Rambut p={p} c={c} fx={fx} /></g>
          {punggung ? <ellipse cy="6" rx="148" ry="138" fill={c[look.rambut] ?? c.rambut} /> : (
            <g>
              {[-1, 1].map((s) => <path key={s} d="M-26 0Q0 -9 26 0" transform={`translate(${s * 48 + fx * 1.08} ${fy - 60 - p.alis - 8 * Math.max(0, p.serong * s)}) rotate(${-s * p.alisMiring})`} fill="none" stroke={INK} strokeWidth="11" />)}
              {p.airmata > 0.05 && [-1, 1].flatMap((k) => [0, 1, 2].map((i) => {
                const v = (p.t * 0.9 + i / 3 + (k > 0 ? 0.17 : 0)) % 1;
                return <path key={`${k} ${i}`} d="M0 -17Q13 4 0 11Q-13 4 0 -17Z" transform={`translate(${fx + k * (58 + 16 * v)} ${fy + 12 + 92 * v * v}) scale(${0.7 + 0.5 * v})`} fill={w('#8fdcff')} stroke={INK} strokeWidth="5" opacity={p.airmata * Math.min(1, 8 * v, 6 * (1 - v))} />;
              }))}
              {p.keringat > 0.05 && [0, 1].map((k) => {
                const v = (p.t * 1.5 + k * 0.5) % 1;
                return <path key={k} d="M0 -20Q15 4 0 12Q-15 4 0 -20Z" transform={`translate(${(k ? 1 : -1) * (150 + v * 34)} ${-86 + v * 110}) rotate(${k ? -22 : 22}) scale(1.25)`} fill={w('#8fdcff')} stroke={INK} strokeWidth="5" opacity={p.keringat * Math.sin(v * Math.PI)} />;
              })}
            </g>
          )}
        </g>
        {[['tanganL', -1, c.baju], ['tanganR', 1, c.baju2]].map(([k, s, warna]) => {
          const [ex, ey] = p[k], a = lengan(s * b.bahuX, b.bahuY + 6 * s * p.berat, p[k], s * (1 - Math.abs(sisi)) - sisi, b.lengan, s < 0 ? p.siku.slice(0, 2) : p.siku.slice(2), p.kain);
          return (
            <g key={k}>
              <path d={a.penuh} fill="none" stroke={INK} strokeWidth="30" /><path d={a.penuh} fill="none" stroke={c.kulit} strokeWidth="13" />
              <path d={a.kain} fill="none" stroke={INK} strokeWidth="42" strokeLinecap="butt" /><path d={a.kain} fill="none" stroke={warna} strokeWidth="25" />
              {k === depan && tangan && <g transform={`translate(${ex} ${ey})`}>{tangan}</g>}
              {k === depan && p.tunjuk > 0.05 && ['30', '13'].map((tebal, i) => (
                <path key={tebal} d={`M${ex} ${ey}l${s * 40 * p.tunjuk} ${-9 * p.tunjuk}`} fill="none" stroke={i ? c.kulit : INK} strokeWidth={tebal} />
              ))}
              <circle cx={ex} cy={ey} r="20" fill={c.kulit} stroke={INK} strokeWidth="9" />
            </g>
          );
        })}
      </g>
    </g>
  );
};
