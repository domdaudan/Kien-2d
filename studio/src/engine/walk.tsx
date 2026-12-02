import React from 'react';
import { Img, staticFile } from 'remotion';

// Walking is drawn poses and a street in layers, never jointed limbs, which read as fake. It is only shown from the waist up: a shot that shows the feet holds the character still.
type Point = [number, number];

/** A walking step as an animator times it: held drawings with a quick change between them, not a steady swing. `step` is the frames of one step. */
export const stepCycle = (f: number, step = 14) => {
  const k = ((f % (step * 2)) + step * 2) % (step * 2);
  const inStep = k % step, leg = k < step ? 0 : 1;
  const pass = inStep >= step - 3; // the short passing drawing, when one leg goes past the other
  const landed = Math.min(1, inStep / 3);
  // down when the foot lands, up as the legs pass: the fall is quick and the rise slow, as weight is
  const bob = pass ? -1 : 1 - 2 * Math.pow(inStep / (step - 3), 1.4) * (landed > 0 ? 1 : 0);
  return { leg, pass, bob };
};

/** One place to walk past: its drawing, and what goes by at other speeds. Kept as data in scenes/<place>/walk.json. */
export type Passing = { src: string; every: number; offset?: number; speed: number; bottom: number; height: number; front?: boolean };
export type WalkSet = { street: string; width: number; speed: number; passing: Passing[]; along?: string };

const Repeat: React.FC<{ src: string; width: number; left: number }> = ({ src, width, left }) => {
  const span = width * 2, at = ((left % span) + span) % span - span;
  return <>{[0, 1, 2, 3].map((i) => <Img key={i} src={staticFile(src)} style={{ position: 'absolute', left: at + i * width, top: 0, width, height: 1080, transform: i % 2 ? 'scaleX(-1)' : undefined }} />)}</>;
};

const Passers: React.FC<{ set: WalkSet; f: number; dir: number; front: boolean }> = ({ set, f, dir, front }) => (
  <>
    {set.passing.filter((p) => !!p.front === front).flatMap((p) => {
      // each thing comes round again after `every` pixels; its layer sets how fast it goes
      const width = p.height; // room for the widest thing: nothing shows up or vanishes on screen
      const lead = (p.offset ?? 0) - f * p.speed * dir;
      const n = Math.ceil((1920 + width * 2) / p.every) + 1;
      return Array.from({ length: n }, (_, i) => {
        const x = ((lead + i * p.every) % (p.every * n) + p.every * n) % (p.every * n) - width;
        return <Img key={`${p.src}${i}`} src={staticFile(p.src)} style={{ position: 'absolute', left: x, bottom: p.bottom, height: p.height }} />;
      });
    })}
  </>
);

/** The street going by behind and in front of a walker: pass the walker as children, drawn between the layers. dir 1 walks to the right. */
export const WalkPast: React.FC<{ set: WalkSet; f: number; dir?: number; children: React.ReactNode }> = ({ set, f, dir = 1, children }) => (
  <>
    <Repeat src={set.street} width={set.width} left={-f * set.speed * dir} />
    <Passers set={set} f={f} dir={dir} front={false} />
    {children}
    <Passers set={set} f={f} dir={dir} front />
  </>
);

export type StepRig = { dir: string; size: [number, number]; hip: Point; lean?: number; poses: { forward: string; pass: string; back: string } };

/** A side-view figure from the waist up, in drawn poses: the bottom of the picture must cut above the hands. `x`, `y` place the hip. */
export const SteppingBust: React.FC<{ rig: StepRig; f: number; x: number; y: number; scale: number; flip?: boolean; step?: number }> = ({ rig, f, x, y, scale, flip = false, step = 14 }) => {
  const [W, H] = rig.size;
  const { leg, pass, bob } = stepCycle(f, step);
  const name = pass ? rig.poses.pass : leg ? rig.poses.back : rig.poses.forward;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', transform: `translate(${x}px, ${y + bob * 7}px) scale(${scale * (flip ? -1 : 1)}, ${scale}) rotate(${rig.lean ?? 0}deg) translate(${-rig.hip[0]}px, ${-rig.hip[1]}px)` }}>
      <Img src={staticFile(`${rig.dir}/${name}.png`)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} />
    </div>
  );
};

/** Coming toward the camera along the street, close enough that the frame hides the legs and hands: the shoulders rock with each step and the street falls away behind. */
export const WalkToward: React.FC<{ src: string; t: number; len: number; f: number; step?: number; children: React.ReactNode }> = ({ src, t, len, f, step = 14, children }) => {
  const { bob } = stepCycle(f, step);
  const away = 1.22 - 0.16 * (t / Math.max(1, len));
  // the shoulders lean to the side of the foot that lands, and swing over between steps
  const side = -Math.cos((Math.PI * f) / step);
  return (
    <>
      <Img src={staticFile(src)} style={{ position: 'absolute', left: 960 - 960 * away, top: 500 - 540 * away - bob * 3, width: 1920 * away, height: 1080 * away }} />
      <div style={{ position: 'absolute', inset: 0, transformOrigin: '960px 1500px', transform: `translateY(${bob * 6}px) rotate(${side * 0.55}deg)` }}>{children}</div>
    </>
  );
};
