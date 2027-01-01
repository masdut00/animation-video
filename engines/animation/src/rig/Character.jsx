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

// tekuk = arah siku (-1 kiri, 1 kanan); duluan = siku mendahului tangan; kain = ayunan bukaan lengan baju; q = bagian lengan yang tertutup baju
const lengan = (sx, sy, [ex, ey], tekuk, l, duluan, kain, q) => {
  const dx = ex - sx, dy = ey - sy, d = Math.hypot(dx, dy) || 1;
  const h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)), px = -dy / d, py = dx / d;
  const k = clamp((px * tekuk + py * 0.55) * 3, -1, 1);
  const cx = sx + dx / 2 + px * h * k * 1.35 + duluan[0], cy = sy + dy / 2 + py * h * k * 1.35 + duluan[1];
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

// Bagian yang sama di kiri dan kanan
const Dua = ({ children }) => [-1, 1].map((s) => <g key={s} transform={`scale(${s} 1)`}>{children}</g>);
const Bentuk = ({ d, cat, garis = 11, ...lain }) => <path d={d} fill={cat} stroke={INK} strokeWidth={garis} {...lain} />;
const Kilap = ({ d, kuat = 0.3 }) => <path d={d} fill="none" stroke="#fff" strokeWidth="8" opacity={kuat} />;
const Lipatan = ({ d, cat = INK, tebal = 5, kuat = 0.4 }) => <path d={d} fill="none" stroke={cat} strokeWidth={tebal} opacity={kuat} />;
// rambut yang terlihat di bawah topi
const RambutSisi = ({ c }) => <Dua><Bentuk d="M157 -6C166 -58 152 -100 122 -122L102 -98C128 -80 140 -48 142 -2Z" cat={c.rambut} garis={8} /></Dua>;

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
  cepak: ({ c }) => (
    <g>
      <Dua><path d="M156 0C158 -30 152 -52 142 -66L116 -80C130 -56 138 -30 140 0Z" fill={c.rambut} opacity=".55" /></Dua>
      <Bentuk d="M-146 -61L-146 -83L-129 -95L-123 -116L-102 -126L-88 -142L-64 -144L-45 -157L-22 -154L0 -162L22 -154L45 -157L64 -144L88 -142L102 -126L123 -116L129 -95L146 -83L146 -61Q92 -98 0 -100Q-92 -98 -146 -61Z" cat={c.rambut} />
      <Kilap d="M-92 -134Q-60 -152 -22 -156" />
    </g>
  ),
  mangkok: ({ p, c }) => (
    <g>
      <Bentuk d={lentur('M-30 -170Q-20 -206 -52 -226Q4 -228 18 -174Z', lambai(-170, -228, p.rambut * 1.8, p.kembang))} cat={c.rambut} />
      <Bentuk d={lentur('M-160 14C-184 -116 -100 -182 0 -182S184 -116 160 14L134 10C140 -40 132 -74 116 -90Q0 -104 -116 -90C-132 -74 -140 -40 -134 10Z', lambai(-90, 14, p.rambut * 0.6, p.kembang))} cat={c.rambut} />
      <Kilap d="M-116 -118Q-74 -156 -12 -158" />
    </g>
  ),
  jambul: ({ p, c }) => (
    <g>
      <Bentuk d="M-126 -88C-108 -146 -58 -164 0 -164S108 -146 126 -88C92 -122 48 -130 0 -128S-92 -122 -126 -88Z" cat={c.rambut} garis={8} />
      <Bentuk d={lentur('M-12 -168C-50 -190 -62 -224 -48 -250C-34 -226 -24 -220 -14 -218C-16 -240 -4 -262 14 -272C12 -244 18 -230 22 -218C34 -224 46 -232 58 -248C64 -216 44 -186 12 -168Z', lambai(-168, -272, p.rambut * 2, p.kembang))} cat={c.rambut} garis={9} />
      <ellipse cx="0" cy="-168" rx="21" ry="11" fill={c.penutup} stroke={INK} strokeWidth="8" />
    </g>
  ),
  ikal: ({ p, c }) => {
    const gulung = [[-146, -34, 32], [-140, -86, 40], [-100, -134, 44], [-46, -164, 46], [16, -172, 46], [72, -152, 46], [118, -112, 44], [146, -62, 38], [150, -20, 28], [-62, -106, 30], [0, -116, 32], [62, -106, 30]]
      .map(([x, y, r]) => [...lambai(-60, -200, p.rambut * 1.2, p.kembang)(x, y), r]);
    return (
      <g>
        {gulung.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r + 5} fill={INK} />)}
        {gulung.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r - 5} fill={c.rambut} />)}
        <path d="M-130 -84L0 -140L126 -80L60 -170L-60 -166Z" fill={c.rambut} />
        <Lipatan d="M-112 -128q14 -22 34 -12M-34 -158q18 -18 36 -2M54 -148q20 -10 32 8M104 -92q20 -2 24 16" cat="#ffffff" tebal={7} kuat={0.25} />
      </g>
    );
  },
  cepol: ({ c }) => (
    <g>
      <Bentuk d="M-158 -8C-178 -118 -96 -176 0 -176S178 -118 158 -8C152 -56 128 -86 92 -100Q36 -116 4 -142Q-30 -112 -92 -100C-128 -86 -152 -56 -158 -8Z" cat={c.rambut} />
      <Kilap d="M-118 -112Q-82 -148 -30 -156" />
    </g>
  ),
  rol: ({ p, c }) => (
    <g>
      <Bentuk d="M-160 4C-180 -112 -98 -170 0 -170S180 -112 160 4C150 -46 134 -78 108 -92Q0 -110 -108 -92C-134 -78 -150 -46 -160 4Z" cat={c.rambut} />
      {[-68, -34, 0, 34, 68].map((a) => (
        <g key={a} transform={`rotate(${a + p.rambut * 0.25}) translate(0 ${-168 - 3 * p.kembang})`}>
          <rect x="-38" y="-26" width="76" height="50" rx="22" fill={c.penutup} stroke={INK} strokeWidth="10" />
          <Lipatan d="M-16 -20V18M0 -21V19M16 -20V18" />
        </g>
      ))}
    </g>
  ),
  kuncir: ({ p, c }) => (
    <g>
      <Bentuk d={lentur('M-158 -14C-176 -120 -96 -174 0 -174S176 -120 158 -14C150 -50 138 -76 120 -88L84 -70L62 -92L26 -72L0 -94L-28 -72L-62 -92L-86 -70L-120 -88C-138 -76 -150 -50 -158 -14Z', lambai(-94, -66, p.rambut * 0.5, p.kembang))} cat={c.rambut} />
      <Lipatan d="M0 -172V-112" />
      <Kilap d="M-116 -118Q-80 -150 -28 -154" />
    </g>
  ),
  panjang: ({ p, c }) => (
    <g>
      <Bentuk d={lentur('M-160 30C-182 -112 -98 -176 0 -176S182 -112 160 30C150 -30 144 -62 122 -84C60 -76 -6 -96 -44 -132C-62 -98 -98 -76 -128 -66C-146 -34 -152 -4 -160 30Z', lambai(-84, 30, p.rambut * 0.6, p.kembang))} cat={c.rambut} />
      <path d="M-148 -84C-112 -168 112 -168 148 -84" fill="none" stroke={INK} strokeWidth="29" /><path d="M-148 -84C-112 -168 112 -168 148 -84" fill="none" stroke={c.penutup} strokeWidth="13" />
      <Kilap d="M-70 -164Q-36 -172 0 -170" />
    </g>
  ),
  gerai: ({ p, c }) => (
    <g>
      <Bentuk d={lentur('M10 -180C-104 -190 -174 -126 -166 -20C-162 80 -174 170 -156 262L-128 214L-112 276L-88 196C-82 120 -112 30 -104 -44C-92 -104 -44 -146 10 -180Z', lambai(-120, 276, p.rambut * 0.8, p.kembang))} cat={c.rambut} />
      <Bentuk d={lentur('M-10 -180C104 -190 174 -126 166 -20C162 80 178 160 158 286L132 226L108 300L78 206C70 120 112 30 104 -44C92 -104 44 -146 -10 -180Z', lambai(-120, 300, p.rambut, p.kembang))} cat={c.rambut} />
      <Lipatan d={lentur('M-120 -90C-146 -20 -132 90 -138 190M100 -100C118 -20 104 90 124 200', lambai(-120, 276, p.rambut * 0.9, p.kembang))} cat="#8d98c8" kuat={0.28} />
    </g>
  ),
  peci: ({ c }) => (
    <g>
      <RambutSisi c={c} />
      <Bentuk d="M-141 -76C-140 -136 -132 -188 -116 -210Q0 -234 116 -210C132 -188 140 -136 141 -76Q0 -128 -141 -76Z" cat={c.penutup} />
      <Lipatan d="M-116 -206Q0 -180 116 -206" cat="#ffffff" kuat={0.22} />
      <Kilap d="M-112 -120Q-106 -160 -98 -184" kuat={0.22} />
    </g>
  ),
  kopiah: ({ c }) => (
    <g>
      <RambutSisi c={c} />
      <Bentuk d="M-145 -70C-150 -158 -90 -206 0 -206S150 -158 145 -70Q0 -126 -145 -70Z" cat={c.penutup} />
      <Lipatan d="M-146 -98Q0 -152 146 -98M-132 -126L-108 -144L-84 -142L-58 -160L-30 -156L0 -170L30 -156L58 -160L84 -142L108 -144L132 -126" cat={c.motif} kuat={0.8} />
    </g>
  ),
  blangkon: ({ c }) => (
    <g>
      <RambutSisi c={c} />
      <Bentuk d="M-154 -52C-164 -140 -94 -192 0 -192S164 -140 154 -52Q88 -114 0 -114Q-88 -114 -154 -52Z" cat={c.penutup} />
      <g fill={c.motif} opacity=".8">{[[-112, -112], [-84, -144], [-46, -166], [0, -174], [46, -166], [84, -144], [112, -112], [-62, -128], [62, -128]].map(([x, y]) => <path key={x} d={`M${x} ${y - 9}L${x + 9} ${y}L${x} ${y + 9}L${x - 9} ${y}Z`} />)}</g>
      <Bentuk d="M-154 -52C-150 -96 -84 -132 0 -156C84 -132 150 -96 154 -52Q104 -96 0 -118Q-104 -96 -154 -52Z" cat={campur(c.penutup, INK, 0.25)} garis={8} />
      <Lipatan d="M-128 -80Q-60 -116 0 -136Q60 -116 128 -80" cat={c.motif} kuat={0.7} />
    </g>
  ),
  iket: ({ p, c }) => (
    <g>
      <RambutSisi c={c} />
      <g transform={`rotate(${p.rambut * 1.6} 140 -88)`}><Bentuk d="M132 -100L214 -150L206 -98L234 -58L136 -72Z" cat={c.penutup} garis={9} /></g>
      <Bentuk d="M-150 -62C-146 -124 -90 -160 -44 -170L-14 -248L74 -172C120 -156 148 -122 150 -62Q88 -112 0 -114Q-88 -112 -150 -62Z" cat={c.penutup} />
      <Lipatan d="M-14 -240L-20 -160L62 -170M-146 -84Q-84 -136 0 -138Q84 -136 146 -84" cat={c.motif} kuat={0.8} />
      <g fill={c.motif}>{[-104, -62, -20, 22, 64, 106].map((x) => <circle key={x} cx={x} cy={-124 + Math.abs(x) * 0.22} r="5" />)}</g>
    </g>
  ),
  udeng: ({ p, c }) => (
    <g>
      <RambutSisi c={c} />
      <Bentuk d="M-122 -110C-104 -164 -58 -184 0 -184S104 -164 122 -110Z" cat={c.rambut} />
      <Bentuk d="M-156 -52C-158 -106 -106 -138 -46 -142L66 -172C126 -154 158 -108 156 -52Q90 -108 0 -112Q-90 -108 -156 -52Z" cat={c.penutup} />
      <g transform={`rotate(${p.rambut * 0.8} 0 -130)`}><Bentuk d="M-10 -124C-44 -160 -52 -206 -34 -244C-20 -212 -8 -204 2 -198C2 -226 16 -254 40 -266C40 -230 40 -168 14 -124Z" cat={c.penutup} garis={9} /></g>
      <ellipse cx="2" cy="-126" rx="24" ry="16" fill={c.motif} stroke={INK} strokeWidth="8" />
      <Lipatan d="M-146 -78Q-84 -124 -30 -130M34 -132Q90 -124 146 -78" cat={c.motif} tebal={8} kuat={0.9} />
    </g>
  ),
  helm: ({ c }) => (
    <g>
      <Lipatan d="M-128 84Q0 214 128 84" tebal={9} kuat={0.85} />
      <Bentuk d="M-176 40C-198 -122 -114 -212 0 -212S198 -122 176 40C172 84 150 102 124 98L118 50C136 -6 130 -62 106 -90Q0 -112 -106 -90C-130 -62 -136 -6 -118 50L-124 98C-150 102 -172 84 -176 40Z" cat={c.penutup} />
      <path d="M-30 -204Q0 -210 30 -204L24 -150Q0 -154 -24 -150Z" fill={c.motif} />
      <Bentuk d="M-136 -92C-128 -168 128 -168 136 -92Q0 -136 -136 -92Z" cat={campur(c.penutup, INK, 0.72)} garis={9} />
      <Kilap d="M-104 -118Q-60 -142 -10 -144" kuat={0.5} />
      <Kilap d="M-152 -60Q-140 -132 -88 -172" kuat={0.45} />
    </g>
  ),
  'topi-hansip': ({ c }) => (
    <g>
      <RambutSisi c={c} />
      <Bentuk d="M-136 -84L-166 -168Q-160 -196 -112 -204Q0 -228 112 -204Q160 -196 166 -168L136 -84Q0 -128 -136 -84Z" cat={c.penutup} />
      <path d="M-140 -98Q0 -142 140 -98L136 -84Q0 -128 -136 -84Z" fill={campur(c.penutup, INK, 0.5)} />
      <path d="M0 -190L20 -180V-160Q18 -142 0 -134Q-18 -142 -20 -160V-180Z" fill={c.motif} stroke={INK} strokeWidth="7" />
      <Bentuk d="M-128 -92Q0 -140 128 -92Q64 -88 0 -90Q-64 -88 -128 -92Z" cat={campur(c.penutup, INK, 0.7)} garis={8} />
    </g>
  ),
  'kerudung-panjang': ({ p, c, fx }) => {
    const x = fx * 0.6;
    return (
      <g>
        <path fillRule="evenodd" d={`${lentur('M-164 30C-186 -96 -118 -170 0 -194C118 -170 186 -96 164 30C158 112 92 176 0 178C-92 176 -158 112 -164 30Z', lambai(30, 178, p.rambut * 0.7, p.kembang))}M${x - 120} 4a120 112 0 1 0 240 0a120 112 0 1 0 -240 0Z`} fill={c.kerudung} stroke={INK} strokeWidth="11" />
        <Kilap d={`M${x - 134} -40Q${x - 112} -118 ${x - 26} -148`} />
        <Lipatan d={`M${x - 128} 66Q${x - 60} 158 ${x + 70} 128M${x + 134} 30Q${x + 120} 100 ${x + 50} 140`} />
      </g>
    );
  },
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

// Lapisan di belakang kepala dan badan
const RAMBUT_BELAKANG = {
  cepol: ({ p, c }) => (
    <g transform={`rotate(${p.rambut * 0.5} 0 -150)`}>
      <circle cy="-206" r="54" fill={c.rambut} stroke={INK} strokeWidth="11" /><Lipatan d="M-30 -214Q0 -244 30 -214M-22 -190Q4 -214 26 -192" cat="#ffffff" kuat={0.25} />
    </g>
  ),
  kuncir: ({ p, c }) => [-1, 1].map((s) => (
    <g key={s} transform={`scale(${s} 1)`}>
      <Bentuk d={lentur('M140 -92C196 -150 250 -120 246 -50C244 10 234 50 204 78C206 30 184 -10 140 -52Z', lambai(-90, 78, p.rambut * 1.6 * s, p.kembang))} cat={c.rambut} />
      <Bentuk d="M158 -74L190 -118L206 -84L176 -58Z" cat={c.penutup} garis={8} />
    </g>
  )),
  panjang: ({ p, c }) => <Bentuk d={lentur('M-156 -40C-170 -130 -90 -170 0 -170S170 -130 156 -40C176 60 184 170 168 268Q130 296 92 276Q40 300 0 280Q-44 300 -92 276Q-132 296 -168 268C-184 170 -176 60 -156 -40Z', lambai(-20, 290, p.rambut * 0.9, p.kembang))} cat={c.rambut} />,
  gerai: ({ p, c }) => <Bentuk d={lentur('M-156 -40C-176 -140 -90 -186 0 -186S176 -140 156 -40C186 80 206 240 186 400L154 356L136 424L96 366L58 436L8 372L-44 430L-86 364L-126 418L-150 350L-188 392C-204 240 -186 80 -156 -40Z', lambai(-20, 430, p.rambut, p.kembang))} cat={c.rambut} />,
  // mondolan di tengkuk, mengintip di sisi yang berlawanan dengan arah menoleh
  blangkon: ({ c, fx }) => <Bentuk d={`M${-152 * Math.tanh(fx / 9) - 34} -58a34 30 0 1 0 68 0a34 30 0 1 0 -68 0Z`} cat={c.penutup} />,
};
// dari belakang, topi tetap terlihat utuh
const TOPI = ['peci', 'kopiah', 'blangkon', 'iket', 'udeng', 'helm', 'topi-hansip'];

// Ujung kerudung di dada: [path, y terbawah] untuk lebar l dan tinggi h
const DADA = {
  kerudung: [(l, h) => `M${-70 * l} ${-222 * h}C${-104 * l} ${-150 * h} ${-62 * l} ${-84 * h} 0 ${-74 * h}C${62 * l} ${-84 * h} ${104 * l} ${-150 * h} ${70 * l} ${-222 * h}Z`, -74],
  'kerudung-panjang': [(l, h) => `M${-76 * l} ${-222 * h}C${-122 * l} ${-150 * h} ${-104 * l} ${-66 * h} ${-26 * l} ${-34 * h}Q${4 * l} ${-22 * h} ${30 * l} ${-44 * h}C${100 * l} ${-84 * h} ${116 * l} ${-150 * h} ${76 * l} ${-222 * h}Z`, -26],
};

const badanBiasa = ({ lebar: l, tinggi: h }) =>
  `M${-82 * l} ${-60 * h}C${-100 * l} ${-160 * h} ${-72 * l} ${-232 * h} 0 ${-232 * h}S${100 * l} ${-160 * h} ${82 * l} ${-60 * h}C${76 * l} ${6 * h} ${-76 * l} ${6 * h} ${-82 * l} ${-60 * h}Z`;

// Tepi atas celana = ujung baju, jadi baju mengayun tanpa mengubah siluet badan.
const Celana = ({ p, c }) => <path d={lentur('M-120 -40Q0 -14 120 -40L120 20L-120 20Z', (x, y) => (y > 0 ? [x, y] : lambai(-150, -40, p.kain * 0.8, p.kembang)(x, y)))} fill={c.celana} stroke={INK} strokeWidth="7" />;

const Belahan = ({ fx, c }) => <path d={`M${fx * 0.5} -232V10`} stroke={campur(c.baju2, INK, 0.45)} strokeWidth="5" />;
const Kancing = ({ fx, c, y = [-150, -110, -70] }) => y.map((v) => <circle key={v} cx={fx * 0.5 + 11} cy={v} r="5" fill={c.motif} />);
const Kerah = ({ fx, c, cat = campur(c.baju, '#ffffff', 0.22) }) => <path d={`M${fx * 0.5 - 44} -226L${fx * 0.5} -178L${fx * 0.5 + 44} -226`} fill={cat} stroke={INK} strokeWidth="6" />;
const Saku = ({ x, y = -140, cat = 'none' }) => <path d={`M${x - 19} ${y}H${x + 19}V${y + 34}Q${x} ${y + 42} ${x - 19} ${y + 34}Z`} fill={cat} stroke={INK} strokeWidth="5" />;

// kawung: empat kelopak yang berulang
const KAWUNG = [-190, -150, -110, -70, -30, 10, 50, 90, 130, 170].flatMap((y, i) => [-100, -60, -20, 20, 60, 100].map((x) => `M${x + (i % 2) * 20} ${y}q9 -9 0 -19q-9 10 0 19q9 9 0 19q-9 -10 0 -19q9 9 19 0q-10 -9 -19 0q-9 9 -19 0q10 -9 19 0`)).join('');

// Rok, sarung, dan gamis: pinggang lalu lurus ke ujung (panjang = bagian kaki yang tertutup). Ujungnya ikut melebar saat kaki melangkah.
const ujungRok = (panjang, b, p) => lerp(panjang * b.kaki, Math.min(62 + (panjang - 0.42) * b.kaki, p.dudukan * 100 - 22), p.duduk);
const ayunRok = (y0, y1, p) => lambai(y0, y1, p.kain * (1 - 0.6 * p.duduk), p.kembang);
const rok = (panjang, lebar) => (b, p) => {
  const { lebar: l, tinggi: h } = b, y = ujungRok(panjang, b, p), kaki = [p.kakiL[0], p.kakiR[0]].map((x) => panjang * (x - p.pinggulX) * (1 - p.duduk));
  const x = lerp(lebar, Math.max(lebar, 108), p.duduk) * l, kiri = Math.min(-x, Math.min(...kaki) - 24), kanan = Math.max(x, Math.max(...kaki) + 24);
  const d = `M${kiri} ${y}C${kiri * 0.98} ${y * 0.4} ${-100 * l} ${-14 * h} ${-86 * l} ${-62 * h}C${-102 * l} ${-160 * h} ${-72 * l} ${-232 * h} 0 ${-232 * h}S${102 * l} ${-160 * h} ${86 * l} ${-62 * h}C${100 * l} ${-14 * h} ${kanan * 0.98} ${y * 0.4} ${kanan} ${y}Q0 ${y + 22} ${kiri} ${y}Z`;
  return lentur(d, ayunRok(-60 * h, y, p));
};
// kain di bawah pinggang, dengan garis lipatan yang ikut mengayun
const KainRok = ({ p, c, b, panjang, garis, datar = [], cat = c.celana, warna = INK, kuat = 0.3 }) => {
  const y = ujungRok(panjang, b, p) / b.tinggi, geser = ayunRok(-60, y, p);
  return (
    <g>
      <path d={`M-160 -56Q0 -36 160 -56V${y + 60}H-160Z`} fill={cat} stroke={INK} strokeWidth="7" />
      <Lipatan d={garis.map((x) => lentur(`M${x} -50C${x * 1.08} ${y * 0.2} ${x * 1.2} ${y * 0.6} ${x * 1.3} ${y + 24}`, geser)).join('')} cat={warna} kuat={kuat} />
      {datar.length > 0 && <Lipatan d={datar.map((k) => lentur(`M-170 ${y * k - 12}Q0 ${y * k + 14} 170 ${y * k - 12}`, geser)).join('')} cat={warna} kuat={kuat} />}
    </g>
  );
};
const PETAK = [-78, -52, -26, 0, 26, 52, 78];

// lengan: 0..1 bagian lengan yang tertutup baju. kaki: 'kulit' tanpa celana, 'pendek' celana selutut, 'tutup' tidak terlihat.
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
        <Belahan fx={fx} c={c} />
        <Kancing fx={fx} c={c} />
        <Kerah fx={fx} c={c} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  kaus: {
    bentuk: badanBiasa,
    Isi: ({ p, c, fx }) => (
      <g>
        <Bentuk d={`M${fx * 0.5 - 40} -236Q${fx * 0.5} -184 ${fx * 0.5 + 40} -236Z`} cat={c.kulit} garis={6} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  polo: {
    bentuk: badanBiasa,
    Isi: ({ p, c, fx }) => (
      <g>
        <path d="M-120 -128Q0 -106 120 -128V-94Q0 -72 -120 -94Z" fill={c.motif} />
        <Lipatan d={`M${fx * 0.5} -190V-134`} kuat={0.8} />
        <Kancing fx={fx} c={c} y={[-166, -146]} />
        <Kerah fx={fx} c={c} cat={c.motif} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  batik: {
    bentuk: badanBiasa,
    Isi: ({ p, c, fx }) => (
      <g>
        <path d={KAWUNG} fill={c.motif} opacity=".85" />
        <Belahan fx={fx} c={c} />
        <Kerah fx={fx} c={c} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  lurik: {
    bentuk: badanBiasa,
    Isi: ({ p, c, fx }) => (
      <g>
        <Lipatan d={[-88, -66, -44, -22, 22, 44, 66, 88].map((x) => `M${x * 0.7} -236Q${x * 1.2} -110 ${x} 10`).join('')} cat={c.motif} tebal={7} kuat={0.9} />
        <Belahan fx={fx} c={c} />
        <Kancing fx={fx} c={c} y={[-176, -140, -104, -68]} />
        <Bentuk d={`M${fx * 0.5 - 46} -238L${fx * 0.5 - 36} -204Q${fx * 0.5} -190 ${fx * 0.5 + 36} -204L${fx * 0.5 + 46} -238Z`} cat={c.baju2} garis={6} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  jaket: {
    bentuk: badanBiasa, lengan: 0.82,
    Isi: ({ p, c, fx }) => (
      <g>
        <path d="M-130 -240H130V-150Q0 -126 -130 -150Z" fill={campur(c.baju2, INK, 0.25)} />
        <path d="M-120 -112Q0 -90 120 -112V-88Q0 -66 -120 -88Z" fill={c.motif} />
        <Lipatan d={`M${fx * 0.5} -232V10`} cat={c.motif} tebal={6} kuat={1} />
        <Bentuk d={`M${fx * 0.5 - 56} -238L${fx * 0.5 - 40} -192L${fx * 0.5} -178L${fx * 0.5 + 40} -192L${fx * 0.5 + 56} -238Z`} cat={c.baju} garis={6} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  hoodie: {
    bentuk: badanBiasa, lengan: 0.82,
    Isi: ({ p, c, fx }) => (
      <g>
        <Bentuk d="M-50 -46L-34 -100H34L50 -46Z" cat={campur(c.baju, INK, 0.12)} garis={6} />
        <Bentuk d={`M-92 -240Q${fx * 0.5 - 70} -170 ${fx * 0.5} -168Q${fx * 0.5 + 70} -170 92 -240Z`} cat={c.baju2} garis={7} />
        <Lipatan d={`M${fx * 0.5 - 18} -176V-128M${fx * 0.5 + 18} -176V-118`} cat={c.motif} tebal={6} kuat={1} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  flanel: {
    bentuk: badanBiasa, lengan: 0.6,
    Isi: ({ p, c, fx }) => (
      <g>
        <Lipatan d="M-120 -178H120M-120 -138H120M-120 -98H120M-120 -58H120M-78 -240V20M-48 -240V20M48 -240V20M78 -240V20" cat={c.motif} tebal={8} kuat={0.45} />
        <Bentuk d={`M${fx * 0.5 - 30} -240L${fx * 0.5 - 24} 20H${fx * 0.5 + 24}L${fx * 0.5 + 30} -240Z`} cat={campur(c.baju, '#ffffff', 0.88)} garis={7} />
        <Bentuk d={`M${fx * 0.5 - 58} -238L${fx * 0.5 - 28} -174L${fx * 0.5 - 24} -238Z`} cat={c.baju} garis={6} /><Bentuk d={`M${fx * 0.5 + 58} -238L${fx * 0.5 + 28} -174L${fx * 0.5 + 24} -238Z`} cat={c.baju2} garis={6} />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  'kaus-bola': {
    bentuk: badanBiasa, kaki: 'pendek',
    Isi: ({ p, c, fx }) => (
      <g>
        <path d="M-120 -240H-62L-74 20H-120ZM120 -240H62L74 20H120Z" fill={c.celana} />
        <Bentuk d={`M${fx * 0.5 - 36} -238L${fx * 0.5} -192L${fx * 0.5 + 36} -238Z`} cat={c.motif} garis={6} />
        <path d={`M${fx * 0.4 - 10} -152V-82M${fx * 0.4 - 26} -136L${fx * 0.4 - 10} -152`} transform="translate(8 0)" fill="none" stroke={c.motif} strokeWidth="17" strokeLinecap="butt" />
        <Celana p={p} c={c} />
      </g>
    ),
  },
  kodok: {
    bentuk: badanBiasa,
    Isi: ({ c, fx }) => (
      <g>
        <path d="M-120 -200Q0 -178 120 -200V-180Q0 -158 -120 -180ZM-120 -160Q0 -138 120 -160V-140Q0 -118 -120 -140Z" fill={c.motif} opacity=".9" />
        <Bentuk d={`M-130 -76Q-60 -64 -56 -150L-66 -236H-40L-34 -156H34L40 -236H66L56 -150Q60 -64 130 -76V20H-130Z`} cat={c.celana} garis={7} />
        <Saku x={fx * 0.4} y={-126} cat={campur(c.celana, '#ffffff', 0.35)} />
        <circle cx="-44" cy="-146" r="8" fill={c.motif} stroke={INK} strokeWidth="5" /><circle cx="44" cy="-146" r="8" fill={c.motif} stroke={INK} strokeWidth="5" />
      </g>
    ),
  },
  'seragam-sd': {
    rok: true, kaki: 'kulit', bentuk: rok(0.4, 112),
    Isi: ({ p, c, b, fx }) => (
      <g>
        <Belahan fx={fx} c={c} />
        <Saku x={-52} />
        <KainRok p={p} c={c} b={b} panjang={0.4} garis={[-66, -40, -14, 14, 40, 66]} />
        <Bentuk d={`M${fx * 0.5 - 13} -190H${fx * 0.5 + 13}L${fx * 0.5 + 19} -104L${fx * 0.5} -84L${fx * 0.5 - 19} -104Z`} cat={c.celana} garis={6} />
        <Kerah fx={fx} c={c} cat={c.baju} />
      </g>
    ),
  },
  'seragam-hansip': {
    bentuk: badanBiasa,
    Isi: ({ p, c, fx }) => (
      <g>
        <Belahan fx={fx} c={c} />
        <Kancing fx={fx} c={c} y={[-160, -124, -88]} />
        <Saku x={-50} cat={campur(c.baju, INK, 0.12)} /><Saku x={54} cat={campur(c.baju2, INK, 0.12)} />
        <Kerah fx={fx} c={c} />
        <Bentuk d="M-106 -196L-62 -224L-52 -206L-98 -176Z" cat={c.motif} garis={5} /><Bentuk d="M106 -196L62 -224L52 -206L98 -176Z" cat={c.motif} garis={5} />
        <Celana p={p} c={c} />
        <path d="M-120 -56Q0 -30 120 -56V-30Q0 -4 -120 -30Z" fill={INK} />
        <rect x={fx * 0.5 - 17} y="-44" width="34" height="24" rx="4" fill={c.motif} stroke={INK} strokeWidth="5" />
      </g>
    ),
  },
  'kaus-sarung': {
    rok: true, kaki: 'kulit', bentuk: rok(0.76, 80),
    Isi: ({ p, c, b, fx }) => (
      <g>
        <Bentuk d={`M${fx * 0.5 - 40} -236Q${fx * 0.5} -184 ${fx * 0.5 + 40} -236Z`} cat={c.kulit} garis={6} />
        <KainRok p={p} c={c} b={b} panjang={0.76} garis={PETAK} datar={[0.1, 0.32, 0.54, 0.76, 0.98]} warna={c.motif} kuat={0.75} />
        <Bentuk d="M-120 -66Q0 -46 120 -66V-42Q0 -20 -120 -42Z" cat={campur(c.celana, '#ffffff', 0.2)} garis={6} />
      </g>
    ),
  },
  'koko-sarung': {
    rok: true, kaki: 'kulit', lengan: 0.84, bentuk: rok(0.8, 84),
    Isi: ({ p, c, b, fx }) => (
      <g>
        <KainRok p={p} c={c} b={b} panjang={0.8} garis={PETAK} datar={[0.2, 0.46, 0.72, 0.98]} warna={c.motif} kuat={0.6} />
        <path d="M-130 -60Q0 -40 130 -60V-24Q0 2 -130 -24Z" fill={c.baju} /><Lipatan d="M-130 -24Q0 2 130 -24" kuat={1} tebal={7} />
        <Bentuk d={`M${fx * 0.5 - 20} -238V-92L${fx * 0.5} -76L${fx * 0.5 + 20} -92V-238Z`} cat={c.baju2} garis={5} />
        <Lipatan d={`M${fx * 0.5} -200V-96`} cat={c.motif} tebal={7} kuat={1} />
        <Bentuk d={`M${fx * 0.5 - 46} -238L${fx * 0.5 - 34} -206Q${fx * 0.5} -192 ${fx * 0.5 + 34} -206L${fx * 0.5 + 46} -238Z`} cat={c.baju2} garis={6} />
      </g>
    ),
  },
  gaun: {
    rok: true, kaki: 'kulit', lengan: 0.6, bentuk: rok(0.58, 106),
    Isi: ({ p, c, b, fx }) => {
      const geser = ayunRok(-60, ujungRok(0.58, b, p) / b.tinggi, p);
      return (
        <g>
          <KainRok p={p} c={c} b={b} panjang={0.58} garis={[-60, -24, 24, 60]} cat={c.baju2} />
          <g fill={c.motif}>{[-176, -132, -88, -14, 34, 82, 130].flatMap((y, i) => [-84, -42, 0, 42, 84].map((x) => { const [u, v] = geser(x + (i % 2) * 21, y); return <path key={`${x} ${y}`} d={`M${u} ${v}m-9 0a9 9 0 0 1 9 -9a9 9 0 0 1 9 9a9 9 0 0 1 -9 9a9 9 0 0 1 -9 -9Z`} opacity=".8" />; }))}</g>
          <Bentuk d={`M${fx * 0.5 - 42} -238Q${fx * 0.5} -176 ${fx * 0.5 + 42} -238Z`} cat={c.kulit} garis={6} />
        </g>
      );
    },
  },
  gamis: {
    rok: true, kaki: 'kulit', lengan: 0.86, bentuk: rok(0.84, 138),
    Isi: ({ p, c, b }) => (
      <g>
        <KainRok p={p} c={c} b={b} panjang={0.84} garis={[-72, -28, 28, 72]} datar={[0.86, 0.95]} cat={c.baju2} warna={c.motif} kuat={0.6} />
        <path d="M-130 -66Q0 -46 130 -66V-46Q0 -26 -130 -46Z" fill={c.motif} />
      </g>
    ),
  },
  jubah: {
    rok: true, kaki: 'tutup', lengan: 0.84,
    // ujung koyak dan hampir menyentuh lantai, jadi ia tampak melayang
    bentuk: (b, p) => {
      const { lebar: l, tinggi: h } = b, y = ujungRok(0.97, b, p);
      const ujung = [-1, -0.72, -0.5, -0.22, 0, 0.26, 0.48, 0.74, 1].map((x, i) => `L${x * 122 * l} ${y - (i % 2) * 40}`).join('');
      return lentur(`M${-122 * l} ${y}${ujung}C${98 * l} ${-10 * h} ${112 * l} ${-226 * h} 0 ${-236 * h}C${-112 * l} ${-226 * h} ${-98 * l} ${-10 * h} ${-122 * l} ${y}Z`, ayunRok(-110 * h, y, p));
    },
    Isi: ({ p, c, b }) => {
      const y = ujungRok(0.97, b, p) / b.tinggi;
      return <Lipatan d={[-64, -30, 8, 44, 74].map((x) => lentur(`M${x * 0.6} -150C${x * 0.9} -40 ${x} 60 ${x * 1.3} ${y}`, ayunRok(-110, y, p))).join('')} cat={c.motif} tebal={6} kuat={0.35} />;
    },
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

// Selembar kain yang menggantung di kedua sisi leher
const Selempang = ({ p, b, cat, garis, panjang }) => [-1, 1].map((s) => {
  const geser = lambai(-190, panjang, p.kain * 0.8 * s, p.kembang);
  return (
    <g key={s} transform={`scale(${s * b.lebar} ${b.tinggi})`}>
      <Bentuk d={lentur(`M10 -236L62 -226C84 -180 80 -120 78 ${panjang}L34 ${panjang + 6}C38 -120 40 -170 10 -200Z`, geser)} cat={cat} garis={8} />
      <Lipatan d={lentur(`M79 ${panjang - 26}L35 ${panjang - 20}M79 ${panjang - 14}L35 ${panjang - 8}`, geser)} cat={garis} tebal={6} kuat={1} />
    </g>
  );
});
const Kumis = ({ d, p, c, fx }) => <g transform={`translate(${fx * 0.12} ${-4 * Math.max(0, p.senyum) - 4 * p.mulut})`}><Bentuk d={d} cat={c.rambut} garis={6} /></g>;

// Muka digambar bersama mata dan mulut, Badan di atas baju, Kepala di sisi kepala.
const AKSESORI = {
  kumis: { Muka: (a) => <Kumis {...a} d="M0 32C-24 20 -52 28 -64 50C-42 56 -18 54 0 46C18 54 42 56 64 50C52 28 24 20 0 32Z" /> },
  'kumis-tebal': { Muka: (a) => <Kumis {...a} d="M0 26C-28 8 -62 18 -76 38C-84 50 -98 48 -104 36C-104 66 -74 74 -48 62C-28 60 -12 56 0 48C12 56 28 60 48 62C74 74 104 66 104 36C98 48 84 50 76 38C62 18 28 8 0 26Z" /> },
  'kumis-tipis': { Muka: (a) => <Kumis {...a} d="M-6 36C-24 30 -46 36 -56 48C-38 50 -20 48 -6 44ZM6 36C24 30 46 36 56 48C38 50 20 48 6 44Z" /> },
  // tepi janggut tetap menempel di pipi, hanya bukaan mulut yang ikut menoleh
  janggut: { Muka: ({ c, fx }) => <Bentuk d={lentur('M-146 18C-146 120 -78 192 0 192S146 120 146 18C130 44 112 60 92 58C70 34 36 26 0 30C-36 26 -70 34 -92 58C-112 60 -130 44 -146 18Z', (x, y) => [x - 0.9 * fx, y]) + lentur('M-50 62C-34 46 34 46 50 62C58 100 32 122 0 122S-58 100 -50 62Z', (x, y) => [x + 0.12 * fx, y])} cat={c.rambut} garis={8} fillRule="evenodd" /> },
  jenggot: { Muka: ({ c }) => <Bentuk d="M-30 124C-34 150 -20 184 0 188C20 184 34 150 30 124Q0 136 -30 124Z" cat={c.rambut} garis={7} /> },
  'bulu-mata': { Muka: ({ p }) => <Dua><path d="M79 -26L96 -40M82 -12L101 -18" transform={`translate(0 ${-6 * Math.max(0, p.mata - 0.85)})`} fill="none" stroke={INK} strokeWidth="7" /></Dua> },
  plester: { Muka: ({ w }) => <g transform="translate(-96 46) rotate(-24)"><rect x="-26" y="-11" width="52" height="22" rx="11" fill={w('#f4b98a')} stroke={INK} strokeWidth="6" /><rect x="-9" y="-8" width="18" height="16" fill={w('#fbe3c6')} /></g> },
  anting: { Kepala: ({ p, w }) => <Dua><g transform="translate(156 40)"><circle cy={15 - 3 * p.kembang} r="13" fill={w('#ffcf4d')} stroke={INK} strokeWidth="7" /></g></Dua> },
  sorban: { Badan: ({ w, ...a }) => <Selempang {...a} cat={w('#f6f1df')} garis={w('#3f8f6b')} panjang={-44} /> },
  handuk: { Badan: ({ w, ...a }) => <Selempang {...a} cat={w('#fdfbf4')} garis={w('#e2483d')} panjang={-96} /> },
  celemek: {
    Badan: ({ p, b, c }) => {
      const y = lerp(66, 26, p.duduk), geser = lambai(-40, y, p.kain * (1 - 0.6 * p.duduk), p.kembang);
      return (
        <g transform={`scale(${b.lebar} ${b.tinggi})`}>
          <Lipatan d="M-44 -176L-52 -226M44 -176L52 -226M-66 -70L-92 -78M66 -70L92 -78" kuat={1} tebal={8} />
          <Bentuk d={lentur(`M-46 -178Q0 -168 46 -178C46 -130 58 -96 82 -76L84 ${y - 10}Q80 ${y} 60 ${y + 2}Q0 ${y + 10} -60 ${y + 2}Q-80 ${y} -84 ${y - 10}L-82 -76C-58 -96 -46 -130 -46 -178Z`, geser)} cat={c.celemek} garis={9} />
          <Bentuk d="M-36 -62H36V-32Q34 -12 0 -10Q-34 -12 -36 -32Z" cat={campur(c.celemek, '#ffffff', 0.35)} garis={6} />
        </g>
      );
    },
  },
  kacamata: { Muka: ({ p, w }) => (
    <g transform="translate(0 -6)" fill={w('#dff6ff')} fillOpacity=".14" stroke="#2b2740" strokeWidth="8">
      <circle cx={-49 + p.toleh * 5} r="43" /><circle cx={49 + p.toleh * 5} r="43" />
      <path d={`M${-6 + p.toleh * 5} -4Q${p.toleh * 5} -12 ${6 + p.toleh * 5} -4`} fill="none" />
    </g>
  ) },
  'kacamata-baca': { Muka: ({ p, w }) => (
    <g transform={`translate(${p.toleh * 7} 14)`} fill={w('#dff6ff')} fillOpacity=".22" stroke={w('#8a5a2b')} strokeWidth="6">
      {[-46, 46].map((x) => <path key={x} d={`M${x - 35} 0H${x + 35}Q${x + 33} 31 ${x} 31Q${x - 33} 31 ${x - 35} 0Z`} />)}
      <path d="M-11 2Q0 -7 11 2" fill="none" />
    </g>
  ) },
  keriput: { Muka: () => (
    <g fill="none" stroke={INK} strokeWidth="5" opacity=".5">
      {[-1, 1].map((s) => <path key={s} transform={`scale(${s} 1)`} d="M84 2L97 -4M85 13L98 15M62 56Q76 70 70 88" />)}
          </g>
  ) },
};

const pilih = (peta, jenis, nama) => {
  if (!peta[nama]) throw new Error(`${jenis} "${nama}" belum ada di Character.jsx.`);
  return peta[nama];
};

// `bagian`: penunggang kendaraan digambar dua kali, 'jauh' = kaki di balik kendaraan, 'dekat' = sisanya.
// Digambar dengan telapak kaki di (0,0). Pose sudah dicerminkan menurut hadap, jadi jangan dibalik lagi.
export const Character = ({ look, pose: asli, skala = 1, mataSaja = false, punggung = false, cahaya, tangan, bagian }) => {
  const u = useId(), b = rangka(look), w = (hex) => warnai(hex, cahaya), menyala = look.warna.mata;
  // sosok bermata menyala menatap tanpa mengantuk dan tidak pernah benar-benar diam
  const p = menyala ? { ...asli, pupil: 0.55 * asli.pupil, mata: asli.mata > 0.6 ? Math.max(1, asli.mata) : asli.mata, kain: asli.kain + 7 * Math.sin(asli.t * 0.9), rambut: asli.rambut + 8 * Math.sin(asli.t * 0.9 - 0.7) } : asli;
  const motif = look.warna.motif ?? campur(look.warna.baju, '#ffffff', 0.85);
  const c = Object.fromEntries(Object.entries({ penutup: '#2b2838', celemek: '#4f8a5b', ...look.warna, motif }).map(([k, v]) => [k, w(v)]));
  const Rambut = pilih(RAMBUT, 'Rambut', look.rambut);
  const belakangKepala = look.rambut === 'helm' ? c.penutup : c[look.rambut.startsWith('kerudung') ? 'kerudung' : 'rambut'];
  const Belakang = RAMBUT_BELAKANG[look.rambut], berkerudung = look.rambut.startsWith('kerudung'), topi = TOPI.includes(look.rambut);
  const { bentuk, Isi, rok, kaki: tampakKaki, lengan: panjangLengan = 0.42 } = pilih(BAJU, 'Baju', look.baju);
  const aksesori = (lapisan) => look.aksesori.map((a) => { const A = pilih(AKSESORI, 'Aksesori', a)[lapisan]; return A && <A key={a} p={p} c={c} w={w} b={b} fx={fx} />; });

  const fx = p.toleh * 40, fy = p.angguk * 22, hx = p.pinggulX, hy = -tinggiPinggul(b, p), sq = p.tekan;
  const keBadan = `translate(${hx} ${hy}) rotate(${p.miring}) scale(${1 + sq * 0.7} ${1 - sq})`;
  const keKepala = `translate(0 ${b.leherY}) rotate(${p.kepala}) translate(0 ${b.kepalaY - b.leherY + 9 * p.angguk}) scale(${b.kepala * b.muka} ${b.kepala / b.muka})`;
  const rambut = <g transform={`translate(0 ${berkerudung ? 0 : 6 * p.angguk})`}><Rambut p={p} c={c} fx={fx} /></g>;
  const mata = (
    <g transform={`translate(${fx} ${fy})`}>
      {menyala && [-47, 47].map((x) => <g key={x} fill={menyala} opacity={Math.min(1, p.mata)}><circle cx={x} cy="-8" r="66" opacity=".1" /><circle cx={x} cy="-8" r="50" opacity=".18" /></g>)}
      {[-47, 47].map((x) => (
        <Mata key={x} x={x + p.toleh * 5} p={p} kulit={mataSaja ? GELAP : c.kulit} putih={menyala ?? (mataSaja ? '#ffffff' : w('#ffffff'))}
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
  const Kaki = tampakKaki !== 'tutup' && kaki.filter((k) => !bagian || (k.s === kakiJauh) === (bagian === 'jauh')).map((k) => (
    <g key={k.s}>
      {[[30, INK, 25], [13, tampakKaki ? c.kulit : c.celana, 16.5]].map(([tebal, cat, lutut]) => (
        <g key={cat}>
          <path d={k.d} fill="none" stroke={cat} strokeWidth={tebal} />
          {kakiDepan && <circle cx={k.lx - k.s * 5} cy={k.ly + 5} r={lutut * p.duduk} fill={cat} />}
        </g>
      ))}
      {tampakKaki === 'pendek' && [[38, INK], [23, c.celana]].map(([tebal, cat]) => <path key={cat} d={k.d} pathLength="1" strokeDasharray=".5 1" strokeLinecap="butt" fill="none" stroke={cat} strokeWidth={tebal} />)}
      {/* telapak yang berbalik tetap terlihat dari depan */}
      <path d="M-18 -4q2 -24 24 -22q28 2 34 22z" transform={`translate(${k.x} ${k.y}) scale(${(k.arah < 0 ? -1 : 1) * Math.max(0.5, Math.abs(k.arah))} 1) rotate(${k.putar} ${k.poros} 0)`} fill={c.sepatu} stroke={INK} strokeWidth="9" />
    </g>
  ));
  if (bagian === 'jauh') return <g transform={`scale(${skala})`} strokeLinecap="round" strokeLinejoin="round">{Kaki}</g>;
  const rambutBelakang = Belakang && <g transform={keBadan}><g transform={keKepala}><Belakang p={p} c={c} fx={fx} /></g></g>;
  const siluet = bentuk(b, p);
  const depan = p.hadap > 0 ? 'tanganR' : 'tanganL';

  return (
    <g transform={`scale(${skala})`} strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <radialGradient id={`${u}h`} cx=".36" cy=".3" r=".85"><stop offset="0" stopColor={menyala ? c.kulit : w('#fff6e6')} /><stop offset=".45" stopColor={c.kulit} /><stop offset="1" stopColor={c.kulit2} /></radialGradient>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stopColor={c.baju} /><stop offset="1" stopColor={c.baju2} /></linearGradient>
        <radialGradient id={`${u}s`}><stop offset="0" stopColor="#0b1020" stopOpacity=".6" /><stop offset="1" stopColor="#0b1020" stopOpacity="0" /></radialGradient>
        <clipPath id={`${u}c`}><path d={siluet} /></clipPath>
      </defs>
      {!bagian && <ellipse cx="26" cy="2" rx={150 * b.lebar - p.udara * 0.5} ry={24 - p.udara * 0.08} fill={`url(#${u}s)`} />}
      {!kakiDepan && Kaki}
      {Belakang && !punggung && rambutBelakang}
      <g transform={keBadan}>
        <g clipPath={`url(#${u}c)`}>
          <rect x={-200 * b.lebar} y={-240 * b.tinggi} width={400 * b.lebar} height={240 * b.tinggi + 200 + (tampakKaki ? b.kaki : 0)} fill={`url(#${u}b)`} />
          <g transform={`scale(${b.lebar} ${b.tinggi})`}>
            <Isi p={p} c={c} b={b} fx={fx} />
            <path d="M96 -220Q46 -100 78 10V400H200V-220Z" fill="#141031" opacity=".2" />
          </g>
        </g>
        <path d={siluet} fill="none" stroke={INK} strokeWidth="12" />
        {DADA[look.rambut] && <Bentuk d={lentur(DADA[look.rambut][0](b.lebar, b.tinggi), lambai(-200 * b.tinggi, DADA[look.rambut][1] * b.tinggi, p.kain, p.kembang))} cat={c.kerudung} garis={10} />}
        {!punggung && aksesori('Badan')}
      </g>
      {kakiDepan && Kaki}
      <g transform={keBadan}>
        <g transform={keKepala}>
          <ellipse rx="158" ry="146" fill={punggung ? belakangKepala : `url(#${u}h)`} stroke={INK} strokeWidth="13" />
          {!punggung && (
            <g>
              {!menyala && <path d="M-128 -40Q-112 -104 -50 -122" fill="none" stroke="#fff" strokeWidth="9" opacity=".55" />}
              {!menyala && [-96, 96].map((x) => <ellipse key={x} cx={x + fx * 0.8} cy={42 + fy} rx={24 + 6 * p.pipi} ry={14 + 5 * p.pipi} fill={w('#ff6f5e')} opacity={0.32 + 0.38 * p.pipi} />)}
              {mata}
              <g transform={`translate(${fx} ${fy})`}>{aksesori('Muka')}</g>
              <g transform={`translate(${fx * 1.12 + 8 * p.serong} ${62 + fy}) rotate(${-11 * p.serong})`}><Mulut p={p} w={w} /></g>
            </g>
          )}
          {!topi && rambut}
          {punggung ? <ellipse cy="6" rx="148" ry="138" fill={belakangKepala} /> : (
            <g>
              {[-1, 1].map((s) => <path key={s} d="M-26 0Q0 -9 26 0" transform={`translate(${s * 48 + fx * 1.08} ${fy - 60 - p.alis - 8 * Math.max(0, p.serong * s)}) rotate(${-s * p.alisMiring})`} fill="none" stroke={c.alis ?? INK} strokeWidth={look.alis ?? 11} />)}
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
          {topi && rambut}
          {!berkerudung && aksesori('Kepala')}
        </g>
        {punggung && Belakang && <g transform={keKepala}><Belakang p={p} c={c} fx={fx} /></g>}
        {[['tanganL', -1, c.baju], ['tanganR', 1, c.baju2]].map(([k, s, warna]) => {
          const [ex, ey] = p[k], a = lengan(s * b.bahuX, b.bahuY + 6 * s * p.berat, p[k], (s * (1 - Math.abs(sisi)) - sisi) * (b.tanganLepas ? 0.35 : 1), b.lengan, s < 0 ? p.siku.slice(0, 2) : p.siku.slice(2), p.kain, panjangLengan);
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
