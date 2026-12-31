// THROWAWAY SPIKE. Every pose is a pure function of time t (seconds).
import React from 'react';
import rms from './rms.json';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
// Closed-form damped spring: gives overshoot and settle without simulation state.
export const spr = (dt, w = 15, z = 0.55) => {
  if (dt <= 0) return 0;
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * dt) * (Math.cos(d * dt) + ((z * w) / d) * Math.sin(d * dt));
};
export const tr = (t, keys, w, z) => {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) v += (keys[i][1] - keys[i - 1][1]) * spr(t - keys[i][0], w, z);
  return v;
};
const hop = (t, t0, dur, h) => { const u = (t - t0) / dur; return u > 0 && u < 1 ? 4 * h * u * (1 - u) : 0; };
const during = (t, a, b, f = 0.12) => ease((t - a) / f) * ease((b - t) / f);
const blink = (t, seed) => {
  const k = Math.floor(t / 2.3), c = k * 2.3 + 0.5 + hash(k + seed) * 1.5, d = Math.abs(t - c);
  return d < 0.1 ? 1 - ease(d / 0.1) : 0;
};
const voice = (t, a, b) => {
  if (t < a || t > b) return 0;
  const f = t * 30, i = Math.floor(f);
  return clamp(lerp(rms[i] ?? 0, rms[i + 1] ?? 0, f - i) * 1.15 - 0.08);
};
// two-value track for hand targets, x and y slightly out of phase for arcs
const hand = (t, keys, w = 15, z = 0.6) => [
  tr(t, keys.map((k) => [k[0], k[1]]), w, z),
  tr(t - 0.03, keys.map((k) => [k[0], k[2]]), w * 1.08, z),
];

export const bimo = (t) => {
  const pat = during(t, 2.15, 3.6);
  const shake = during(t, 0.75, 1.9);
  const L = hand(t, [[0, -95, -40], [0.02, -150, -300], [2.05, -78, -20], [4.9, -100, -20], [7.35, -126, -385], [8.75, -26, -70], [10.45, -96, -50], [13.75, -60, -120], [13.95, -182, -330], [16.5, -190, -190]]);
  const R = hand(t, [[0, 95, -40], [0.05, 150, -305], [2.1, 78, -20], [4.9, 100, -20], [8.8, 24, -66], [10.5, 96, -50], [16.5, 96, -50]]);
  L[1] += pat * 26 * Math.sin(t * 27); R[1] -= pat * 26 * Math.sin(t * 27);
  L[0] += during(t, 7.6, 8.7) * 11 * Math.sin(t * 24);
  L[0] += during(t, 8.95, 10.4) * 6 * Math.sin(t * 15); R[0] += during(t, 8.95, 10.4) * 6 * Math.sin(t * 15 + 1);
  return {
    air: hop(t, 0.06, 0.34, 70) + hop(t, 0.82, 0.24, 30) + hop(t, 1.28, 0.24, 30),
    squash: tr(t, [[0, 0.1], [0.05, -0.06], [0.4, 0.09], [0.52, 0], [1.05, 0.05], [1.15, 0], [1.51, 0.05], [1.62, 0], [8.7, 0.09], [10.4, 0]], 24, 0.45) + 0.012 * Math.sin(t * 3.1),
    hipX: tr(t, [[0, 0], [2.05, -8], [4.9, 0], [16.5, -34]], 9) + 5 * Math.sin(t * 1.35) + pat * 9 * Math.sin(t * 13),
    tilt: tr(t, [[0, 0], [0.04, -5], [0.5, 0], [2.1, 5], [2.9, -4], [3.6, 0], [7.3, -4], [8.7, 3], [10.4, 0], [13.7, 3], [13.9, -4], [16.5, -7]], 12) + 1.1 * Math.sin(t * 1.35 + 0.6),
    head: tr(t - 0.05, [[0, 0], [0.03, 7], [0.5, 0], [2.1, 7], [2.8, -8], [3.5, 0], [5.2, 5], [7.35, 8], [8.75, -7], [10.4, 0], [13.9, 5], [16.5, 6]], 13) + shake * 5 * Math.sin(t * 17) + 1.3 * Math.sin(t * 1.35 - 0.3),
    turn: tr(t, [[0, 0.1], [0.75, -0.5], [1.2, 0.6], [1.65, 0], [2.1, -0.6], [2.7, 0.6], [3.3, 0.8], [7.0, 0.75], [8.8, 0.5], [9.6, -0.15], [10.4, 0], [13.9, 0.35], [16.5, 0.7]], 16, 0.8),
    look: tr(t, [[0, 0], [0.7, -0.7], [1.15, 0.8], [1.6, 0], [2.08, -0.6], [2.65, 0.6], [3.2, 1], [7.0, 0.9], [8.75, 0.7], [9.5, -0.8], [10.4, 0], [16.5, 0.8], [17.45, -1], [18.75, 1]], 30, 0.9),
    lookY: tr(t, [[0, 0], [2.08, 0.9], [3.2, 0], [8.75, 0.5], [10.4, -0.2], [13.9, -0.7], [16.5, 0], [17.45, -0.9], [17.8, 0]], 30, 0.9),
    eye: tr(t, [[0, 0.8], [0.03, 1.28], [2.05, 1.05], [5.1, 0.95], [8.75, 0.85], [10.4, 1], [13.9, 0.8], [16.5, 0.72], [17.4, 1.3]], 24) * (1 - blink(t, 3)),
    brow: tr(t, [[0, 0], [0.03, 26], [2.05, 12], [5.1, 8], [8.75, 16], [10.4, 4], [13.9, -2], [16.5, 8], [17.4, 28]], 20),
    browA: tr(t, [[0, 0], [0.03, -16], [5.1, -12], [8.75, -20], [10.4, 2], [13.9, 14], [16.5, 4], [17.4, -16]], 20),
    smile: tr(t, [[0, -0.4], [5.1, -0.3], [7.3, 0.35], [8.75, 0.1], [9.4, 0.8], [13.9, 0.95], [17.4, -0.8]], 18, 0.8),
    mouth: Math.max(voice(t, 0, 4.85), during(t, 8.9, 10.4) * 0.16, during(t, 13.95, 16.4) * 0.35),
    L, R, sweat: Math.max(during(t, 0.4, 3.6), during(t, 7.3, 10.3)),
  };
};

const CLAPS = [5.62, 6.08, 6.55];
export const raka = (t) => {
  let gap = 0;
  if (t > 5.2 && t < 6.95) { const d = Math.min(...CLAPS.map((c) => Math.abs(t - c))); gap = clamp(d / 0.23); gap = gap * gap; }
  const L = hand(t, [[0, 44, -92], [5.2, -14, -128], [6.95, 44, -92], [13.7, -98, -50], [16.55, 44, -92]], 14);
  const R = hand(t, [[0, -44, -78], [5.2, 14, -128], [6.95, 60, -150], [7.08, 158, -262], [8.7, 62, -326], [10.4, -44, -78], [13.7, 98, -50], [16.55, -44, -78]], 14);
  L[0] -= gap * 62; R[0] += gap * 62;
  R[0] += during(t, 7.3, 8.4) * 13 * Math.sin(t * 14);
  return {
    air: 0,
    squash: 0.012 * Math.sin(t * 2.4 + 1) + tr(t, [[0, 0], [8.95, 0.03], [9.5, 0]], 12),
    hipX: 5 * Math.sin(t * 1.05 + 2) + tr(t, [[0, 0], [7.05, 8], [8.7, 0]], 9),
    tilt: 0.9 * Math.sin(t * 1.05 + 2.6) + tr(t, [[0, 0], [2.3, 3], [5.1, 0], [7.05, 4], [8.7, -2], [10.4, 0], [16.6, 0]], 9, 0.7),
    head: 1.1 * Math.sin(t * 1.05 + 1.7) + tr(t - 0.04, [[0, 0], [2.4, -5], [5.15, 0], [5.6, 4], [6.6, 6], [7.1, -5], [8.75, 9], [9.9, 3], [10.4, 0], [14.2, -3], [16.6, -4]], 9, 0.7),
    turn: tr(t, [[0, -0.6], [5.1, -0.45], [7.1, 0.3], [7.7, -0.6], [8.75, -0.2], [10.4, 0], [13.8, -0.3], [16.6, -0.6]], 11, 0.85),
    look: tr(t, [[0, -0.9], [5.1, -0.8], [7.1, 0.7], [7.65, -0.8], [9.5, 0], [10.4, 0.1], [14.9, -0.9], [16.6, -0.8], [18.55, -1]], 26, 0.95),
    lookY: tr(t, [[0, 0.1], [8.75, 0.5], [10.4, 0]], 26, 0.95),
    eye: tr(t, [[0, 0.6], [2.2, 0.72], [5.1, 0.5], [7.6, 0.55], [8.8, 0.12], [9.75, 0.5], [17.45, 1.05], [18.6, 0.45]], 16, 0.85) * (1 - blink(t, 11)),
    brow: tr(t, [[0, 0], [2.2, 8], [5.1, -3], [5.7, 10], [7.0, 2], [8.8, -5], [10.4, 0], [14.8, 10], [17.45, 18], [18.6, -4]], 14, 0.8),
    browA: tr(t, [[0, 3], [2.2, -3], [5.1, 6], [8.8, 11], [10.4, 3], [17.45, -6], [18.6, 8]], 14, 0.8),
    smile: tr(t, [[0, -0.25], [5.5, 0.15], [7, -0.3], [14.2, -0.1], [16.6, -0.4]], 14, 0.8),
    mouth: voice(t, 5.35, 9.92) * 0.8,
    L, R, sweat: 0,
  };
};

const INK = '#1d1a2b';
const arm = (sx, sy, [hx, hy], side) => {
  const l = 118; let dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 1;
  if (d > 2 * l) { dx *= (2 * l) / d; dy *= (2 * l) / d; d = 2 * l; }
  const h = Math.sqrt(Math.max(0, l * l - (d * d) / 4)), px = -dy / d, py = dx / d;
  const k = clamp((px * side + py * 0.55) * 3, -1, 1);
  const cx = sx + dx / 2 + px * h * k * 1.35, cy = sy + dy / 2 + py * h * k * 1.35;
  const ex = sx + dx, ey = sy + dy, q = 0.42;
  const ax = lerp(sx, cx, q), ay = lerp(sy, cy, q), bx = lerp(cx, ex, q), by = lerp(cy, ey, q);
  return { full: `M${sx} ${sy}Q${cx} ${cy} ${ex} ${ey}`, sleeve: `M${sx} ${sy}Q${ax} ${ay} ${lerp(ax, bx, q)} ${lerp(ay, by, q)}`, ex, ey };
};

const Eye = ({ id, x, p, skin, r }) => {
  const o = clamp(p.eye, 0.03, 1.35), ry = r * 1.18 * Math.max(1, o), top = -ry + 2 * ry * (1 - clamp(o));
  return (
    <g transform={`translate(${x} -8)`}>
      <clipPath id={id}><ellipse rx={r} ry={ry} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <ellipse rx={r} ry={ry} fill="#fff" />
        <circle cx={p.look * r * 0.42} cy={p.lookY * r * 0.42 + 2} r={r * (o > 1.1 ? 0.4 : 0.52)} fill={INK} />
        <circle cx={p.look * r * 0.42 + 5} cy={p.lookY * r * 0.42 - 5} r={r * 0.15} fill="#fff" />
        <rect x={-r - 4} y={-ry - 6} width={2 * r + 8} height={top + ry + 6} fill={skin} />
        <line x1={-r - 4} x2={r + 4} y1={top} y2={top} stroke={INK} strokeWidth="8" />
      </g>
      <ellipse rx={r} ry={ry} fill="none" stroke={INK} strokeWidth={o < 0.12 ? 0 : 5} opacity={clamp(o * 2)} />
    </g>
  );
};

const Mouth = ({ p }) => {
  const o = p.mouth, w = 30 + 12 * Math.abs(p.smile) - 6 * o, c = p.smile * 16, h = o * 58;
  if (o < 0.07) return <path d={`M${-w} ${-c / 2}Q0 ${c} ${w} ${-c / 2}`} fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />;
  const d = `M${-w} ${-c / 2}Q0 ${c * 0.4 - h * 0.35} ${w} ${-c / 2}Q${w * 0.8} ${h * 1.15 + c * 0.5} 0 ${h * 1.15 + c * 0.5}Q${-w * 0.8} ${h * 1.15 + c * 0.5} ${-w} ${-c / 2}Z`;
  return (<g><path d={d} fill="#5d1f2e" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
    {o > 0.3 && <ellipse cy={h * 0.95 + c * 0.4} rx={w * 0.45} ry={h * 0.2} fill="#ef7f7a" />}</g>);
};

const LOOKS = {
  bimo: { skin: '#fbe3c6', skin2: '#e9b98c', shirt: '#ffb52e', shirt2: '#e57a1f', pants: '#3f6fb5', shoe: '#e2483d' },
  raka: { skin: '#f3d3b0', skin2: '#cf9a6c', shirt: '#2fa39a', shirt2: '#186a70', pants: '#3a3650', shoe: '#f1efe6' },
};

export const Character = ({ who, x, y, t, cape = 0, eyesOnly = false }) => {
  const f = who === 'bimo' ? bimo : raka, p = f(t), q = f(t - 0.09), c = LOOKS[who];
  const sq = p.squash, hy = -250 * (1 - sq) - p.air, fy = -p.air, hx = p.hipX, sx = 1 + sq * 0.7, sy = 1 - sq;
  const lag = (q.head + q.tilt - p.head - p.tilt) * 1.1 + (p.air - q.air) * 0.18;
  const L = arm(-70, -172, p.L, -1), R = arm(70, -172, p.R, 1), fx = p.turn * 40, u = who + (eyesOnly ? 'e' : '');
  const eyes = (
    <g transform={`translate(${fx} 0)`}>
      <Eye id={u + 'l'} x={-47 + p.turn * 5} p={p} skin={eyesOnly ? "#0a0e1e" : c.skin} r={who === 'bimo' ? 33 : 28} />
      <Eye id={u + 'r'} x={47 + p.turn * 5} p={p} skin={eyesOnly ? "#0a0e1e" : c.skin} r={who === 'bimo' ? 33 : 28} />
    </g>
  );
  const headT = `translate(0 -215) rotate(${p.head}) translate(0 -128)`;
  const bodyT = `translate(${hx} ${hy}) rotate(${p.tilt}) scale(${sx} ${sy})`;
  if (eyesOnly) return <g transform={`translate(${x} ${y})`}><g transform={bodyT}><g transform={headT}>{eyes}</g></g></g>;
  const leg = (s) => `M${hx + s * 34} ${hy - 6}Q${s * (44 + sq * 220) + hx * 0.4} ${(hy + fy) / 2} ${s * 42} ${fy - 14}`;
  const wave = (k) => Math.sin(t * 7 - k * 1.3) * (10 + k * 9);
  return (
    <g transform={`translate(${x} ${y})`} strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <radialGradient id={u + 'h'} cx=".36" cy=".3" r=".85"><stop offset="0" stopColor="#fff6e6" /><stop offset=".45" stopColor={c.skin} /><stop offset="1" stopColor={c.skin2} /></radialGradient>
        <linearGradient id={u + 'b'} x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stopColor={c.shirt} /><stop offset="1" stopColor={c.shirt2} /></linearGradient>
        <radialGradient id={u + 's'}><stop offset="0" stopColor="#0b1020" stopOpacity=".6" /><stop offset="1" stopColor="#0b1020" stopOpacity="0" /></radialGradient>
        <clipPath id={u + 'c'}><path d="M-82 -60C-100 -160 -72 -232 0 -232S100 -160 82 -60C76 6 -76 6 -82 -60Z" /></clipPath>
      </defs>
      <ellipse cx={26} cy={2} rx={150 - p.air * 0.5} ry={24 - p.air * 0.08} fill={`url(#${u}s)`} />
      {cape > 0 && (
        <g transform={`translate(${hx} ${hy}) rotate(${p.tilt})`}>
          <path d={`M-62 -196L62 -196C${150 + wave(1)} -90 ${220 + wave(2)} 40 ${(270 + wave(3)) * cape} ${170 + wave(3)}Q${120 + wave(2)} ${130 + wave(2)} ${20 + wave(2)} ${200 + wave(1)}Q-60 60 -62 -196Z`}
            fill={who === 'bimo' ? '#d93b3b' : '#6a4bb8'} stroke={INK} strokeWidth="10" />
        </g>
      )}
      {[-1, 1].map((s) => (<g key={s}>
        <path d={leg(s)} fill="none" stroke={INK} strokeWidth="30" /><path d={leg(s)} fill="none" stroke={c.pants} strokeWidth="13" />
        <path d={`M${s * 42 - 18} ${fy - 4}q2 -24 24 -22q28 2 34 22z`} transform={s < 0 ? `translate(${-84} 0) scale(-1 1)` : undefined} fill={c.shoe} stroke={INK} strokeWidth="9" />
      </g>))}
      <g transform={bodyT}>
        <g clipPath={`url(#${u}c)`}>
          <rect x="-120" y="-240" width="240" height="250" fill={`url(#${u}b)`} />
          {who === 'bimo'
            ? <g fill="#fff3d6" opacity=".92"><path d="M-120 -128Q0 -104 120 -128V-104Q0 -80 -120 -104Z" /><path d="M-120 -88Q0 -64 120 -88V-76Q0 -52 -120 -76Z" /></g>
            : <g><path d={`M${fx * 0.5} -232V10`} stroke="#0f4a50" strokeWidth="5" />{[-150, -110, -70].map((b) => <circle key={b} cx={fx * 0.5 + 11} cy={b} r="5" fill="#eafff8" />)}<path d={`M${fx * 0.5 - 44} -226L${fx * 0.5} -178L${fx * 0.5 + 44} -226`} fill="#57c9bb" stroke={INK} strokeWidth="6" /></g>}
          <path d="M-120 -40Q0 -14 120 -40V20H-120Z" fill={c.pants} stroke={INK} strokeWidth="7" />
          <path d="M96 -220Q46 -100 78 10H130V-220Z" fill="#141031" opacity=".2" />
        </g>
        <path d="M-82 -60C-100 -160 -72 -232 0 -232S100 -160 82 -60C76 6 -76 6 -82 -60Z" fill="none" stroke={INK} strokeWidth="12" />
        <g transform={headT}>
          <ellipse rx="158" ry="146" fill={`url(#${u}h)`} stroke={INK} strokeWidth="13" />
          <path d="M-128 -40Q-112 -104 -50 -122" fill="none" stroke="#fff" strokeWidth="9" opacity=".55" />
          <ellipse cx={-96 + fx * 0.8} cy="42" rx="24" ry="14" fill="#ff8d74" opacity=".38" /><ellipse cx={96 + fx * 0.8} cy="42" rx="24" ry="14" fill="#ff8d74" opacity=".38" />
          {eyes}
          {who === 'raka' && <g transform={`translate(${fx} -6)`} fill="#dff6ff" fillOpacity=".14" stroke="#2b2740" strokeWidth="8"><circle cx={-49 + p.turn * 5} r="43" /><circle cx={49 + p.turn * 5} r="43" /><path d={`M${-6 + p.turn * 5} -4Q${p.turn * 5} -12 ${6 + p.turn * 5} -4`} fill="none" /></g>}
          {[-1, 1].map((s) => <path key={s} d="M-26 0Q0 -9 26 0" transform={`translate(${s * 48 + fx * 1.08} ${-60 - p.brow}) rotate(${-s * p.browA})`} fill="none" stroke={INK} strokeWidth="11" />)}
          <g transform={`translate(${fx * 1.12} 62)`}><Mouth p={p} /></g>
          <g transform={`translate(0 -96) rotate(${lag}) translate(0 96)`}>
            {who === 'bimo'
              ? <path d={`M-150 -48C-160 -104 -118 -150 -84 -152L-92 -192L-44 -164L-28 -${214 + lag}L14 -166L54 -${204 - lag}L64 -156L112 -170L108 -128C142 -108 156 -76 150 -44C120 -84 84 -100 56 -88L40 -104L10 -84L-18 -106L-44 -82L-74 -96C-108 -92 -134 -74 -150 -48Z`} fill="#5b2f22" stroke={INK} strokeWidth="11" />
              : <path d="M-156 -26C-172 -122 -92 -178 0 -174C96 -176 170 -118 156 -26C140 -58 126 -78 104 -92C50 -74 -34 -78 -78 -112C-104 -92 -140 -64 -156 -26Z" fill="#2a2742" stroke={INK} strokeWidth="11" />}
            <path d={who === 'bimo' ? 'M-104 -122Q-84 -140 -58 -142' : 'M-104 -126Q-62 -156 -6 -154'} fill="none" stroke="#fff" strokeWidth="8" opacity=".3" />
          </g>
          {p.sweat > 0.05 && [0, 1].map((k) => { const v = (t * 1.5 + k * 0.5) % 1; return <path key={k} d="M0 -20Q15 4 0 12Q-15 4 0 -20Z" transform={`translate(${(k ? 1 : -1) * (150 + v * 34)} ${-86 + v * 110}) rotate(${k ? -22 : 22}) scale(1.25)`} fill="#8fdcff" stroke={INK} strokeWidth="5" opacity={p.sweat * Math.sin(v * Math.PI)} />; })}
        </g>
        {[L, R].map((a, i) => (<g key={i} fill="none">
          <path d={a.full} stroke={INK} strokeWidth="30" /><path d={a.full} stroke={c.skin} strokeWidth="13" />
          <path d={a.sleeve} stroke={INK} strokeWidth="42" strokeLinecap="butt" /><path d={a.sleeve} stroke={i ? c.shirt2 : c.shirt} strokeWidth="25" />
          <circle cx={a.ex} cy={a.ey} r="20" fill={c.skin} stroke={INK} strokeWidth="9" />
        </g>))}
      </g>
    </g>
  );
};
