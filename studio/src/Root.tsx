import React from 'react';
import { Composition } from 'remotion';
import './engine/fonts';
import { STUDIO } from './studio.config';
import type { EpisodeDef } from './engine';

// The studio knows no project by name: it finds them in projects/<project>/. Each episode gets <Id> (the film) and
// <Id>Board (one frame per shot, for the storyboard). A project may add its own sheets in compositions.tsx.
export type ExtraComposition = { id: string; component: React.FC; durationInFrames: number; width?: number; height?: number };

const episodeFiles = require.context('../../projects', true, /^\.\/[^/]+\/episodes\/[^/]+\/index\.tsx$/);
const EPISODES = episodeFiles.keys().flatMap((k) => Object.values(episodeFiles<Record<string, unknown>>(k)).filter((v) => typeof v === 'object' && v !== null && 'Main' in v) as EpisodeDef[]);
const extraFiles = require.context('../../projects', true, /^\.\/[^/]+\/compositions\.tsx$/);
const EXTRAS = extraFiles.keys().flatMap((k) => extraFiles<{ default: ExtraComposition[] }>(k).default);

export const Root: React.FC = () => {
  const common = { width: STUDIO.width, height: STUDIO.height, fps: STUDIO.fps };
  return (
    <>
      {EPISODES.map((e) => (
        <React.Fragment key={e.id}>
          <Composition id={e.id} component={e.Main} durationInFrames={Math.max(1, e.total)} {...common} {...(e.size ? { width: e.size[0], height: e.size[1] } : {})} />
          <Composition id={`${e.id}Board`} component={e.Board} durationInFrames={Math.max(1, e.shotCount)} {...common} {...(e.size ? { width: e.size[0], height: e.size[1] } : {})} />
        </React.Fragment>
      ))}
      {EXTRAS.map((c) => <Composition key={c.id} {...common} {...c} />)}
    </>
  );
};
