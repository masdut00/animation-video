import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Episode } from './Episode.jsx';
import { muatFont } from './Subtitle.jsx';

const Akar = () => (
  <Composition id="episode" component={Episode} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ timeline: null }}
    calculateMetadata={({ props: { timeline } }) => ({ durationInFrames: timeline?.frames ?? 1, fps: timeline?.fps ?? 30 })} />
);

muatFont().then(() => registerRoot(Akar));
