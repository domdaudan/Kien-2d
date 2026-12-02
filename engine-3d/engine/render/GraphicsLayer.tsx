// Hand-drawn graphics that belong to the cartoon: digits written on with a pen stroke, chalk marks, a boiling line and
// animation on threes, drawn in the characters' ink. Units are 1080 x 1920 composition pixels.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { GraphicCue } from "../pack";

const INK = "#241726", CHALK = "#efe6d2";
const STEP = 3; // animate on threes, like the drawn line it sits next to
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

const DIGIT: Record<string, { d: string; w: number }> = {
  "0": { d: "M50 12 C 18 14, 8 60, 12 96 C 16 140, 40 152, 58 148 C 86 142, 94 96, 90 62 C 86 26, 70 10, 50 12", w: 104 },
  "1": { d: "M26 42 C 36 34, 46 24, 54 12 C 52 60, 52 100, 54 150", w: 78 },
  "7": { d: "M12 20 C 36 16, 64 18, 92 14 C 76 56, 58 100, 44 152", w: 102 },
  "9": { d: "M84 50 C 78 18, 30 8, 18 42 C 8 76, 64 90, 84 50 C 88 90, 82 124, 66 150", w: 102 },
  ".": { d: "M16 146 L 18 148", w: 36 },
};

/** Filter that redraws the line a little differently every few frames. */
const Boil: React.FC<{ id: string; f: number; scale?: number }> = ({ id, f, scale = 5 }) => (
  <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={2} seed={Math.floor(f / 6) % 5} />
    <feDisplacementMap in="SourceGraphic" scale={scale} />
  </filter>
);

/** Writes a number stroke by stroke, one digit after the other. */
const InkNumber: React.FC<{ c: GraphicCue; f: number; g: number }> = ({ c, f, g }) => {
  const size = c.size ?? 1, digits = c.text.split(""), writeFrames = Math.max(14, Math.min(26, digits.length * 6));
  let x = 0;
  const parts = digits.map((ch, i) => {
    const glyph = DIGIT[ch], u = clamp01(((g - c.a) / writeFrames) * digits.length - i), at = x;
    x += glyph.w;
    return <path key={i} d={glyph.d} transform={`translate(${at} 0)`} fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - u} opacity={u > 0 ? 1 : 0} />;
  });
  const sub = g >= c.a + writeFrames;
  return (
    <div style={{ position: "absolute", left: 540, top: c.y ?? 190, transform: `translateX(-50%) rotate(${c.rot ?? -2}deg)`, textAlign: "center" }}>
      <svg width={x * size + 40} height={170 * size + 20} viewBox={`-20 -10 ${x + 40} ${190}`} style={{ overflow: "visible", display: "block", margin: "0 auto" }}>
        <defs><Boil id={`b${c.a}`} f={f} /></defs>
        <g filter={`url(#b${c.a})`}>{parts}</g>
      </svg>
      {c.sub ? <div style={{ fontFamily: '"Marker Felt", "Noteworthy"', fontSize: 58, color: INK, marginTop: 4, opacity: sub ? 1 : 0, whiteSpace: "nowrap" }}>{c.sub}</div> : null}
    </div>
  );
};

/** Chalk tally on the dark vault: one stroke each time the step happens. */
const Tally: React.FC<{ c: GraphicCue; f: number; g: number }> = ({ c, f, g }) => (
  <div style={{ position: "absolute", left: 540, top: c.y ?? 170, transform: `translateX(-50%) rotate(${c.rot ?? -3}deg)`, textAlign: "center" }}>
    <svg width={330} height={170} viewBox="0 0 330 170" style={{ overflow: "visible", display: "block", margin: "0 auto" }}>
      <defs><Boil id={`t${c.a}`} f={f} scale={6} /></defs>
      <g filter={`url(#t${c.a})`} stroke={CHALK} strokeWidth={15} strokeLinecap="round" fill="none" opacity={0.92}>
        {c.steps!.map((s, i) => {
          const u = clamp01((g - s.f) / 7);
          return <path key={i} d={`M${48 + i * 112 + (i % 2) * 8} 14 C ${44 + i * 112} 60, ${52 + i * 112} 110, ${44 + i * 112 - (i % 2) * 6} 156`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - u} opacity={u > 0 ? 1 : 0} />;
        })}
      </g>
    </svg>
    <div style={{ fontFamily: '"Chalkboard SE", "Noteworthy"', fontSize: 50, color: CHALK, marginTop: 8, opacity: 0.92, whiteSpace: "nowrap" }}>{c.sub}</div>
  </div>
);

export const GraphicsLayer: React.FC<{ cues: GraphicCue[] }> = ({ cues }) => {
  const f = useCurrentFrame(), g = Math.floor(f / STEP) * STEP;
  const cue = cues.find((c) => f >= c.a && f < c.b);
  if (!cue) return null;
  const Comp = cue.kind === "tally" ? Tally : InkNumber;
  return <AbsoluteFill style={{ pointerEvents: "none" }}><Comp c={cue} f={f} g={g} /></AbsoluteFill>;
};
