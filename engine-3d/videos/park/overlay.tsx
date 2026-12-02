// Lớp vẽ đè lên cảnh 3D: siêu cận mắt (vẽ thẳng rig chibi cho nét), phụ đề vàng viền đen theo cụm từ, và tiếng đã trộn.
import React, { useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, useCurrentFrame } from "remotion";
import { Chibi } from "../../../studio/src/engine/chibi";
import FONT_URL from "../../../library/fonts/BeVietnamPro-ExtraBold.ttf";
import { FPS, type Acting } from "./acting";
import type { EpisodeData, Side, Word } from "./data";
import type { Shot } from "./world";

const W = 1080, H = 1920;
const FONT = "Be Vietnam Pro";
let fontReady: Promise<void> | null = null;
const useFont = () => {
  const [h] = useState(() => delayRender("font"));
  if (!fontReady) fontReady = new FontFace(FONT, `url(${FONT_URL})`, { weight: "800" }).load().then((ff) => { document.fonts.add(ff); });
  fontReady.then(() => continueRender(h));
};

type Chunk = { s: number; e: number; text: string };
/** phụ đề: cụm từ ngắn (tối đa 6 từ hoặc 20 chữ), ngắt ở dấu câu và khi đổi người nói */
const chunksOf = (words: Word[]): Chunk[] => {
  const out: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) out.push({ s: cur[0].s, e: cur[cur.length - 1].e, text: cur.map((w) => w.w + (w.p ?? "")).join(" ") }); cur = []; };
  words.forEach((w, i) => {
    if (cur.length && cur[0].spk !== w.spk) flush();
    cur.push(w);
    const len = cur.map((x) => x.w).join(" ").length;
    if (/[.!?,…]/.test(w.p ?? "") || len >= 20 || cur.length >= 6 || i === words.length - 1) flush();
  });
  return out;
};

export const makeOverlay = (d: EpisodeData, act: Acting, shotAt: (f: number) => Shot): React.FC => {
  const CHUNKS = chunksOf(d.words);
  const Captions: React.FC<{ f: number }> = ({ f }) => {
    const sec = f / FPS, c = CHUNKS.find((k) => sec >= k.s - 0.05 && sec <= k.e + 0.25);
    if (!c) return null;
    const pop = Math.min(1, (sec - c.s + 0.05) / 0.08);
    return (
      <g transform={`translate(${W / 2} 1560) scale(${0.9 + 0.1 * pop})`}>
        <text textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={66} fill="#FFE14D" stroke="#141014" strokeWidth={12} strokeLinejoin="round" paintOrder="stroke">{c.text}</text>
      </g>
    );
  };
  /** siêu cận: mặt chiếm cả khung, đôi mắt ở khoảng 45% chiều cao; ám màu theo giờ */
  const Extreme: React.FC<{ f: number; who: Side; light: string; t: number }> = ({ f, who, light, t }) => {
    const a = act.actAt(who, f), s = 6.4 * (1 + 0.04 * t), eye = d.looks[who].male ? 330 : 302;
    return (
      <g filter={light === "day" ? undefined : `url(#${light})`}>
        <Chibi id={`x${who}`} look={d.looks[who]} pose={{ x: W / 2 + (who === "left" ? 30 : -30), y: 870 + eye * s, s, face: a.face, talk: a.talk, blink: a.blink ? 1 : 0, look: a.look, wind: a.wind }} />
      </g>
    );
  };
  return () => {
    const f = useCurrentFrame();
    useFont();
    const s = shotAt(f), t = (f - s.a) / Math.max(1, s.b - s.a);
    return (
      <AbsoluteFill>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <defs>
            <filter id="golden"><feColorMatrix type="matrix" values="1 0 0 0 0.02  0 0.9 0 0 0  0 0 0.78 0 0  0 0 0 1 0" /></filter>
            <filter id="dusk"><feColorMatrix type="matrix" values="0.86 0 0 0 0  0 0.88 0 0 0  0 0 1 0 0.01  0 0 0 1 0" /></filter>
            <filter id="night"><feColorMatrix type="matrix" values="0.8 0 0 0 0  0 0.83 0 0 0  0 0 0.98 0 0.01  0 0 0 1 0" /></filter>
          </defs>
          {s.type === "XK" ? <Extreme f={f} who="left" light={s.light} t={t} /> : null}
          {s.type === "XL" ? <Extreme f={f} who="right" light={s.light} t={t} /> : null}
          <Captions f={f} />
        </svg>
        {d.mix ? <Audio src={d.mix} /> : null}
      </AbsoluteFill>
    );
  };
};
