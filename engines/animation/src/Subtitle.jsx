import React from 'react';
import baloo from './font/Baloo2.ttf';
import { ease, lerp, spr } from './motion.js';

const TINTA = '#1d1a2b', GARIS = 0.205; // tebal garis tepi terhadap ukuran huruf
const KELUARGA = '"Baloo 2"';

// Ukuran huruf dihitung dari lebar teks, jadi font harus sudah ada sebelum gambar pertama.
export const muatFont = async () => { document.fonts.add(await new FontFace('Baloo 2', `url(${baloo})`, { weight: '400 800' }).load()); };

const kuas = document.createElement('canvas').getContext('2d');
const lebarKata = (kata) => {
  kuas.font = `800 100px ${KELUARGA}, sans-serif`;
  return kuas.measureText(kata.map((k) => k.teks).join(' ')).width / 100;
};

// Satu baris bila muat, selain itu dua baris yang paling seimbang, lalu huruf mengecil sampai muat di `lebar`.
function tata(bagian, ukuran, lebar) {
  let baris = [bagian], w = lebarKata(bagian);
  if (w * ukuran > lebar) {
    for (let i = 1; i < bagian.length; i++) {
      const dua = [bagian.slice(0, i), bagian.slice(i)], terlebar = Math.max(...dua.map(lebarKata));
      if (terlebar < w) [baris, w] = [dua, terlebar];
    }
  }
  return { baris, ukuran: Math.min(ukuran, lebar / (w + GARIS)) };
}

const Teks = ({ bagian, ukuran, lebar, aksen, style }) => {
  const t = tata(bagian, ukuran, lebar);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', whiteSpace: 'pre', fontFamily: `${KELUARGA}, sans-serif`, fontWeight: 800, fontSize: t.ukuran, lineHeight: 1.08, color: '#fff', WebkitTextStroke: `${GARIS * t.ukuran}px ${TINTA}`, paintOrder: 'stroke fill', ...style }}>
      {t.baris.map((kata, i) => (
        <div key={i}>{kata.map((k, j) => <span key={j} style={k.tekan ? { color: aksen } : undefined}>{j ? ' ' : ''}{k.teks}</span>)}</div>
      ))}
    </div>
  );
};

// gaya = timeline.gaya: { aksen, ukuran }
export const Subtitle = ({ sub, t, gaya }) => {
  const s = sub.find(({ dari, sampai }) => t >= dari - 1e-6 && t < sampai - 1e-6);
  if (!s) return null;
  const k = spr(t - s.dari + 0.02, 24, 0.6);
  // 880, bukan 900: pegas melewati ukuran akhirnya sekitar 2%
  return <Teks bagian={s.bagian} ukuran={gaya.ukuran} aksen={gaya.aksen} lebar={880} style={{ top: 1500, height: 260, opacity: ease((s.sampai - t) / 0.1), transform: `scale(${lerp(0.82, 1, k)}) translateY(${(1 - k) * 26}px)` }} />;
};

export const KartuAkhir = ({ akhir, t, gaya }) => {
  const d = t - akhir.dari;
  if (d < -1e-6) return null;
  const bagian = akhir.teks.trim().split(/\s+/).map((teks) => ({ teks, tekan: true }));
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: '#080a1e', opacity: 0.45 * ease(d / 0.35) }} />
      <Teks bagian={bagian} ukuran={132} aksen={gaya.aksen} lebar={840} style={{ top: 1500, height: 300, opacity: ease(d / 0.1), transform: `scale(${lerp(0.5, 1, spr(d + 0.02, 15, 0.55))}) rotate(-3deg)` }} />
    </>
  );
};
