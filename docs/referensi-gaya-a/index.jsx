// THROWAWAY SPIKE: 20.6 s sample of style A (bold stickman).
import React from 'react';
import { AbsoluteFill, Audio, Composition, registerRoot, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Baloo2';
import { Character, clamp, ease, lerp, spr } from './rig.jsx';
import { Podium, Street, Table, project } from './scene3d.jsx';

const { fontFamily } = loadFont('normal', { weights: ['800'], subsets: ['latin'] });
const INK = '#1d1a2b', DARK = 17.72, BIMO = [-1.4, 0.3], RAKA = [2.45, -0.3], BODIES = [BIMO, RAKA];

const SHOTS = [
  { to: 2.05, a: [410, 905, 1.62], b: [410, 885, 1.86], blur: 7, yaw: [-0.24,-0.08] },
  { to: 3.5, a: [592, 985, 1.18], b: [585, 975, 1.25], blur: 0, yaw: [0.24,0.06] },
  { to: 5.12, kind: 'wallet' },
  { to: 7.0, a: [775, 915, 1.62], b: [780, 895, 1.82], blur: 7, yaw: [0.26,0.1] },
  { to: 8.7, a: [600, 975, 1.2], b: [595, 985, 1.26], blur: 0, yaw: [-0.2,0.02] },
  { to: 10.5, a: [595, 925, 1.32], b: [585, 905, 1.42], blur: 5, yaw: [0.14,-0.1] },
  { to: 13.75, a: [575, 965, 1.3], b: [545, 940, 1.0], blur: 0, yaw: [-0.34,0.02] },
  { to: 16.6, kind: 'hero', a: [592, 1010, 1.12], b: [592, 985, 1.22], blur: 0, yaw: [-0.26,0.24] },
  { to: 99, a: [520, 975, 1.16], b: [505, 965, 1.24], blur: 0, len: 3, yaw: [0.2,0.06] },
];
const SUBS = [
  [0, 0.75, '*Waduh!*'], [0.79, 2.0, 'Gawat, *gawat!*'], [2.1, 3.3, 'Gue baru sadar'], [3.3, 5.05, 'kalau dompet gue *ketinggalan!*'],
  [5.5, 6.95, '*Hebat banget,* Bim.'], [7.15, 8.65, 'Baru juga keluar rumah,'], [8.8, 10.2, 'udah bikin *masalah.*'],
  [10.8, 13.4, 'Dan begitulah *petualangan* mereka dimulai.'], [14.1, 16.55, 'Dua orang dengan kemampuan *luar biasa...*'], [16.98, 18.6, 'untuk *menciptakan masalah.*'],
];

const layer = ([x, y, z], p) => `translate(540 960) scale(${1 + (z - 1) * p}) translate(${-(540 + (x - 540) * p)} ${-(960 + (y - 960) * p)})`;
const Svg = ({ children, style }) => <svg viewBox="0 0 1080 1920" width="1080" height="1920" style={{ position: 'absolute', inset: 0, ...style }}>{children}</svg>;
const Rays = ({ t }) => (<Svg><defs><radialGradient id="rb"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ee6a3c" /></radialGradient></defs>
  <rect width="1080" height="1920" fill="url(#rb)" /><g transform={`translate(540 960) rotate(${t * 9})`}>{Array.from({ length: 14 }, (_, i) => <path key={i} d="M0 0L-150 -1500H150Z" transform={`rotate(${(i * 360) / 14})`} fill="#fff3bf" opacity=".34" />)}</g>
  {Array.from({ length: 18 }, (_, i) => { const v = (t * 0.35 + i * 0.137) % 1; return <circle key={i} cx={(i * 211) % 1080} cy={1900 - v * 1900} r={5 + (i % 4) * 3} fill="#fff" opacity={0.7 * Math.sin(v * Math.PI)} />; })}</Svg>);

const Sub = ({ t }) => {
  const s = SUBS.find(([a, b]) => t >= a && t < b); if (!s) return null;
  const k = spr(t - s[0] + 0.02, 24, 0.6), out = ease((s[1] - t) / 0.1);
  return (<div style={{ position: 'absolute', left: 90, right: 90, top: 1500, height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily, fontWeight: 800, fontSize: 78, lineHeight: 1.08, color: '#fff', opacity: out, transform: `scale(${lerp(0.82, 1, k)}) translateY(${(1 - k) * 26}px)`, WebkitTextStroke: `16px ${INK}`, paintOrder: 'stroke fill', textWrap: 'balance' }}>
    <span>{s[2].split('*').map((w, i) => <span key={i} style={{ color: i % 2 ? '#ffc93c' : '#fff' }}>{w}</span>)}</span></div>);
};

const Film = () => {
  const t = useCurrentFrame() / 30, i = SHOTS.findIndex((s) => t < s.to), sh = SHOTS[i], from = i ? SHOTS[i - 1].to : 0;
  const u = ease((t - from) / (sh.len ?? sh.to - from)), punch = 0.035 * Math.exp(-(t - from) * 9);
  const flick = t > 17.38 && t < DARK ? Math.sin(t * 95) > -0.1 : true, on = t < DARK && flick, dark = t >= DARK;
  const quake = 13 * Math.exp(-Math.max(0, t - 17.36) * 7) * (t > 17.36 ? 1 : 0) + (t < 0.6 ? 12 * Math.exp(-t * 7) : 0);
  let body = <Table t={t} />;
  if (sh.kind !== 'wallet') {
    const c = [0, 1, 2].map((k) => lerp(sh.a[k], sh.b[k], u)), hero = sh.kind === 'hero', cape = hero ? spr(t - from + 0.05, 9, 0.6) : 0;
    const shot = { x: c[0] + 4 * Math.sin(t * 0.9) + quake * Math.sin(t * 71), y: c[1] + 3 * Math.sin(t * 1.3 + 1) + quake * Math.cos(t * 83), zoom: c[2] * (1 + punch), yaw: lerp(sh.yaw[0], sh.yaw[1], u), pitch: hero ? 0.1 : 0.06 };
    const at = (p) => { const q = project(shot, p[0], p[1]); return `translate(${q.x} ${q.y}) scale(${q.s})`; };
    const cast = (eyesOnly) => (<Svg><g transform={at(RAKA)}><Character who="raka" x={0} y={0} t={t} cape={cape} eyesOnly={eyesOnly} /></g>
      <g transform={at(BIMO)}><Character who="bimo" x={0} y={0} t={t} cape={cape} eyesOnly={eyesOnly} />
        {t < 0.7 && Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.283 + 0.2, r = 235 + 90 * ease(t / 0.35); return <path key={k} d={`M${Math.cos(a) * r} ${-610 + Math.sin(a) * r}L${Math.cos(a) * (r + 74)} ${-610 + Math.sin(a) * (r + 74)}`} stroke="#ffe27a" strokeWidth="15" strokeLinecap="round" opacity={ease((0.7 - t) / 0.3)} />; })}
        {t > 17.36 && t < DARK && Array.from({ length: 9 }, (_, k) => { const a = k * 0.7, r = 26 + (t - 17.36) * 330; return <path key={k} d={`M${-186 + Math.cos(a) * r * 0.5} ${-415 + Math.sin(a) * r * 0.5}L${-186 + Math.cos(a) * r} ${-415 + Math.sin(a) * r}`} stroke="#fff6a8" strokeWidth="9" strokeLinecap="round" />; })}
      </g></Svg>);
    body = (<>
      {hero ? <><Rays t={t} /><AbsoluteFill><Podium t={t} shot={shot} bodies={BODIES} /></AbsoluteFill></> : <AbsoluteFill><Street t={t} shot={shot} on={on} blur={sh.blur ? 4 : 0} bodies={BODIES} /></AbsoluteFill>}
      {cast(false)}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(8,10,30,.5) 100%)' }} />
      {!on && !dark && <AbsoluteFill style={{ background: 'rgba(6,9,24,.45)' }} />}
      {dark && <><AbsoluteFill style={{ background: 'rgba(5,8,20,.93)' }} />{cast(true)}</>}
    </>);
  }
  const card = spr(t - 19.1, 15, 0.5);
  return (<AbsoluteFill style={{ background: '#000' }}>{body}
    {t < 2.05 && <div style={{ position: 'absolute', top: 190, width: '100%', textAlign: 'center', fontFamily, fontWeight: 800, fontSize: 50, color: '#fff', WebkitTextStroke: `11px ${INK}`, paintOrder: 'stroke fill', opacity: ease((2.05 - t) / 0.2) }}>Eps. 1 · <span style={{ color: '#ffc93c' }}>Dompet</span></div>}
    <Sub t={t} />
    {t > 19.1 && <div style={{ position: 'absolute', top: 1180, width: '100%', textAlign: 'center', fontFamily, fontWeight: 800, fontSize: 132, color: '#ffc93c', transform: `scale(${card}) rotate(-3deg)` }}>BERSAMBUNG</div>}
    <Audio src={staticFile('voice.wav')} /></AbsoluteFill>);
};

registerRoot(() => <Composition id="film" component={Film} width={1080} height={1920} fps={30} durationInFrames={618} />);
