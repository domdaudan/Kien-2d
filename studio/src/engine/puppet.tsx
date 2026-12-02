import React from 'react';
import { Img, staticFile } from 'remotion';
import { autoBlink, saccade, wobble } from './life';

// A character made from one approved drawing. Mouths are AI-drawn patches swapped by name. The drawn eyes are painted out and every
// eye, brow, tear and blush is drawn here from numbers, so eyes can look around, blink and move smoothly between expressions, the same
// way for any character. All coordinates are the drawing's pixels.
export type EyeBox = { cx: number; cy: number; rx: number; ry: number };
export type PuppetParts = {
  dir: string; size: [number, number]; foot: [number, number]; neck: [number, number];
  /** hanging hair split off by scripts/hair_split.py: hair.png, hair_under.png, hair_flow.png, head_core.png, body_core.png */
  hair?: { pivot: [number, number]; rows: [number, number] };
  /** a view from another side (scripts/view_prep.py): the whole figure as one picture with its drawn eyes, only the mouth swaps */
  flat?: boolean;
  facing?: 'right' | 'left' | 'camera' | 'away'; nose?: [number, number]; eyes: EyeBox[]; skin: string; mouths: string[];
  ink?: string; browInk?: string; iris?: string; lashes?: boolean; headScale?: number;
  /** the drawn eye's width and height, as parts of the painted-out box: keep the width larger for a natural, non-chibi eye */
  eyeSize?: [number, number];
};

export type FaceSpec = {
  shape: 'eye' | 'arc' | 'shock'; // an open eye, a smiling arc, or a wide comic stare
  open: number; // how open: 1 is normal, 0 shut
  slant: number; // upper lid: + lower toward the nose (angry), - higher toward the nose (sad)
  raise: number; // lower lid pushed up: a smile in the eyes
  gazeY: number; // -1 up, 1 down
  brow: number; // brow slant in degrees: + angry, - sad
  browH: number; // brow height, in eye heights
  mouth: string;
  blush: number;
  tears: number;
  sweat: number;
  lines: number; // vertical shock lines over the forehead
};
const F = (o: Partial<FaceSpec>): FaceSpec => ({ shape: 'eye', open: 1, slant: 0, raise: 0, gazeY: 0, brow: 0, browH: 0, mouth: 'neutral', blush: 0, tears: 0, sweat: 0, lines: 0, ...o });

/** The expressions a script can name. */
export const FACES: Record<string, FaceSpec> = {
  neutral: F({}),
  smile: F({ raise: 0.22, brow: -4, browH: 0.08, mouth: 'smile', blush: 0.35 }),
  happy: F({ shape: 'arc', brow: -6, browH: 0.3, mouth: 'wide', blush: 0.75 }),
  sad: F({ open: 0.62, slant: -0.55, gazeY: 0.6, raise: 0.1, brow: -24, browH: 0.18, mouth: 'frown' }),
  crying: F({ open: 0.68, slant: -0.45, raise: 0.12, gazeY: 0.4, brow: -20, browH: 0.05, mouth: 'cry', tears: 1, blush: 0.45 }),
  angry: F({ open: 0.82, slant: 0.42, brow: 22, browH: -0.15, mouth: 'teeth' }),
  surprised: F({ open: 1.25, brow: -8, browH: 0.4, mouth: 'small_o' }),
  shy: F({ open: 0.62, raise: 0.25, gazeY: 0.5, brow: -12, browH: 0.22, mouth: 'tiny', blush: 1 }),
  worried: F({ open: 1.1, slant: -0.4, brow: -22, browH: 0.35, mouth: 'wavy', sweat: 1 }),
  smug: F({ open: 0.58, slant: 0.1, raise: 0.1, brow: 10, mouth: 'smirk' }),
  comic_shock: F({ shape: 'shock', brow: -12, browH: 0.6, mouth: 'shout', sweat: 1, lines: 1 }),
  comic_angry: F({ open: 0.78, slant: 0.6, brow: 28, browH: -0.18, mouth: 'shout' }),
};

/** The mouth at its most open while talking, by the expression's resting mouth; any other expression opens to the plain `open`.
 *  It must differ from the half-open small_o, or the mouth stands still while the character talks. */
export const TALK_OPEN: Record<string, string> = { smile: 'wide', wide: 'wide', cry: 'cry', teeth: 'shout', shout: 'shout' };

const HAIR_BANDS = 40; // thin enough that neighbouring bands never part by a whole pixel

/** Hanging hair bent in the wind, drawn in thin bands: still at the cut under the eyes (no seam), furthest at the tips. */
const HairBands: React.FC<{ parts: PuppetParts; src: string; sway: number }> = ({ parts, src, sway }) => {
  const [W, H] = parts.size;
  const [cut, tips] = parts.hair!.rows;
  return (
    <>
      {Array.from({ length: HAIR_BANDS }, (_, i) => {
        // the first band starts a little above the cut, over the still head: two soft edges meeting would leave a seam
        const a = cut + ((tips - cut) * i) / HAIR_BANDS - (i === 0 ? 3 : 0), b = cut + ((tips - cut) * (i + 1)) / HAIR_BANDS + 1;
        const reach = Math.pow((i + 0.5) / HAIR_BANDS, 1.4);
        return <Img key={i} src={src} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, clipPath: `inset(${a}px 0 ${H - (i === HAIR_BANDS - 1 ? H : b)}px 0)`, transform: `translateX(${sway * reach}px)` }} />;
      })}
    </>
  );
};

const mix = (a: FaceSpec, b: FaceSpec, k: number): FaceSpec => {
  const n = (x: number, y: number) => x + (y - x) * k;
  return { ...(k < 0.5 ? a : b), open: n(a.open, b.open), slant: n(a.slant, b.slant), raise: n(a.raise, b.raise), gazeY: n(a.gazeY, b.gazeY), brow: n(a.brow, b.brow), browH: n(a.browH, b.browH), blush: n(a.blush, b.blush), tears: n(a.tears, b.tears), sweat: n(a.sweat, b.sweat), lines: n(a.lines, b.lines) };
};

const Eye: React.FC<{ e: EyeBox; f: FaceSpec; open: number; side: number; gaze: number; ink: string; lashes: boolean; id: string; gradient: string }> = ({ e, f, open, side, gaze, ink, lashes, id, gradient }) => {
  const { cx, cy, rx, ry } = e;
  const sw = Math.max(3, rx * 0.11);
  const arc = (y: number, bulge: number, w = rx * 0.82) => `M ${cx - w} ${y} Q ${cx} ${y + bulge} ${cx + w} ${y}`;
  if (f.shape === 'arc') return <path d={arc(cy + ry * 0.2, -ry * 0.8)} fill="none" stroke={ink} strokeWidth={sw * 1.15} strokeLinecap="round" />;
  if (f.shape === 'shock') {
    // a wide-open eye with a shrunk iris; only the upper lid is inked: a full ring reads as glasses
    const w = rx * 0.86, h = ry * 1.02, ix = cx + gaze * rx * 0.1;
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx={w} ry={h} fill="#fff" />
        <circle cx={ix} cy={cy} r={rx * 0.3} fill={`url(#${gradient})`} />
        <circle cx={ix} cy={cy} r={rx * 0.14} fill="#140B09" />
        <circle cx={ix - rx * 0.08} cy={cy - ry * 0.1} r={rx * 0.06} fill="#fff" />
        <path d={`M ${cx - w} ${cy} A ${w} ${h} 0 0 1 ${cx + w} ${cy}`} fill="none" stroke={ink} strokeWidth={sw * 0.9} strokeLinecap="round" />
        <path d={`M ${cx - w * 0.5} ${cy + h * 0.87} Q ${cx} ${cy + h * 1.02} ${cx + w * 0.5} ${cy + h * 0.87}`} fill="none" stroke={ink} strokeOpacity={0.55} strokeWidth={sw * 0.35} strokeLinecap="round" />
      </g>
    );
  }
  if (open < 0.14) return <path d={arc(cy + ry * 0.12, ry * 0.32)} fill="none" stroke={ink} strokeWidth={sw * 1.15} strokeLinecap="round" />;
  // the eye opening, drawn smaller than the painted-out area: from the inner corner (toward the nose) to the outer one
  const w = rx * 0.8, h = ry * 0.88;
  const ix = cx - side * w, ox = cx + side * w * 1.02;
  const iy = cy + h * (0.22 + f.slant * 0.5), oy = cy - h * (0.02 + f.slant * 0.5);
  const topY = cy - h * 1.32 * open; // a cubic reaches about three quarters of the way to its handles
  const botY = cy + h * (1.28 - 1.0 * f.raise) * Math.min(1, 0.5 + open * 0.5);
  const hx = side * w * 0.72;
  const top = `M ${ix} ${iy} C ${cx - hx} ${topY} ${cx + hx} ${topY} ${ox} ${oy}`;
  const opening = `${top} C ${cx + hx} ${botY} ${cx - hx} ${botY} ${ix} ${iy} Z`;
  const lash = `${top} C ${cx + hx} ${topY + h * 0.3} ${cx - hx} ${topY + h * 0.3} ${ix} ${iy} Z`;
  const irisX = cx + gaze * w * 0.3, irisY = cy + f.gazeY * h * 0.2 + h * 0.06;
  const irisR = { x: w * 0.62, y: h * 0.86 };
  const lowY = (iy + oy) / 8 + 0.75 * botY;
  return (
    <g>
      <clipPath id={`${id}c`}><path d={opening} /></clipPath>
      <path d={opening} fill="#FFFDFB" />
      <g clipPath={`url(#${id}c)`}>
        <ellipse cx={irisX} cy={irisY} rx={irisR.x} ry={irisR.y} fill={`url(#${gradient})`} />
        <ellipse cx={irisX} cy={irisY - h * 0.02} rx={irisR.x * 0.48} ry={irisR.y * 0.54} fill="#140B09" />
        {/* the shadow the lid casts on the eye */}
        <path d={top} fill="none" stroke="#2A1D2A" strokeOpacity={0.2} strokeWidth={h * 0.42} />
        <circle cx={irisX - w * 0.2} cy={irisY - h * 0.36} r={w * 0.2} fill="#fff" />
        <circle cx={irisX + w * 0.24} cy={irisY + h * 0.36} r={w * 0.09} fill="#fff" opacity={0.9} />
      </g>
      <path d={lash} fill={ink} stroke={ink} strokeWidth={sw * 0.5} strokeLinejoin="round" />
      {lashes ? <path d={`M ${ox - side * w * 0.04} ${oy - h * 0.04} q ${side * w * 0.2} ${-h * 0.02} ${side * w * 0.26} ${-h * 0.3}`} stroke={ink} strokeWidth={sw * 0.55} strokeLinecap="round" fill="none" /> : null}
      <path d={`M ${cx - w * 0.36} ${lowY - h * 0.02} Q ${cx} ${lowY + h * 0.05} ${cx + w * 0.36} ${lowY - h * 0.02}`} stroke={ink} strokeOpacity={0.55} strokeWidth={sw * 0.4} fill="none" strokeLinecap="round" />
    </g>
  );
};

export const Puppet: React.FC<{
  parts: PuppetParts; face?: string; faceFrom?: string; faceK?: number; talk?: number; blink?: number; look?: number;
  x: number; y: number; scale: number; flip?: boolean; shadow?: boolean; t?: number; seed?: number;
  /** another body drawing, poses/<name>.png, for a raised arm and the like: the head and face stay the same */
  pose?: string;
  /** the head's angle and nod, from headAt: moves tied to the words. Without it the head follows a plain rhythm. */
  motion?: { turn: number; nod: number };
  /** standing life, 0..1: breathing and a slow shift of weight from foot to foot. 0 keeps the body still. */
  idle?: number;
  /** how far the tips of hanging hair swing in the wind, in drawing px (needs parts.hair). 0 keeps it still. */
  wind?: number;
}> = ({ parts, pose, motion, face = 'neutral', faceFrom, faceK = 1, talk = 0, blink, look = 0, x, y, scale, flip = false, shadow = true, t = 0, seed = 1, idle = 0, wind = 0 }) => {
  const f = faceFrom ? mix(FACES[faceFrom] ?? FACES.neutral, FACES[face] ?? FACES.neutral, faceK) : FACES[face] ?? FACES.neutral;
  const [W, H] = parts.size;
  const ink = parts.ink ?? '#1B1214', browInk = parts.browInk ?? '#2C1E1C', iris = parts.iris ?? '#6B4130';
  const open = f.open * (1 - (blink ?? autoBlink(t, seed)));
  const gaze = look + saccade(t, seed) * 0.32;
  // Only the head moves, as in this genre: the body holds still. At rest a slow drift; while talking it nods and turns with the voice.
  const headTurn = wobble(t, seed + 3, 0.9) * 0.5 + (motion ? motion.turn : talk * 1.8 * Math.sin(t * 0.42 + seed));
  const headNod = motion ? motion.nod : talk * 2.5 * Math.abs(Math.sin(t * 0.55 + seed));
  // the open mouth while talking keeps the mood: only happy faces talk with a smile
  const want = talk > 0.55 ? TALK_OPEN[f.mouth] ?? 'open' : talk > 0.2 ? 'small_o' : f.mouth;
  const mouth = parts.mouths.includes(want) ? want : parts.mouths.includes('neutral') ? 'neutral' : undefined;
  const src = (n: string) => staticFile(`${parts.dir}/${n}`);
  const fill: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: W, height: H };
  const [nX, nY] = parts.neck;
  if (parts.flat) {
    // a view from another side: one picture breathing, the hair swinging, the mouth swapping while it talks
    const sway = wind * (Math.sin(t / 34 + seed) * 0.8 + Math.sin(t / 13 + seed * 2) * 0.3);
    const want = talk > 0.55 ? TALK_OPEN[f.mouth] ?? 'open' : talk > 0.2 ? 'small_o' : f.mouth;
    const m = parts.mouths.includes(want) ? want : parts.mouths.includes('open') && talk > 0.2 ? 'open' : parts.mouths.includes('neutral') ? 'neutral' : undefined;
    const swingFlat = !!parts.hair && wind > 0;
    return (
      <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scale(${scale * (flip ? -1 : 1)}, ${scale}) translate(${-parts.foot[0]}px, ${-parts.foot[1]}px)` }}>
        {shadow ? <div style={{ position: 'absolute', left: parts.foot[0] - W * 0.22, top: parts.foot[1] - 14, width: W * 0.44, height: 28, borderRadius: '50%', background: 'rgba(40,35,50,0.3)' }} /> : null}
        <div style={{ ...fill, transformOrigin: `${parts.foot[0]}px ${parts.foot[1]}px`, transform: idle ? `rotate(${idle * (0.45 * Math.sin(t / 58 + seed) + 0.15 * Math.sin(t / 23 + seed * 3))}deg) scale(${1 - idle * 0.004 * Math.sin(t / 26 + seed)}, ${1 + idle * 0.007 * Math.sin(t / 26 + seed)})` : undefined }}>
          {swingFlat ? <Img src={src('hair_under.png')} style={fill} /> : null}
          <Img src={src(swingFlat ? 'body_core.png' : 'body.png')} style={fill} />
          {swingFlat ? <HairBands parts={parts} src={src('hair.png')} sway={sway} /> : null}
          {m ? <Img src={src(`mouths/${m}.png`)} style={fill} /> : null}
        </div>
      </div>
    );
  }
  const avgRy = parts.eyes.reduce((s, e) => s + e.ry, 0) / parts.eyes.length;
  const id = `p${parts.dir.replace(/[^a-zA-Z0-9]/g, '')}${seed}`;
  const hs = parts.headScale ?? 1;
  const [ew, eh] = parts.eyeSize ?? [0.72, 0.56];
  // the eyes sit on the face's own axis: a tilted head has tilted eyes
  const [e0, e1] = parts.eyes;
  // hair swings only on the drawing it was split from: a pose is another drawing, with its own hair
  const swing = !!parts.hair && wind > 0 && !pose;
  // gusts: a slow sway with a quicker flutter, a little more while the head moves
  const sway = wind * (Math.sin(t / 34 + seed) * 0.8 + Math.sin(t / 13 + seed * 2) * 0.3) + headTurn * wind * 0.12;
  const tilt = (Math.atan2(e1.cy - e0.cy, e1.cx - e0.cx) * 180) / Math.PI;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) scale(${scale * (flip ? -1 : 1)}, ${scale}) translate(${-parts.foot[0]}px, ${-parts.foot[1]}px)` }}>
      {shadow ? <div style={{ position: 'absolute', left: parts.foot[0] - W * 0.22, top: parts.foot[1] - 14, width: W * 0.44, height: 28, borderRadius: '50%', background: 'rgba(40,35,50,0.3)' }} /> : null}
      {/* standing life: the chest rises and falls, the weight drifts from foot to foot (the feet stay planted) */}
      <div style={{ ...fill, transformOrigin: `${parts.foot[0]}px ${parts.foot[1]}px`, transform: idle ? `rotate(${idle * (0.45 * Math.sin(t / 58 + seed) + 0.15 * Math.sin(t / 23 + seed * 3))}deg) scale(${1 - idle * 0.004 * Math.sin(t / 26 + seed)}, ${1 + idle * 0.007 * Math.sin(t / 26 + seed)})` : undefined }}>
      {/* the still body, neck and collar included: cut along the jaw by scripts/head_cut.py, and carried on behind it */}
      <Img src={src(pose ? `poses/${pose}.png` : swing ? 'body_core.png' : 'body.png')} style={fill} />
      {/* the head, from the jaw up: the only part that moves while talking */}
      <div style={{ ...fill, transformOrigin: `${nX}px ${nY}px`, transform: `translateY(${headNod}px) rotate(${headTurn}deg) scale(${hs})` }}>
        {swing ? <Img src={src('hair_under.png')} style={fill} /> : null}
        <Img src={src(swing ? 'head_core.png' : 'head.png')} style={fill} />
        {swing ? (
          <HairBands parts={parts} src={src('hair.png')} sway={sway} />
        ) : null}
        <Img src={src('eyes_blank.png')} style={fill} />
        {mouth ? <Img src={src(`mouths/${mouth}.png`)} style={fill} /> : null}
        {/* the brows pass under the fringe: the hair covers them fully */}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={fill}>
          {parts.eyes.map((e, i) => {
            const side = i === 0 ? -1 : 1, L = e.rx * 0.54, T = Math.max(4, e.rx * 0.15), arc = e.ry * 0.12;
            return (
              <g key={i} transform={`rotate(${tilt} ${e.cx} ${e.cy}) translate(${e.cx} ${e.cy - e.ry * (0.84 + f.browH * 0.7)}) rotate(${-side * f.brow})`}>
                <path d={`M ${-side * L} ${-T / 2} Q 0 ${-arc - T * 0.7} ${side * L} ${T * 0.1} Q 0 ${-arc + T * 0.3} ${-side * L} ${T / 2} Z`} fill={browInk} stroke={browInk} strokeWidth={1} strokeLinejoin="round" />
              </g>
            );
          })}
        </svg>
        <Img src={src('fringe.png')} style={fill} />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={fill}>
          <defs>
            <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E110E" />
              <stop offset="55%" stopColor={iris} />
              <stop offset="100%" stopColor="#D79A68" />
            </linearGradient>
          </defs>
          {parts.nose ? <path transform={`rotate(${tilt} ${parts.nose[0]} ${parts.nose[1]})`} d={`M ${parts.nose[0] - avgRy * 0.03} ${parts.nose[1] - avgRy * 0.1} q ${avgRy * 0.1} ${avgRy * 0.12} ${-avgRy * 0.03} ${avgRy * 0.17}`} fill="none" stroke="#A9786A" strokeWidth={Math.max(2, avgRy * 0.05)} strokeLinecap="round" /> : null}
          {parts.eyes.map((e, i) => {
            const side = i === 0 ? -1 : 1;
            return (
              <g key={i} transform={`rotate(${tilt} ${e.cx} ${e.cy})`}>
                <Eye e={{ ...e, rx: e.rx * ew, ry: e.ry * eh }} f={f} open={open} side={side} gaze={gaze} ink={ink} lashes={parts.lashes ?? true} id={`${id}${i}`} gradient={`${id}g`} />
                {f.blush > 0.01 ? <ellipse cx={e.cx + side * e.rx * 0.02} cy={e.cy + e.ry * 0.86} rx={e.rx * 0.42} ry={e.ry * 0.17} fill="#F27E78" opacity={0.5 * f.blush} /> : null}
                {f.tears > 0.01 ? <path opacity={f.tears} d={`M ${e.cx + side * e.rx * 0.1} ${e.cy + e.ry * 0.5} q ${-e.rx * 0.24} ${e.ry * 0.55} 0 ${e.ry * 0.75} q ${e.rx * 0.24} ${-e.ry * 0.2} 0 ${-e.ry * 0.75} Z`} fill="#9AD8F5" stroke="#4FA6D3" strokeWidth={2} /> : null}
              </g>
            );
          })}
          {f.lines > 0.01 ? (
            <g opacity={f.lines} stroke="#7F6FB8" strokeWidth={Math.max(3, avgRy * 0.09)} strokeLinecap="round">
              {[-1.5, -0.5, 0.5, 1.5].map((k) => {
                const mx = (parts.eyes[0].cx + parts.eyes[1].cx) / 2 + k * avgRy * 0.62, top = Math.min(parts.eyes[0].cy, parts.eyes[1].cy) - avgRy * 2.9;
                return <line key={k} x1={mx} y1={top} x2={mx} y2={top + avgRy * (k === -0.5 || k === 0.5 ? 1.5 : 1.1)} />;
              })}
            </g>
          ) : null}
          {f.sweat > 0.01 ? <path opacity={f.sweat} d={`M ${parts.eyes[1].cx + parts.eyes[1].rx * 1.2} ${parts.eyes[1].cy - avgRy * 1.1} q ${-avgRy * 0.24} ${avgRy * 0.5} 0 ${avgRy * 0.68} q ${avgRy * 0.24} ${-avgRy * 0.18} 0 ${-avgRy * 0.68} Z`} fill="#9AD8F5" stroke="#4FA6D3" strokeWidth={2} /> : null}
        </svg>
      </div>
      </div>
    </div>
  );
};
