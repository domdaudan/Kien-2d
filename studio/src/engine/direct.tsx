import React from 'react';
import { VoiceWord } from './life';

// What makes a talking shot worth watching: moves tied to the words and the mood, each with a reason, with quiet between them. No topic or character here.
const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
export const ease = (k: number) => { const x = clamp01(k); return x * x * (3 - 2 * x); };
/** Arrives fast, goes a little past, and settles: for anything that should feel placed, not floated. */
export const snap = (k: number) => { const x = clamp01(k), s = 1.7; return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };

/** One speaker's stressed moments, in frames: where a phrase starts, and its longest word. */
export const speechBeats = (words: VoiceWord[], spk: string, fps = 30) => {
  const mine = words.filter((w) => w.spk === spk && w.e > w.s);
  const phrases: VoiceWord[][] = [];
  for (const w of mine) {
    const last = phrases[phrases.length - 1];
    if (last && w.s - last[last.length - 1].e < 0.35) last.push(w);
    else phrases.push([w]);
  }
  const beats: number[] = [];
  for (const p of phrases) {
    const long = p.reduce((a, b) => (b.e - b.s > a.e - a.s ? b : a));
    for (const w of [p[0], long]) beats.push(Math.round(w.s * fps));
  }
  return [...new Set(beats)].sort((a, b) => a - b).filter((b, i, all) => i === 0 || b - all[i - 1] >= 8);
};

/** A quick push that fades: 1 just after the beat, 0 again by `decay` frames; it starts a touch early, as a body does before a word. */
export const kick = (beats: number[], f: number, decay = 13) => {
  let v = 0;
  for (const b of beats) {
    const x = f - (b - 2);
    if (x >= 0 && x < decay) v = Math.max(v, x < 3 ? x / 3 : 1 - ease((x - 3) / (decay - 3)));
  }
  return v;
};

const TURNS = [1.7, -1.3, 2.1, -1.6];
/** The head on the words: it takes a new angle at each beat, holds it, and nods; back to rest after the speech. For <Puppet motion=...>. */
export const headAt = (beats: number[], f: number, nod = 9) => {
  const i = beats.reduce((n, b, k) => (b - 2 <= f ? k : n), -1);
  if (i < 0) return { turn: 0, nod: 0 };
  const angle = (k: number) => (k < 0 ? 0 : TURNS[k % TURNS.length]);
  const turn = angle(i - 1) + (angle(i) - angle(i - 1)) * snap((f - (beats[i] - 2)) / 7);
  return { turn: turn * (1 - ease((f - beats[i] - 24) / 12)), nod: nod * kick(beats, f) };
};

/** Steps of a value through a shot, [[t, value], ...]: the value in force, and how far the change into it has come. */
export const stepAt = <T,>(steps: [number, T][], t: number, frames = 4) => {
  const i = steps.reduce((n, s, k) => (s[0] <= t ? k : n), 0);
  return { value: steps[i][1], from: steps[Math.max(0, i - 1)][1], k: i === 0 ? 1 : ease((t - steps[i][0]) / frames) };
};
export const glide = (steps: [number, number][], t: number, frames = 5) => {
  const s = stepAt(steps, t, frames);
  return s.from + (s.value - s.from) * s.k;
};

/** The camera of one shot: a slow drift the eye barely notices, and an optional `punch` that snaps in on a word (t in the shot). `near` is drawn closer to the lens and slides further. */
export const ShotCam: React.FC<{ t: number; len: number; zoom?: [number, number]; pan?: [number, number]; focus?: [number, number]; punch?: { at: number; amount: number }; near?: React.ReactNode; children: React.ReactNode }> = ({ t, len, zoom = [1.03, 1.06], pan = [0, 0], focus = [960, 540], punch, near, children }) => {
  const p = clamp01(t / Math.max(1, len));
  const z = (zoom[0] + (zoom[1] - zoom[0]) * p) * (punch && t >= punch.at ? 1 + punch.amount * snap((t - punch.at) / 7) : 1);
  const x = pan[0] + (pan[1] - pan[0]) * p;
  const layer = (shift: number): React.CSSProperties => ({ position: 'absolute', width: 1920, height: 1080, transformOrigin: `${focus[0]}px ${focus[1]}px`, transform: `translate(${shift}px, 0) scale(${z})` });
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div style={layer(x)}>{children}</div>
      {near ? <div style={layer(x * 2.4)}>{near}</div> : null}
    </div>
  );
};

/** The setting takes on the mood: put it after the background and before the characters, so they stay clear. */
export const Mood: React.FC<{ color: string; amount: number }> = ({ color, amount }) => (
  <div style={{ position: 'absolute', inset: -200, background: color, opacity: amount, mixBlendMode: 'multiply' }} />
);

/** A flat colour with rays turning slowly behind a character: the setting gives way to a feeling. */
export const MoodRays: React.FC<{ t: number; at: [number, number]; color: string; ray: string; count?: number }> = ({ t, at, color, ray, count = 16 }) => (
  <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, background: color }}>
    <g transform={`rotate(${t * 0.35} ${at[0]} ${at[1]})`}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2, w = Math.PI / count / 1.7, R = 2400;
        return <polygon key={i} points={`${at[0]},${at[1]} ${at[0] + Math.cos(a - w) * R},${at[1] + Math.sin(a - w) * R} ${at[0] + Math.cos(a + w) * R},${at[1] + Math.sin(a + w) * R}`} fill={ray} />;
      })}
    </g>
  </svg>
);

/** A white flash that hides a hard change. */
export const Flash: React.FC<{ t: number; frames?: number }> = ({ t, frames = 4 }) => (t < frames ? <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0.85 * (1 - t / frames) }} /> : null);
