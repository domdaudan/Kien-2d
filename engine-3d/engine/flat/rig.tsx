// Style 6 figure rig: outlined head, outline-free flat torso, single-line limbs. Geometry follows stickman-trial/big-head-flat.
import React from "react";

export const INK = "#15120f";
const R = 60, HEAD_Y = -300, LIMB = 9, OUTLINE = 6.5, SHOULDER_Y = -222, HIP_Y = -128;
export const clamp = (t: number) => Math.max(0, Math.min(1, t));

export const Ln = ({ a, b, c, d, w = LIMB, s = INK }: { a: number; b: number; c: number; d: number; w?: number; s?: string }) =>
  <line x1={a} y1={b} x2={c} y2={d} stroke={s} strokeWidth={w} strokeLinecap="round" />;

export type HandKind = "open" | "grip" | "point" | "fist";
const FINGERS: Record<HandKind, [number, number][]> = {
  open: [[-30, 20], [0, 22], [30, 20], [-78, 14]],
  grip: [[-55, 15], [-20, 16], [20, 16], [55, 15]],
  point: [[0, 30], [-68, 11], [68, 10]],
  fist: [],
};
const Hand = ({ x, y, angle, kind }: { x: number; y: number; angle: number; kind: HandKind }) => (
  <g>
    <circle cx={x} cy={y} r={kind === "fist" ? 9 : 7} fill={INK} />
    {FINGERS[kind].map(([da, l], i) => {
      const r = ((angle + da) * Math.PI) / 180;
      return <Ln key={i} a={x} b={y} c={x + l * Math.cos(r)} d={y + l * Math.sin(r)} w={7} />;
    })}
  </g>
);

const limb = (p0: number[], p2: number[], bend: number) => {
  const mx = (p0[0] + p2[0]) / 2, my = (p0[1] + p2[1]) / 2, dx = p2[0] - p0[0], dy = p2[1] - p0[1], len = Math.hypot(dx, dy) || 1;
  const cx = mx - (dy / len) * bend, cy = my + (dx / len) * bend;
  return { d: `M${p0[0]} ${p0[1]}Q${cx} ${cy} ${p2[0]} ${p2[1]}`, angle: (Math.atan2(p2[1] - cy, p2[0] - cx) * 180) / Math.PI };
};
const Path = ({ d, w = LIMB }: { d: string; w?: number }) => <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" />;

const Arm = ({ side, end, kind }: { side: number; end: number[]; kind: HandKind }) => {
  const { d, angle } = limb([side * 35, SHOULDER_Y], end, end[2]);
  return <g><Path d={d} /><Hand x={end[0]} y={end[1]} angle={angle} kind={kind} /></g>;
};
const Leg = ({ side, end }: { side: number; end: number[] }) => {
  const { d } = limb([side * 18, HIP_Y], end, end[2]);
  return <g><Path d={d} /><Ln a={end[0]} b={end[1]} c={end[0] + end[3] * 24} d={end[1]} w={11} /></g>;
};

export type Pose = { l: number[]; r: number[]; ll: number[]; lr: number[]; lean?: number; lh?: HandKind; rh?: HandKind; front?: boolean };
const LEGS = { ll: [-24, 0, 0, -1], lr: [24, 0, 0, 1] };
export const POSES: Record<string, Pose> = {
  stand: { l: [-60, -122, 10], r: [60, -122, -10], ...LEGS },
  wave: { l: [-60, -122, 10], r: [100, -318, 24], ...LEGS },
  point: { l: [-41, -150, 42], r: [118, -238, 4], ...LEGS, lh: "fist", rh: "point" },
  shrug: { l: [-92, -252, -34], r: [92, -252, 34], ...LEGS },
  talk: { l: [-84, -210, 30], r: [60, -122, -10], ...LEGS },
  walk1: { l: [-58, -140, 14], r: [62, -132, -14], ll: [-42, -2, 10, 1], lr: [46, 0, -10, 1] },
  walk2: { l: [62, -132, -14], r: [-58, -140, 14], ll: [46, 0, -10, 1], lr: [-42, -2, 10, 1] },
  run1: { l: [-68, -196, 42], r: [78, -214, -40], ll: [-84, -44, 26, 1], lr: [62, -22, -44, 1], lean: 9, lh: "fist", rh: "fist" },
  run2: { l: [78, -214, -40], r: [-68, -196, 42], ll: [62, -22, -44, 1], lr: [-84, -44, 26, 1], lean: 9, lh: "fist", rh: "fist" },
  crossed: { l: [24, -192, 34], r: [-24, -200, -34], ...LEGS, lh: "fist", rh: "fist", front: true },
  aim: { l: [92, -226, 6], r: [146, -240, 6], ...LEGS, lh: "grip", rh: "grip", lean: 3 },
  shoulder: { l: [-60, -122, 10], r: [56, -252, -28], ...LEGS, rh: "grip" },
  facepalm: { l: [-60, -122, 10], r: [22, -306, -30], ...LEGS, front: true },
  pray: { l: [-4, -196, -30], r: [4, -196, 30], ...LEGS, front: true },
  toast: { l: [-60, -122, 10], r: [86, -280, 30], ...LEGS, rh: "grip" },
  smoke: { l: [24, -262, -44], r: [60, -122, -10], ...LEGS, lh: "grip", front: true },
};
export const blend = (p: Pose, q: Pose, t: number): Pose => {
  const m = (a: number[], b: number[]) => a.map((v, i) => v + (b[i] - v) * t);
  return { l: m(p.l, q.l), r: m(p.r, q.r), ll: m(p.ll, q.ll), lr: m(p.lr, q.lr), lean: (p.lean ?? 0) + ((q.lean ?? 0) - (p.lean ?? 0)) * t, lh: t < 0.5 ? p.lh : q.lh, rh: t < 0.5 ? p.rh : q.rh, front: t < 0.5 ? p.front : q.front };
};

export type Expr = "neutral" | "smile" | "laugh" | "grin" | "sad" | "angry" | "scared" | "doubt" | "shock" | "talk" | "blink";
const Eye = ({ x, y, rx = 6.5, ry = 9.5 }: any) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={INK} />;
const Wide = ({ x, y }: any) => <g><circle cx={x} cy={y} r={15} fill="#fff" stroke={INK} strokeWidth={4.5} /><circle cx={x} cy={y} r={3.8} fill={INK} /></g>;
const Brow = ({ a, b, c, d }: any) => <Ln a={a} b={b} c={c} d={d} w={6.5} />;
const Stroke = ({ d }: { d: string }) => <path d={d} fill="none" stroke={INK} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />;
const Fill = ({ d, f }: { d: string; f: string }) => <path d={d} fill={f} />;
const RED = "#8e2a2a";
export const Face = ({ e, dx = 0 }: { e: Expr; dx?: number }) => {
  const eyes = <><Eye x={-22} y={-8} /><Eye x={22} y={-8} /></>;
  const parts: Record<Expr, React.ReactNode> = {
    neutral: <>{eyes}<Brow a={-33} b={-28} c={-13} d={-29} /><Brow a={13} b={-29} c={33} d={-28} /><Stroke d="M-14 24Q0 26 14 24" /></>,
    smile: <>{eyes}<Brow a={-33} b={-29} c={-13} d={-32} /><Brow a={13} b={-32} c={33} d={-29} /><Stroke d="M-23 17Q0 40 23 17" /></>,
    laugh: <><Brow a={-34} b={-24} c={-12} d={-30} /><Brow a={12} b={-30} c={34} d={-24} /><Stroke d="M-33 -6Q-22 -18 -11 -6" /><Stroke d="M11 -6Q22 -18 33 -6" /><Fill d="M-30 10Q0 18 30 10Q24 50 0 50Q-24 50 -30 10Z" f={RED} /><Fill d="M-14 42Q0 30 14 42Q0 53 -14 42Z" f="#e56a62" /></>,
    grin: <><Eye x={-22} y={-10} /><Eye x={22} y={-10} /><Brow a={-34} b={-33} c={-12} d={-27} /><Brow a={12} b={-27} c={34} d={-33} /><Fill d="M-32 12Q0 20 32 12Q26 40 0 40Q-26 40 -32 12Z" f="#fff" />{[-16, 0, 16].map((x) => <Ln key={x} a={x} b={15} c={x} d={38} w={3} s="#c4bbae" />)}</>,
    sad: <><Eye x={-22} y={-6} /><Eye x={22} y={-6} /><Brow a={-34} b={-21} c={-13} d={-31} /><Brow a={13} b={-31} c={34} d={-21} /><Stroke d="M-18 34Q0 16 18 34" /></>,
    angry: <><Eye x={-21} y={-5} rx={6} ry={8} /><Eye x={21} y={-5} rx={6} ry={8} /><Brow a={-37} b={-29} c={-8} d={-14} /><Brow a={8} b={-14} c={37} d={-29} /><Fill d="M-28 20Q0 14 28 20L28 40Q0 46 -28 40Z" f={RED} /><Fill d="M-25 20L-13 33L0 18L13 33L25 20Q0 15 -25 20Z" f="#fff" /></>,
    scared: <><Wide x={-23} y={-7} /><Wide x={23} y={-7} /><Brow a={-35} b={-29} c={-14} d={-35} /><Brow a={14} b={-35} c={35} d={-29} /><Stroke d="M-27 30Q-18 18 -9 30T9 30T27 30" /></>,
    doubt: <><Eye x={-20} y={-7} /><Eye x={24} y={-7} /><Brow a={-33} b={-22} c={-11} d={-22} /><Brow a={13} b={-38} c={35} d={-32} /><Stroke d="M-13 26Q6 28 20 17" /></>,
    shock: <><Wide x={-23} y={-7} /><Wide x={23} y={-7} /><Brow a={-35} b={-32} c={-14} d={-38} /><Brow a={14} b={-38} c={35} d={-32} /><ellipse cx={0} cy={31} rx={16} ry={21} fill={RED} /></>,
    talk: <>{eyes}<Brow a={-33} b={-30} c={-13} d={-31} /><Brow a={13} b={-31} c={33} d={-30} /><Fill d="M-20 16Q0 20 20 16Q14 38 0 38Q-14 38 -20 16Z" f={RED} /></>,
    blink: <><Stroke d="M-30 -8H-14" /><Stroke d="M14 -8H30" /><Brow a={-33} b={-28} c={-13} d={-29} /><Brow a={13} b={-29} c={33} d={-28} /><Stroke d="M-14 24Q0 26 14 24" /></>,
  };
  return <g transform={`translate(${dx} 0)`}>{parts[e]}</g>;
};

const SHAPES: Record<string, string> = {
  round: "M-60 0A60 60 0 1 1 60 0A60 60 0 1 1 -60 0Z",
  square: "M-42 -60H42Q56 -60 56 -46V46Q56 60 42 60H-42Q-56 60 -56 46V-46Q-56 -60 -42 -60Z",
  tall: "M-48 0A48 68 0 1 1 48 0A48 68 0 1 1 -48 0Z",
  egg: "M0 -66C38 -66 58 -22 58 12C58 46 32 62 0 62C-32 62 -58 46 -58 12C-58 -22 -38 -66 0 -66Z",
  jaw: "M-40 -60L40 -60Q48 -60 50 -52L64 46Q66 60 52 60L-52 60Q-66 60 -64 46L-50 -52Q-48 -60 -40 -60Z",
};
const Outlined = ({ d, f }: { d: string; f: string }) => <path d={d} fill={f} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />;
const CAP = "M-60 -14Q-60 -68 0 -68Q60 -68 60 -14Q46 -46 0 -50Q-46 -46 -60 -14Z";

export type Card = { shape: keyof typeof SHAPES | string; skin: string; torso: string; hair?: string; hat?: string };
const MESSY = (() => {
  // Tufts follow the tall oval crown of the farmer's head and stop above the eyebrows.
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const deg = 212 + (116 * i) / 60, tuft = [[234, 22], [256, 15], [272, 27], [292, 16], [308, 23]].reduce((s, [a, h]) => s + h * Math.exp(-(((deg - a) / 7) ** 2)), 0);
    const r = (deg * Math.PI) / 180;
    pts.push(`${(51 + tuft) * Math.cos(r)} ${(71 + tuft) * Math.sin(r)}`);
  }
  const fringe = "34 -44 24 -52 13 -44 2 -54 -10 -45 -22 -53 -34 -44".split(" ").reduce<string[]>((o, v, i, a) => (i % 2 ? o : [...o, `${v} ${a[i + 1]}`]), []);
  return `M${[...pts, ...fringe].join("L")}Z`;
})();
const HAIR: Record<string, (front: boolean) => React.ReactNode> = {
  messy: (front) => (front ? <Outlined d={MESSY} f="#6a4a2c" /> : null),
  comb: (front) => {
    if (!front) return null;
    const side = "M-55 -2Q-68 -18 -57 -38Q-46 -47 -41 -37Q-51 -22 -50 -2Z";
    return <g><Outlined d={side} f="#8a8f98" /><g transform="scale(-1 1)"><Outlined d={side} f="#8a8f98" /></g>{[-46, -55].map((y) => <path key={y} d={`M-36 ${y}Q0 ${y - 16} 36 ${y}`} fill="none" stroke="#8a8f98" strokeWidth={4.5} strokeLinecap="round" />)}</g>;
  },
  ringlets: (front) => (front ? <path d={CAP} fill="#3b2a25" /> : <Outlined d="M-72 -20Q-80 -80 0 -80Q80 -80 72 -20Q90 0 76 24Q84 40 66 52L-66 52Q-84 40 -76 24Q-90 0 -72 -20Z" f="#3b2a25" />),
  whiteside: (front) => {
    if (!front) return null;
    const s = "M-49 -46Q-64 -44 -61 -14L-54 -8Q-54 -28 -46 -36Z";
    return <g><Outlined d={s} f="#e6e2d8" /><g transform="scale(-1 1)"><Outlined d={s} f="#e6e2d8" /></g></g>;
  },
  short: (front) => (front ? <Outlined d="M-48 -38A61 61 0 0 1 48 -38Q0 -50 -48 -38Z" f="#2a2320" /> : null),
};
const flat = (d: string, f: string, k?: string | number) => <path key={k} d={d} fill={f} />;
const HATS: Record<string, React.ReactNode> = {
  pith: <>{flat("M-58 -42Q-66 -102 0 -106Q66 -102 58 -42Z", "#f1ece1")}{flat("M8 -106Q66 -102 58 -42L8 -42Z", "#00000018")}{flat("M-82 -38Q0 -60 82 -38Q0 -28 -82 -38Z", "#dcd5c6")}{flat("M-57 -56Q0 -66 57 -56L58 -46Q0 -56 -58 -46Z", "#8a7f6c")}</>,
  turban: <>{flat("M-54 -40Q-66 -88 0 -90Q66 -88 54 -40Q0 -54 -54 -40Z", "#7a4a2c")}{flat("M-50 -64Q0 -42 56 -76L52 -58Q0 -28 -54 -48Z", "#5e3820")}{flat("M46 -72Q72 -92 76 -60Q62 -66 50 -56Z", "#7a4a2c")}</>,
  conical: <>{flat("M-106 -36Q-40 -66 0 -118Q40 -66 106 -36Q0 -54 -106 -36Z", "#e7cf94")}{flat("M0 -118Q40 -66 106 -36Q50 -46 0 -46Z", "#00000014")}</>,
  specs: <><circle cx={-22} cy={-8} r={18} fill="#ffffff44" stroke={INK} strokeWidth={4} /><circle cx={22} cy={-8} r={18} fill="#ffffff44" stroke={INK} strokeWidth={4} /><Ln a={-4} b={-9} c={4} d={-9} w={4} /></>,
  kepi: <>{flat("M-52 -44L-46 -90Q0 -102 46 -90L52 -44Q0 -56 -52 -44Z", "#2c3a63")}{flat("M8 -44L8 -96L46 -90L52 -44Q30 -50 8 -44Z", "#00000022")}{flat("M-46 -46Q0 -60 46 -46Q0 -36 -46 -46Z", "#17181f")}</>,
  shako: <>{flat("M-42 -44L-37 -100L37 -100L42 -44Q0 -56 -42 -44Z", "#20232c")}{flat("M8 -44L8 -100L37 -100L42 -44Q24 -50 8 -44Z", "#00000030")}{flat("M-40 -60Q0 -70 40 -60L41 -50Q0 -60 -41 -50Z", "#c8a13a")}{flat("M-46 -46Q0 -60 46 -46Q0 -36 -46 -46Z", "#111")}</>,
  bicorne: <>{flat("M-98 -50Q-50 -66 0 -104Q50 -66 98 -50Q40 -60 0 -56Q-40 -60 -98 -50Z", "#222a44")}{flat("M0 -104Q50 -66 98 -50Q40 -60 0 -56Z", "#00000030")}{flat("M-98 -50Q-40 -62 0 -58Q40 -62 98 -50Q40 -56 0 -52Q-40 -56 -98 -50Z", "#c8a13a")}</>,
};

const Head = ({ c, e, dx, tilt }: { c: Card; e: Expr; dx: number; tilt: number }) => {
  const hair = c.hair ? HAIR[c.hair] : null, d = SHAPES[c.shape];
  return (
    <g transform={`translate(0 ${HEAD_Y}) rotate(${tilt})`}>
      {hair?.(false)}
      <path d={d} fill={c.skin} stroke={INK} strokeWidth={OUTLINE} strokeLinejoin="round" />
      {hair?.(true)}
      <Face e={e} dx={dx} />
      {c.hat ? HATS[c.hat] : null}
    </g>
  );
};

const TORSO = "M-30 -250L30 -250Q36 -250 36 -243L39 -128Q39 -120 31 -120L-31 -120Q-39 -120 -39 -128L-36 -243Q-36 -250 -30 -250Z";
const SHADE = "M6 -250L36 -250L39 -128Q39 -120 31 -120L6 -120Z";
const DARK = "#00000059";
const Buttons = ({ f }: { f: string }) => <>{[-222, -198, -174, -150].map((y) => <circle key={y} cx={0} cy={y} r={3.6} fill={f} />)}</>;
const TORSOS: Record<string, { f: string; d: React.ReactNode }> = {
  colonial: { f: "#efe9db", d: <>{flat("M-14 -244L0 -214L14 -244Z", "#c9c1b0")}{flat("M-5 -224L5 -224L8 -176L0 -166L-8 -176Z", "#3a4a6b")}{[-196, -170, -146].map((y) => <circle key={y} cx={-14} cy={y} r={3.4} fill="#b9b09c" />)}</> },
  hunter: { f: "#8a5a36", d: <><path d="M-12 -242L0 -222L12 -242" fill="none" stroke={DARK} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />{flat("M-38.2 -146L38.2 -146L39 -128Q39 -120 31 -120L-31 -120Q-39 -120 -39 -128Z", "#3a3a3f")}</> },
  baba: { f: "#7c5a8c", d: <>{[-226, -200, -174, -150].map((y) => <circle key={y} cx={0} cy={y} r={3.2} fill="#00000040" />)}{flat("M-14 -244L0 -228L14 -244Z", "#00000030")}</> },
  inspector: { f: "#55606e", d: <>{flat("M-12 -244L0 -224L12 -244Z", "#f1ece1")}{flat("M-4 -226L4 -226L7 -182L0 -172L-7 -182Z", "#8a3a30")}</> },
  farmer: { f: "#a8703f", d: <>{flat("M-38.2 -146L38.2 -146L39 -128Q39 -120 31 -120L-31 -120Q-39 -120 -39 -128Z", "#4d5a6e")}<Ln a={-20} b={-250} c={-20} d={-146} w={6} s={DARK} /><Ln a={20} b={-250} c={20} d={-146} w={6} s={DARK} /></> },
  company: { f: "#5f7a52", d: <><path d="M-14 -240L0 -218L14 -240" fill="none" stroke={DARK} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" /><Ln a={-36} b={-146} c={36} d={-146} w={5} s={DARK} /></> },
  us: { f: "#2f4a86", d: <><Buttons f="#e0bc55" />{flat("M-38.5 -150L38.5 -150L38.7 -138L-38.7 -138Z", "#17181f")}</> },
  uk: { f: "#c23a30", d: <>{flat("M-36 -244L-24 -244L36 -158L36 -142Z", "#f1ece1")}{flat("M36 -244L24 -244L-36 -158L-36 -142Z", "#f1ece1")}{flat("M-38.5 -150L38.5 -150L38.7 -138L-38.7 -138Z", "#f1ece1")}</> },
  admiral: { f: "#222a44", d: <><Buttons f="#e0bc55" />{flat("M-36 -246L-14 -246L-14 -234L-37 -232Z", "#c8a13a")}{flat("M36 -246L14 -246L14 -234L37 -232Z", "#c8a13a")}</> },
};

export type FigureProps = { c: Card; pose: Pose | string; e?: Expr; x: number; y: number; s?: number; dx?: number; tilt?: number; flip?: boolean; shadow?: boolean; children?: React.ReactNode };
export const Figure = ({ c, pose, e = "neutral", x, y, s = 1, dx = 0, tilt = 0, flip = false, shadow = true, children }: FigureProps) => {
  const p = typeof pose === "string" ? POSES[pose] : pose, t = TORSOS[c.torso];
  const arms = <><Arm side={-1} end={p.l} kind={p.lh ?? "open"} /><Arm side={1} end={p.r} kind={p.rh ?? "open"} /></>;
  const head = <Head c={c} e={e} dx={dx} tilt={tilt} />;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      {shadow ? <ellipse cx={0} cy={4} rx={74} ry={9} fill="#00000026" /> : null}
      <Leg side={-1} end={p.ll} /><Leg side={1} end={p.lr} />
      <g transform={`rotate(${p.lean ?? 0} 0 -128)`}>
        <path d={TORSO} fill={t.f} /><path d={SHADE} fill="#00000018" />{t.d}
        {p.front ? <>{head}{arms}</> : <>{arms}{head}</>}
        {children}
      </g>
    </g>
  );
};

/** Side-on pig in the same grammar: outlined head, outline-free body, stick legs. Origin is the ground under its body. */
export const Pig = ({ x, y, s = 1, flip = false, chew = 0, step = 0, e = "happy", shadow = true }: { x: number; y: number; s?: number; flip?: boolean; chew?: number; step?: number; e?: "happy" | "doubt"; shadow?: boolean }) => {
  const sw = Math.sin(step) * 14, jaw = Math.abs(Math.sin(chew)) * 5;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      {shadow ? <ellipse cx={0} cy={4} rx={92} ry={10} fill="#00000026" /> : null}
      {[[-52, sw], [-22, -sw], [30, -sw], [58, sw]].map(([lx, d], i) => <Ln key={i} a={lx} b={-52} c={lx + d} d={0} w={8} />)}
      <path d="M-82 -92q-30 -12 -24 -30q10 -10 16 0q2 12 -14 8" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <ellipse cx={-6} cy={-92} rx={86} ry={52} fill="#efa2ae" />
      <path d="M0 -144A86 52 0 0 1 80 -92A86 52 0 0 1 0 -40Z" fill="#00000012" />
      <g transform="translate(74 -116)">
        <path d="M-34 -42L-52 -76L-12 -56Z" fill="#e58a98" stroke={INK} strokeWidth={5.5} strokeLinejoin="round" />
        <path d="M18 -50L44 -78L44 -36Z" fill="#e58a98" stroke={INK} strokeWidth={5.5} strokeLinejoin="round" />
        <circle r={54} fill="#f4b3bd" stroke={INK} strokeWidth={6} />
        <ellipse cx={26} cy={12} rx={25} ry={18} fill="#e58a98" stroke={INK} strokeWidth={5} />
        <circle cx={18} cy={11} r={4} fill={INK} /><circle cx={34} cy={11} r={4} fill={INK} />
        <ellipse cx={-6} cy={-18} rx={6} ry={8.5} fill={INK} /><ellipse cx={30} cy={-20} rx={6} ry={8.5} fill={INK} />
        {e === "doubt" ? <Ln a={-16} b={-38} c={2} d={-34} w={5.5} /> : null}
        <path d={`M-10 ${32 + jaw}Q10 ${44 + jaw} 32 ${34 + jaw}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      </g>
    </g>
  );
};

/** Side-on rat in the same grammar. tail=false shows the bandaged stump. Origin is the ground under its body. */
export const Rat = ({ x, y, s = 1, flip = false, tail = true, step = 0, shadow = true, e = "flat" }: { x: number; y: number; s?: number; flip?: boolean; tail?: boolean; step?: number; shadow?: boolean; e?: "flat" | "smug" | "look" }) => {
  const sw = Math.sin(step) * 12;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      {shadow ? <ellipse cx={0} cy={4} rx={80} ry={9} fill="#00000026" /> : null}
      {[[-42, sw], [-14, -sw], [26, -sw], [46, sw]].map(([lx, d], i) => <Ln key={i} a={lx} b={-36} c={lx + d} d={0} w={7} />)}
      {tail ? <path d="M-66 -62Q-120 -70 -128 -26Q-132 -6 -158 -14" fill="none" stroke="#c98a8e" strokeWidth={8} strokeLinecap="round" /> : <g><rect x={-84} y={-74} width={26} height={22} rx={7} fill="#f6efdf" /><Ln a={-79} b={-74} c={-79} d={-52} w={2.5} s="#c4bbae" /><Ln a={-69} b={-74} c={-69} d={-52} w={2.5} s="#c4bbae" /></g>}
      <ellipse cx={-6} cy={-70} rx={72} ry={40} fill="#8b8d96" />
      <path d="M0 -110A72 40 0 0 1 66 -70A72 40 0 0 1 0 -30Z" fill="#00000018" />
      <g transform="translate(62 -92)">
        <circle cx={-26} cy={-38} r={22} fill="#b9bbc4" stroke={INK} strokeWidth={5} /><circle cx={-26} cy={-38} r={10} fill="#d99aa2" />
        <path d="M-42 -8Q-40 -44 2 -44Q38 -40 64 -2Q40 26 2 30Q-40 28 -42 -8Z" fill="#9b9da6" stroke={INK} strokeWidth={5.5} strokeLinejoin="round" />
        <circle cx={64} cy={-2} r={8} fill="#d97a86" stroke={INK} strokeWidth={4} />
        {e === "look" ? <><circle cx={-2} cy={-12} r={12} fill="#fff" stroke={INK} strokeWidth={4} /><circle cx={2} cy={-11} r={4} fill={INK} /></> : <ellipse cx={4} cy={-12} rx={5.5} ry={8} fill={INK} />}
        {e === "smug" ? <path d="M18 18Q36 18 50 8" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" /> : <Ln a={18} b={16} c={40} d={13} w={4.5} />}
        <Ln a={46} b={4} c={84} d={-6} w={2.5} /><Ln a={46} b={8} c={86} d={10} w={2.5} />
      </g>
    </g>
  );
};

/** Every named part, so tests and new videos can list what the rig offers. */
export const PARTS = { shapes: Object.keys(SHAPES), hair: Object.keys(HAIR), hats: Object.keys(HATS), torsos: Object.keys(TORSOS) };
