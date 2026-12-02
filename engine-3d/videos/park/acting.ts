// Diễn xuất của hai người: mỗi câu một nét mặt và một tư thế tay cho mỗi người, đổi giữa câu bằng "beats" neo vào chữ
// (nên giữ tối đa hai lần một câu). Không nhún nhảy, không bước. Tay chuyển mượt trong 0,3 giây, miệng theo từng từ, mắt chớp
// tự nhiên. Dữ liệu ở "acting" trong episode.json: xem docs/dang-chibi-3d.md.
import type { ArmPose } from "../../../studio/src/engine/chibi";
import type { EpisodeData, Side, SideAct } from "./data";

export const FPS = 30;

/** tư thế tay đặt sẵn (a: góc tay trên so với thẳng đứng, b: gập khuỷu) */
export const ARMS: Record<string, ArmPose> = {
  rest: { a: 8, b: -6 },
  point: { a: 84, b: -4 },   // chỉ thẳng vào người kia
  open: { a: 38, b: -22 },   // xoè tay trình bày
  fist: { a: 52, b: -118 },  // nắm tay giơ ngang vai
  hip: { a: 40, b: -100 },   // chống nạnh
  chest: { a: 12, b: -138 }, // tay đặt lên ngực
  shrug: { a: 42, b: 78 },   // nhún vai, ngửa tay
  count: { a: 28, b: -142 }, // giơ ngón tay đếm
};
const REST = ARMS.rest;
const arm = (id: string, name?: string): ArmPose | undefined => {
  if (name === undefined) return undefined;
  if (!ARMS[name]) throw new Error(`${id}: tư thế tay "${name}" không có (chọn: ${Object.keys(ARMS).join(", ")})`);
  return ARMS[name];
};

type State = { face: string; R: ArmPose; L: ArmPose; look?: number };
type Key = { t: number; st: State };

const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "");
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const mixArm = (a: ArmPose, b: ArmPose, k: number, da = 0, db = 0): ArmPose => ({ a: Math.round(a.a + (b.a - a.a) * k + da), b: Math.round(a.b + (b.b - a.b) * k + db) });
/** gió nhẹ: hai nhịp sóng chồng nhau, thỉnh thoảng có cơn mạnh hơn (độ) */
const breeze = (t: number, ph: number) => Math.sin(t * 1.6 + ph) * 0.65 + Math.sin(t * 3.7 + ph * 2) * 0.25 + Math.max(0, Math.sin(t * 0.37 + ph)) ** 6 * 0.9;
const autoBlink = (t: number, seed: number) => {
  const period = 75 + ((seed * 37) % 60), ph = (((t + seed * 13) % period) + period) % period;
  return ph < 4;
};

export type Acting = ReturnType<typeof makeActing>;

export const makeActing = (d: EpisodeData) => {
  const { words: WORDS, lines: LINES } = d;
  const LW = LINES.map((l) => WORDS.filter((w) => w.spk === l.spk && w.s >= l.s - 0.08 && w.s <= l.e + 0.05));
  const wordTime = (li: number, phrase: string) => {
    const t = phrase.split(" ").map(norm), ws = LW[li] ?? [];
    for (let i = 0; i < ws.length; i++) if (t.every((x, j) => ws[i + j] && norm(ws[i + j].w) === x)) return ws[i].s;
    console.warn(`${d.id}: beat "${phrase}" không có trong câu ${li}`);
    return LINES[li].s;
  };
  const side = (s?: SideAct): Partial<State> => {
    if (!s) return {};
    const o: Partial<State> = {};
    if (s.face) o.face = s.face;
    if (s.R) o.R = arm(d.id, s.R);
    if (s.L) o.L = arm(d.id, s.L);
    if (s.look !== undefined) o.look = s.look;
    return o;
  };
  const build = (who: Side) => {
    const keys: Key[] = [];
    let cur: State = { face: "neutral", R: REST, L: REST };
    LINES.forEach((line, i) => {
      const a = d.acting[i] ?? {};
      cur = { face: "neutral", R: REST, L: REST, ...side(a[who]) };
      keys.push({ t: line.s - 0.15, st: cur });
      (a.beats ?? []).map((b) => ({ t: wordTime(i, b.at) - 0.05, s: b[who] })).filter((b) => b.s).sort((x, y) => x.t - y.t).forEach((b) => {
        cur = { ...cur, ...side(b.s) };
        keys.push({ t: b.t, st: cur });
      });
    });
    if (!keys.length) keys.push({ t: 0, st: cur });
    return keys;
  };
  const KEYS: Record<Side, Key[]> = { left: build("left"), right: build("right") };

  const talkAt = (f: number, spk: string) => {
    const time = f / FPS;
    let v = 0;
    for (const wd of WORDS) {
      if (wd.spk !== spk) continue;
      if (time < wd.s - 0.05 || time > wd.e + 0.08) continue;
      const dur = Math.max(0.06, wd.e - wd.s), x = (time - wd.s) / dur;
      const bump = x < 0 ? 0 : x > 1 ? Math.max(0, 1 - (time - wd.e) / 0.08) * 0.2 : Math.sin(Math.min(1, x * 1.15) * Math.PI);
      const vowelOpen = /[aáàảãạăắằẳẵặâấầẩẫậoóòỏõọôốồổỗộơớờởỡợ]/i.test(wd.w) ? 1 : 0.7;
      v = Math.max(v, (0.35 + 0.65 * bump) * vowelOpen);
    }
    return Math.min(1, v);
  };

  /** nét mặt, tay, miệng, chớp mắt của một người ở khung f */
  const actAt = (who: Side, f: number) => {
    const sec = f / FPS, ks = KEYS[who];
    let i = 0;
    while (i + 1 < ks.length && ks[i + 1].t <= sec) i++;
    const cur = ks[i].st, prev = (ks[i - 1] ?? ks[i]).st, since = sec - ks[i].t, k = ease(since / 0.3);
    // tay nhích nhẹ khi đứng (vài độ ở vai và khuỷu), mỗi người một nhịp riêng
    const ph = who === "left" ? 0 : 2.1, wa = Math.sin(sec * 1.25 + ph) * 2.5, wb = Math.sin(sec * 0.9 + ph * 1.7) * 3.5;
    return {
      face: cur.face,
      talk: talkAt(f, d.sides[who]),
      blink: autoBlink(f, who === "left" ? 3 : 8) || (since < 0.1 && prev.face !== cur.face),
      look: cur.look ?? (who === "left" ? 0.55 : -0.55),
      armR: mixArm(prev.R, cur.R, k, wa, wb), armL: mixArm(prev.L, cur.L, k, -wa * 0.8, wb * 0.9),
      // gió: chỉ vài sợi tóc mảnh ở mép lay nhẹ, khối tóc đứng yên
      wind: Math.round(breeze(sec, ph) * 1.6 * 4) / 4,
    };
  };
  return { actAt, LINES, WORDS, LAST_WORD_END: WORDS[WORDS.length - 1].e };
};
