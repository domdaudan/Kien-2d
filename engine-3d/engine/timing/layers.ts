export type ShotSpan = { id: number; a: number; b: number };
export type Layer = { id: number; alpha: number };

/** Layers to draw at frame f: the base shot, plus the next shot fading in during a crossfade centred on its cut. */
export const layersAt = (shots: ShotSpan[], xfade: Record<number, number>, f: number): Layer[] => {
  for (let i = 1; i < shots.length; i++) {
    const s = shots[i], x = xfade[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: shots[i - 1].id, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  const cur = shots.find((s) => f >= s.a && f < s.b) ?? shots[shots.length - 1];
  return [{ id: cur.id, alpha: 1 }];
};
