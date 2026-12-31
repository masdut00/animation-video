import React from 'react';
import { AbsoluteFill, Html5Audio, Sequence, useCurrentFrame } from 'remotion';
import LATAR from '../../../library/sets/index.js';
import LOOKS from '../../../library/characters/index.js';
import { KartuAkhir, Subtitle } from './Subtitle.jsx';
import { volumeMusik } from './musik.js';
import { shotPada } from './rig/pose.js';
import { Stage } from './stage/Stage.jsx';
import { pemainPada, shotCamera } from './stage/camera.js';

// `file` di sini sudah berupa alamat yang disajikan mcp/lib/render.mjs; `detik` dan `gain` juga diisi di sana.
const Suara = React.memo(({ timeline: { fps, baris, bunyi, musik } }) => {
  const f = (detik) => Math.round(detik * fps);
  return (
    <>
      {baris.map((b, i) => b.file && (
        <Sequence key={`b${i}`} layout="none" from={f(b.dari)} durationInFrames={Math.max(1, f(b.sampai - b.dari) + 1)}><Html5Audio src={b.file} volume={b.gain} /></Sequence>
      ))}
      {bunyi.map((b, i) => (
        <Sequence key={`s${i}`} layout="none" from={f(b.t)} durationInFrames={Math.max(1, f(b.detik))}><Html5Audio src={b.file} volume={b.volume * b.gain} /></Sequence>
      ))}
      {musik.flatMap((m, i) => {
        const awal = f(m.dari), akhir = f(m.sampai), putaran = f(m.detik);
        return Array.from({ length: Math.ceil((akhir - awal) / putaran) }, (_, k) => {
          const dari = awal + k * putaran;
          return (
            <Sequence key={`m${i}-${k}`} layout="none" from={dari} durationInFrames={Math.min(putaran, akhir - dari)}>
              <Html5Audio src={m.file} volume={(n) => m.gain * volumeMusik({ baris }, m, (dari + n) / fps)} />
            </Sequence>
          );
        });
      })}
    </>
  );
});

export const Episode = ({ timeline }) => {
  const { fps, akhir, sub, gaya } = timeline;
  const t = useCurrentFrame() / fps;
  // kartu penutup menahan gambar terakhir
  const tGambar = Math.min(t, (Math.ceil(akhir.dari * fps - 1e-6) - 1) / fps);
  const shot = shotPada(timeline, tGambar), pemain = pemainPada(timeline, tGambar, LOOKS);
  const cam = shotCamera(shot, (tGambar - shot.dari) / (shot.sampai - shot.dari), pemain, LATAR[shot.latar].meta);
  return (
    <AbsoluteFill>
      <Stage shot={shot} cam={cam} t={tGambar} pemain={pemain} />
      <Subtitle sub={sub} t={t} gaya={gaya} />
      <KartuAkhir akhir={akhir} t={t} gaya={gaya} />
      <Suara timeline={timeline} />
    </AbsoluteFill>
  );
};
