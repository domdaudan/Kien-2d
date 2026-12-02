import React from 'react';
import { AbsoluteFill } from 'remotion';
import { rnd } from './anim';

/** The finish laid over a whole episode, the look of the "drawn people on photos" genre: a warm film grade with lifted
 *  blacks, a rounded frame line, drifting dust and a soft light orb. Set it per episode: `finish` in defineEpisode.
 *  Every part is optional; leave it all out and the episode looks as before. */
export type FinishDef = {
  /** CSS filter on the picture, e.g. 'sepia(0.18) saturate(1.2) contrast(0.94)' */
  grade?: string;
  /** colour laid in the shadows with `lighten`, so black never goes below it (a faded print), and its strength 0..1 */
  lift?: [string, number];
  /** colour washed over the picture with `soft-light`, and its strength 0..1 */
  tint?: [string, number];
  /** a rounded line inside the frame: its colours run along the edge as a gradient */
  frame?: { colors: string[]; inset?: number; radius?: number; width?: number; outside?: number };
  /** how many dust specks drift across */
  dust?: number;
  /** soft light orbs: [x, y] in 0..1 of the frame */
  orbs?: [number, number][];
};

const Dust: React.FC<{ f: number; n: number; W: number; H: number }> = ({ f, n, W, H }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const speed = 0.25 + rnd(7, i) * 0.6;
      const x = (rnd(3, i) * W + f * speed * 0.6) % W;
      const y = (rnd(5, i) * H + f * speed) % H;
      const r = 1.2 + rnd(11, i) * 2.6;
      const o = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(f / (14 + rnd(13, i) * 20) + i));
      return <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={o} />;
    })}
  </>
);

const Orb: React.FC<{ f: number; at: [number, number]; i: number; W: number; H: number }> = ({ f, at, i, W, H }) => {
  const x = at[0] * W + Math.sin(f / 70 + i) * 14;
  const y = at[1] * H + Math.cos(f / 90 + i * 2) * 10;
  const o = 0.65 + 0.3 * Math.sin(f / 25 + i);
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={34} fill="url(#finOrb)" />
      <circle cx={x} cy={y} r={15} fill="#FFFFFF" opacity={0.9} />
    </g>
  );
};

const Frame: React.FC<{ def: NonNullable<FinishDef['frame']>; W: number; H: number }> = ({ def, W, H }) => {
  const inset = def.inset ?? 32, r = def.radius ?? 36, w = def.width ?? 7;
  const x0 = inset, y0 = inset, x1 = W - inset, y1 = H - inset;
  const rounded = `M${x0 + r},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - r} Q${x1},${y1} ${x1 - r},${y1} H${x0 + r} Q${x0},${y1} ${x0},${y1 - r} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} Z`;
  return (
    <>
      <defs>
        <linearGradient id="finEdge" x1="0" y1="0" x2="1" y2="0">
          {def.colors.map((c, i) => <stop key={i} offset={`${(i / Math.max(1, def.colors.length - 1)) * 100}%`} stopColor={c} />)}
        </linearGradient>
      </defs>
      {/* the picture past the line is washed out, so the eye stays inside */}
      <path d={`M0,0 H${W} V${H} H0 Z ${rounded}`} fillRule="evenodd" fill="#FFFFFF" opacity={def.outside ?? 0.28} />
      <path d={rounded} fill="none" stroke="url(#finEdge)" strokeWidth={w + 6} opacity={0.85} />
      <path d={rounded} fill="none" stroke="#FFFFFF" strokeWidth={w} />
    </>
  );
};

/** The overlays of the finish (the grade itself is a filter the episode puts on the picture). */
export const FinishOver: React.FC<{ def: FinishDef; f: number; size: [number, number] }> = ({ def, f, size }) => {
  const [W, H] = size;
  return (
    <>
      {def.lift ? <AbsoluteFill style={{ backgroundColor: def.lift[0], opacity: def.lift[1], mixBlendMode: 'lighten' }} /> : null}
      {def.tint ? <AbsoluteFill style={{ backgroundColor: def.tint[0], opacity: def.tint[1], mixBlendMode: 'soft-light' }} /> : null}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <defs>
          <radialGradient id="finOrb">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.7} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </radialGradient>
        </defs>
        {def.dust ? <Dust f={f} n={def.dust} W={W} H={H} /> : null}
        {(def.orbs ?? []).map((at, i) => <Orb key={i} f={f} at={at} i={i} W={W} H={H} />)}
        {def.frame ? <Frame def={def.frame} W={W} H={H} /> : null}
      </svg>
    </>
  );
};
