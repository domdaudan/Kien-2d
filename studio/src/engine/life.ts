// The life layer: what keeps a held pose from looking frozen. Everything here is a pure function of the clock (and a
// seed per character), so shots can still be played backwards or held. Use it on every on-screen character:
//
//   const p = alive(poseAt(t, keys), t, SEED.lam);              breathing, weight shift, head and hand drift, blinks
//   const p2 = { ...p, talk: talkAt(WORDS, f, 'lam') };          the mouth follows the voice's words for that speaker
//   <g transform={camLive(t, cx, cy, zoom)}>                     a hand-held camera: a slow drift and a tiny wobble
//
// Amounts are small on purpose: the eye reads them as "alive", not as motion.
import { Pose } from './rig';
import { camT } from './anim';

/** Smooth noise in about -1..1: a sum of three sines with seeded frequencies and phases (no state, no randomness). */
export const wobble = (t: number, seed: number, speed = 1) => {
  const a = Math.sin(t * 0.043 * speed + seed * 1.7);
  const b = Math.sin(t * 0.071 * speed + seed * 3.1 + 1.3);
  const c = Math.sin(t * 0.017 * speed + seed * 5.3 + 2.1);
  return (a * 0.5 + b * 0.3 + c * 0.4) / 1.2;
};

/** A natural blink every 2.5 to 4.5 s (at 30 fps), lasting 5 frames; 0 open .. 1 shut. */
export const autoBlink = (t: number, seed: number) => {
  const period = 75 + ((seed * 37) % 60);
  const ph = (((t + seed * 13) % period) + period) % period;
  const shape = [0.5, 1, 1, 0.6, 0.2];
  return ph < shape.length ? shape[Math.floor(ph)] : 0;
};

/** Small saccades: the eyes hold a direction, then jump a little, every 1 to 2 s. */
export const saccade = (t: number, seed: number) => {
  const step = 34 + ((seed * 11) % 26);
  const k = Math.floor((t + seed * 7) / step);
  return (Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453) % 1;
};

/**
 * Bring a pose to life. `amt` scales everything (1 for someone standing or sitting, about 0.3 while walking or in a
 * big gesture). Keeps the pose's own expression and adds a blink only if the pose isn't already blinking.
 */
export const alive = (p: Pose, t: number, seed: number, amt = 1): Pose => {
  const s = p.scale;
  const breath = Math.sin((t / 88) * Math.PI * 2 + seed);
  const w = (k: number, sp = 1) => wobble(t, seed * 7 + k, sp);
  const arm = (l: Pose['armL'], k: number) => ({ a: l.a + w(k, 1.3) * 3.5 * amt + breath * 1.2 * amt, b: l.b + w(k + 1, 1.1) * 4 * amt });
  return {
    ...p,
    y: p.y - breath * 1.6 * s * amt,
    x: p.x + w(1, 0.6) * 2.2 * s * amt,
    tilt: p.tilt + w(2, 0.7) * 1.6 * amt,
    headTilt: p.headTilt + w(3, 0.9) * 3.2 * amt,
    look: p.look + saccade(t, seed) * 0.18 * amt,
    armL: arm(p.armL, 4),
    armR: arm(p.armR, 7),
    sway: p.sway + w(10, 1.6) * 7 * amt,
    blink: Math.max(p.blink, autoBlink(t, seed)),
  };
};

/** One word of the voice: text, start and end in seconds, and the speaker it belongs to. */
export type VoiceWord = { w: string; s: number; e: number; spk?: string };

/**
 * How open `spk`'s mouth is at global frame f: each word opens and closes per syllable (Vietnamese words are single
 * syllables, so one bump per word), with a fast attack and a short release so it reads as speech, not flapping.
 */
export const talkAt = (words: VoiceWord[], f: number, spk: string, fps = 30) => {
  const time = f / fps;
  let v = 0;
  for (const wd of words) {
    if (wd.spk !== spk) continue;
    if (time < wd.s - 0.05 || time > wd.e + 0.08) continue;
    const d = Math.max(0.06, wd.e - wd.s);
    const x = (time - wd.s) / d;
    const bump = x < 0 ? 0 : x > 1 ? Math.max(0, 1 - (time - wd.e) / 0.08) * 0.2 : Math.sin(Math.min(1, x * 1.15) * Math.PI);
    const vowelOpen = /[aáàảãạăắằẳẵặâấầẩẫậoóòỏõọôốồổỗộơớờởỡợ]/i.test(wd.w) ? 1 : 0.7;
    v = Math.max(v, (0.35 + 0.65 * bump) * vowelOpen);
  }
  return Math.min(1, v);
};

/** A hand-held camera: camT with a slow drift (a few px at the frame) and a slight breathing zoom. */
export const camLive = (t: number, cx: number, cy: number, z: number, amt = 1, seed = 3) => {
  const dx = (wobble(t, seed, 0.8) * 7 + wobble(t, seed + 9, 3.2) * 1.2) * amt;
  const dy = (wobble(t, seed + 4, 0.7) * 5 + wobble(t, seed + 13, 3.6) * 1.0) * amt;
  const dz = 1 + wobble(t, seed + 21, 0.5) * 0.006 * amt;
  return camT(cx + dx / z, cy + dy / z, z * dz);
};
