import { clamp01 } from "../math.ts";

/** Reference camera ease: symmetric smootherstep (attack = release, ~10 f each on a 23 f move). */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };

/** Impact kicks: the offset flips sign every frame and decays to 0 in 7 f, starting on the first frame at/after the event. */
export const kickOffset = (kicks: [number, number][], t: number, fps = 30) => {
  let a = 0;
  for (const [t0, g] of kicks) {
    const n = Math.floor((t - t0) * fps + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
