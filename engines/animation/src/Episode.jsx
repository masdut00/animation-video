import React from 'react';
import { AbsoluteFill, Html5Audio, useCurrentFrame } from 'remotion';
import LATAR from '../../../library/sets/index.js';
import LOOKS from '../../../library/characters/index.js';
import { KartuAkhir, Subtitle } from './Subtitle.jsx';
import { shotPada } from './rig/pose.js';
import { Stage } from './stage/Stage.jsx';
import { pemainPada, shotCamera } from './stage/camera.js';

export const Episode = ({ timeline }) => {
  const { fps, akhir, sub, gaya } = timeline;
  const t = useCurrentFrame() / fps;
  // kartu penutup menahan gambar terakhir
  const tGambar = Math.min(t, (Math.ceil(akhir.dari * fps - 1e-6) - 1) / fps);
  const shot = shotPada(timeline, tGambar), pemain = pemainPada(timeline, tGambar, { ...LOOKS, ...timeline.looks });
  const cam = shotCamera(shot, (tGambar - shot.dari) / (shot.sampai - shot.dari), pemain, LATAR[shot.latar].meta);
  return (
    <AbsoluteFill>
      <Stage shot={shot} cam={cam} t={tGambar} pemain={pemain} />
      <Subtitle sub={sub} t={t} gaya={gaya} />
      <KartuAkhir akhir={akhir} t={t} gaya={gaya} />
      {/* seluruh suara sudah dicampur mcp/lib/render.mjs menjadi satu file */}
      {timeline.suara && <Html5Audio src={timeline.suara} />}
    </AbsoluteFill>
  );
};
