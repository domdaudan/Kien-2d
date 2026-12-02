import React from 'react';
import { Img, staticFile } from 'remotion';
import { AbsoluteFill } from 'remotion';
import { Flash, Mood, MoodRays, ShotCam, glide, headAt, kick, snap, speechBeats, stepAt } from './direct';
import { StepRig, SteppingBust, WalkPast, WalkSet, WalkToward } from './walk';
import { VoiceWord, talkAt } from './life';
import { Puppet, PuppetParts } from './puppet';
import { ShotProps } from './episode';
import { FONT } from './fonts';

// Draws a shot from the plain data npm run direct writes (directed.json): no episode needs code of its own.
type Face = [number, string];
export type Directed = {
  id: string; room?: { src: string; zoom: number; cx: number; blur?: number };
  /** a walking shot: it replaces the room and the camera */
  walk?: { kind: 'past' | 'toward'; dir: number; set: WalkSet; rig: StepRig; x: number; y: number; scale: number };
  cam?: { zoom: [number, number]; pan: [number, number]; focus: [number, number]; punchF?: number; punch?: number; roll?: number };
  front: Standing;
  /** others in the frame, facing the camera too (a full shot of both people) */
  also?: Standing[];
  back?: { who: string; left: number; top: number; width: number; hop?: number; hopF?: number; decay?: number };
  mood?: { color: string; amount: number; fade?: number };
  rays?: { color: string; ray: string };
  flash?: boolean;
  caption?: string;
};
export type Cast = Record<string, PuppetParts>;
/** x, y: where the nose sits; foot, when given, puts the drawing's foot on that point instead (a full shot on the ground) */
type Standing = { who: string; x: number; y: number; scale: number; faces: Face[]; looks: [number, number][]; poses?: [number, string][]; foot?: [number, number]; shadow?: boolean; idle?: number; wind?: number;
  /** a view drawn the other way round; soft focus in px; drawn in front of the speaker (an over-the-shoulder back); left out of frame */
  flip?: boolean; blur?: number; near?: boolean; hidden?: boolean;
  /** [t, cast key]: the drawing changes to another pose at t in the shot (crossing the arms...), with a small settle */
  swaps?: [number, string, number][] };

const Person: React.FC<{ d: Standing; cast: Cast; seed: number; words: VoiceWord[]; t: number; f: number }> = ({ d, cast, seed, words, t, f }) => {
  const swap = [...(d.swaps ?? [])].reverse().find((s) => s[0] <= t);
  const key = swap ? swap[1] : d.who;
  const parts = cast[key];
  const [noseX, noseY] = parts.nose ?? parts.neck;
  const face = stepAt(d.faces, t);
  const change = [...(d.poses ?? [])].reverse().find((p) => p[0] <= t);
  const settle = change && change[1] ? 10 * (1 - snap((t - change[0]) / 8)) : swap ? 14 * (1 - snap((t - swap[0]) / 7)) : 0;
  if (d.hidden) return null;
  // a view of a person (an/views/back) talks with that person's words
  const speaker = d.who.split('/')[0];
  const puppet = (
    <Puppet
      parts={parts} pose={change?.[1] || undefined} face={face.value} faceFrom={face.from} faceK={face.k} look={glide(d.looks, t)} shadow={d.shadow ?? false} t={f} seed={seed} idle={d.idle} wind={d.wind} flip={d.flip}
      talk={talkAt(words, f, speaker)} motion={headAt(speechBeats(words, speaker), f)}
      x={d.foot ? d.foot[0] : d.x + (parts.foot[0] - noseX) * d.scale} y={(d.foot ? d.foot[1] : d.y + (parts.foot[1] - noseY) * d.scale) + settle} scale={swap ? swap[2] : d.scale}
    />
  );
  return d.blur ? <div style={{ position: 'absolute', inset: 0, filter: `blur(${d.blur}px)` }}>{puppet}</div> : puppet;
};

// an outline made of shadows: a text stroke would eat into the letters and the Vietnamese marks
const OUTLINE = Array.from({ length: 16 }, (_, i) => `${(Math.cos((i / 8) * Math.PI) * 4).toFixed(1)}px ${(Math.sin((i / 8) * Math.PI) * 4).toFixed(1)}px 0 #14100F`).join(', ');

/** The line as it is said, large and clear at the foot of the picture. */
const Caption: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: 'absolute', left: 120, right: 120, bottom: 54, textAlign: 'center', font: `800 50px "${FONT.title}", Arial, sans-serif`, color: '#fff', textShadow: OUTLINE }}>{text}</div>
);

export const autoShots = (spec: Directed[], cast: Cast, words: VoiceWord[]) => {
  const names = Object.keys(cast);
  const shots: Record<string, React.FC<ShotProps>> = {};
  for (const d of spec) {
    const Shot: React.FC<ShotProps> = ({ t, f, len }) => {
      if (d.walk) {
        const w = d.walk;
        const person = <Person d={d.front} cast={cast} seed={names.indexOf(d.front.who) + 1} words={words} t={t} f={f} />;
        return (
          <AbsoluteFill style={{ overflow: 'hidden' }}>
            {w.kind === 'past' ? <WalkPast set={w.set} f={f} dir={w.dir}><SteppingBust rig={w.rig} f={f} x={w.x} y={w.y} scale={w.scale} flip={w.dir > 0} /></WalkPast> : <WalkToward src={w.set.along!} t={t} len={len} f={f}>{person}</WalkToward>}
            {d.caption ? <Caption text={d.caption} /> : null}
          </AbsoluteFill>
        );
      }
      const cam = d.cam!, room = d.room!;
      const b = d.back;
      const near = b ? <Img src={staticFile(`${cast[b.who].dir}/back.png`)} style={{ position: 'absolute', left: b.left, top: b.top - (b.hop ? b.hop * kick([b.hopF ?? 0], f, b.decay ?? 13) : 0), width: b.width }} /> : undefined;
      const punch = cam.punchF === undefined ? undefined : { at: t + cam.punchF - f, amount: cam.punch ?? 0.2 };
      const { mood, rays } = d;
      return (
        <>
          <div style={{ position: 'absolute', inset: 0, transform: cam.roll ? `rotate(${cam.roll}deg) scale(${1 + Math.abs(cam.roll) * 0.022})` : undefined }}>
          <ShotCam t={t} len={len} zoom={cam.zoom} pan={cam.pan} focus={cam.focus} punch={punch} near={near}>
            {rays ? <MoodRays t={t} at={cam.focus} color={rays.color} ray={rays.ray} /> : (
              <Img src={staticFile(room.src)} style={{ position: 'absolute', width: 1920 * room.zoom, height: 1080 * room.zoom, left: 960 - room.cx * room.zoom, top: 540 - 540 * room.zoom, filter: room.blur ? `blur(${room.blur}px)` : undefined, transform: room.blur ? 'scale(1.03)' : undefined }} />
            )}
            {mood && !rays ? <Mood color={mood.color} amount={mood.amount * (mood.fade ? Math.min(1, t / mood.fade) : 1)} /> : null}
            {(d.also ?? []).filter((o) => !o.near).map((o) => <Person key={o.who} d={o} cast={cast} seed={names.indexOf(o.who) + 1} words={words} t={t} f={f} />)}
            <Person d={d.front} cast={cast} seed={names.indexOf(d.front.who) + 1} words={words} t={t} f={f} />
            {(d.also ?? []).filter((o) => o.near).map((o) => <Person key={o.who} d={o} cast={cast} seed={names.indexOf(o.who) + 1} words={words} t={t} f={f} />)}
          </ShotCam>
          </div>
          {d.flash ? <Flash t={t} /> : null}
          {d.caption ? <Caption text={d.caption} /> : null}
        </>
      );
    };
    shots[d.id] = Shot;
  }
  return shots;
};
