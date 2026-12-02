// Tìm mọi tập "render": "3d-cards" trong ../projects và gom dữ liệu của từng tập: kịch bản, diễn xuất, giọng, lịch cắt cảnh,
// tiếng đã trộn và hình nhân vật của dự án. Tập mới không cần đăng ký ở đâu: có episode.json, words.json, lines.json và
// timeline.json (do studio làm ra) là engine thấy.
import type { ChibiLook } from "../../../studio/src/engine/chibi";

type Ctx = { keys(): string[]; <T = unknown>(k: string): T };
declare const require: { context(dir: string, deep: boolean, re: RegExp): Ctx };

const FILES = require.context("../../../projects", true, /^\.\/[^/]+\/episodes\/[^/]+\/(episode|words|lines|timeline)\.json$/);
const MIXES = require.context("../../../projects", true, /^\.\/[^/]+\/episodes\/[^/]+\/audio\/mix\.wav$/);
const CASTS = require.context("../../../projects", true, /^\.\/[^/]+\/cast\.ts$/);

export type Side = "left" | "right";
export type Word = { w: string; s: number; e: number; p?: string; spk: string };
export type Line = { i: number; spk: string; s: number; e: number };
export type Light = "day" | "golden" | "dusk" | "night";
export type SideAct = { face?: string; R?: string; L?: string; look?: number };
export type Act = { left?: SideAct; right?: SideAct; beats?: ({ at: string } & Partial<Record<Side, SideAct>>)[] };
export type Segment = { shot: string; a: number; b: number };

export type EpisodeData = {
  id: string;                      // tên composition = slug của tập
  sides: Record<Side, string>;     // người nói đứng bên trái / phải (mã người nói trong "script")
  looks: Record<Side, ChibiLook>;  // hình của họ, lấy từ cast.ts của dự án
  acting: Act[];                   // một mục cho mỗi câu
  light: { line: number; light: Light }[];
  exit?: Side;                     // người bỏ đi sau câu cuối
  words: Word[];
  lines: Line[];
  segments: Segment[];
  total: number;
  mix: string | null;              // đường dẫn tiếng đã trộn (npm run cards ở studio)
};

const dirOf = (k: string) => k.slice(0, k.lastIndexOf("/"));
const get = <T>(dir: string, name: string): T | null => (FILES.keys().includes(`${dir}/${name}.json`) ? FILES<T>(`${dir}/${name}.json`) : null);

type EpisodeJson = {
  slug: string; render?: string; script: { speaker?: string }[];
  sides?: Record<Side, string>; acting?: Act[]; light?: { line: number; light: Light }[]; exit?: Side;
};

export const EPISODES: EpisodeData[] = FILES.keys()
  .filter((k) => k.endsWith("/episode.json"))
  .map((k) => ({ dir: dirOf(k), ep: FILES<EpisodeJson>(k) }))
  .filter(({ ep }) => ep.render === "3d-cards")
  .flatMap(({ dir, ep }) => {
    const words = get<Word[]>(dir, "words"), lines = get<Line[]>(dir, "lines"), tl = get<{ segments: Segment[]; total: number }>(dir, "timeline");
    if (!words?.length || !lines?.length || !tl?.segments?.length) return []; // chưa lồng tiếng, chưa plan, chưa chạy npm run cards
    const project = dir.split("/")[1];
    const castKey = `./${project}/cast.ts`;
    if (!CASTS.keys().includes(castKey)) throw new Error(`${ep.slug}: dự án ${project} chưa có cast.ts`);
    const cast = CASTS<{ CAST: Record<string, ChibiLook> }>(castKey).CAST;
    const speakers = [...new Set(ep.script.map((l) => l.speaker).filter(Boolean))] as string[];
    const sides = ep.sides ?? { left: speakers[0], right: speakers[1] };
    for (const s of ["left", "right"] as Side[]) if (!cast[sides[s]]) throw new Error(`${ep.slug}: cast.ts của ${project} không có "${sides[s]}"`);
    const mixKey = `${dir}/audio/mix.wav`;
    return [{
      id: ep.slug, sides, looks: { left: cast[sides.left], right: cast[sides.right] },
      acting: ep.acting ?? [], light: ep.light ?? [{ line: 0, light: "dusk" }], exit: ep.exit,
      words, lines, segments: tl.segments, total: tl.total,
      mix: MIXES.keys().includes(mixKey) ? MIXES<string>(mixKey) : null,
    }];
  });
