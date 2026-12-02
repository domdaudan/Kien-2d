// Light presets per time of day. The sun is CAMERA-RELATIVE and frozen per shot (world.ts update()):
// az = degrees from the shot camera's forward axis (0 = sun straight ahead = backlight, +90 = screen right,
// 180 = behind camera), el = elevation. lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// Field names follow lighting.md 9.1 exactly (the CHAR and POST agents read them); values are tuned on renders.
type C3 = [number, number, number];
/** times of day: "dusk" (chập tối, blue hour: trời xanh thẫm, chân trời còn ráng hồng, đèn đường lên) and "night" (đêm muộn:
 *  trời xanh đen, ánh trăng lạnh, cảnh sống nhờ đèn) added 19/11/2026 */
export type Light = "day" | "golden" | "dusk" | "night";
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;      // world two-tone (shade.ts)
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3; // character cards (cast.ts)
  blob: C3; actorShadow: boolean;                                                    // contact blobs / card shadows
  top: string; hor: string; skyCurve: C3; fog: string; fogNear: number; fogFar: number; sunDisc: string; // depth.md 6.5
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;         // three lights (unpatched mats only)
  bias: number; normalBias: number;
};
export const LIGHTS: Record<Light, LightPreset> = {
  day: {
    az: 75, el: 48,
    lit: [1.58, 1.5, 1.33], shade: [0.3, 0.29, 0.36], lift: [0.05, 0.06, 0.11], lambert: 0.35, sideK: 0.84, term: 0.2,
    charTint: [1.0, 0.94, 0.92], charShade: 0.86, charGrad: 0.07, bodyGrad: 0.2, sideTint: [0.92, 0.90, 0.96],
    blob: [0.62, 0.58, 0.58], actorShadow: false,
    top: "#3e7fd2", hor: "#b8d0ec", skyCurve: [0.0, 0.5, 0.6], fog: "#b8d0ec", fogNear: 25, fogFar: 300, sunDisc: "#000000",
    sunCol: "#fff3e0", sunI: 2.8, sky: "#dcecff", ground: "#b49a78", hemiI: 0.55,
    bias: -0.00025, normalBias: 0.015,
  },
  golden: {
    az: 6, el: 7,
    lit: [1.5, 0.68, 0.24], shade: [0.15, 0.15, 0.3], lift: [0.04, 0.06, 0.17], lambert: 0.35, sideK: 0.82, term: 0.07,
    charTint: [1.0, 0.78, 0.56], charShade: 0.88, charGrad: 0.1, bodyGrad: 0.25, sideTint: [0.85, 0.80, 0.95],
    blob: [0.75, 0.74, 0.9], actorShadow: true,
    top: "#6a4f8c", hor: "#ffd08a", skyCurve: [0.05, 0.6, 1.0], fog: "#efb489", fogNear: 50, fogFar: 380, sunDisc: "#ffcf9e",
    sunCol: "#ffab5e", sunI: 5.5, sky: "#d8b0b8", ground: "#8a6a60", hemiI: 0.5,
    bias: -0.0006, normalBias: 0.03,
  },
  dusk: {
    az: -40, el: 4,
    lit: [0.62, 0.66, 1.0], shade: [0.13, 0.14, 0.27], lift: [0.03, 0.04, 0.1], lambert: 0.35, sideK: 0.84, term: 0.1,
    charTint: [0.86, 0.88, 1.0], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.2, sideTint: [0.84, 0.84, 1.0],
    blob: [0.55, 0.56, 0.75], actorShadow: false,
    top: "#1c2550", hor: "#e0907a", skyCurve: [0.0, 0.5, 0.8], fog: "#3d4775", fogNear: 40, fogFar: 340, sunDisc: "#000000",
    sunCol: "#a9b8ff", sunI: 1.2, sky: "#4a5a9a", ground: "#2a2438", hemiI: 0.4,
    bias: -0.0004, normalBias: 0.02,
  },
  night: {
    az: -30, el: 30,
    lit: [0.42, 0.47, 0.82], shade: [0.08, 0.09, 0.2], lift: [0.02, 0.03, 0.08], lambert: 0.35, sideK: 0.84, term: 0.1,
    charTint: [0.8, 0.82, 0.98], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.2, sideTint: [0.8, 0.8, 1.0],
    blob: [0.5, 0.52, 0.72], actorShadow: false,
    top: "#0a0f26", hor: "#2a3460", skyCurve: [0.0, 0.5, 0.8], fog: "#1b2245", fogNear: 30, fogFar: 260, sunDisc: "#000000",
    sunCol: "#8ea0ff", sunI: 0.8, sky: "#2a3570", ground: "#1a1628", hemiI: 0.3,
    bias: -0.0004, normalBias: 0.02,
  },
};

/** world-only look per light (sky stops by elevation in degrees, river colours, cloud palette). All colours are
 *  ON-SCREEN targets under the current PBR-Neutral tone map; world.ts pre-inverts the tone map (shade.ts untone). */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  water: { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: C3 };
  bounce: C3;                                                 // shade.ts uBounce: albedo x bounce on shaded faces turned to the lens
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string };
};
export const LOOK: Record<Light, WorldLook> = {
  day: {
    // depth.md 2.2: horizon #9fb6e6 just above the skyline, upper sky #5e93d9 at ~20 deg (grade: frame top #5997e2)
    sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
    water: { near: "#22a7b6", mid: "#167fb2", far: "#1a5596", crest: "#7ddfe8", trough: "#0e4a80", glint: "#ffffff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" },
    bounce: [0, 0, 0],
    sat: 1.08,
  },
  golden: {
    // sunset, not dusk: #ffd08a horizon, peach/orange through ~10 deg, warm rose at 20, muted warm mauve only near the top
    // (the golden grade adds ~+11/255 blue to shadows/mids, so these lean warm)
    sky: { c: ["#ffc47c", "#f7ae78", "#e8967c", "#c4848e", "#8a6f8a"], e: [0, 4, 10, 20, 40] },
    water: { near: "#1e3a6e", mid: "#355f96", far: "#d4a48e", crest: "#d9a088", trough: "#16294f", glint: "#ffe2b0", shade: [0.42, 0.46, 0.72] },
    cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" },
    bounce: [0.04, 0.02, 0.0],
    sat: 1.1,
  },
  dusk: {
    // chập tối: chân trời còn ráng cam hồng, lên cao chuyển tím rồi xanh thẫm
    sky: { c: ["#e3977e", "#b97c8e", "#5f5f9a", "#33407c", "#1a2252"], e: [0, 4, 10, 20, 40] },
    water: { near: "#1d3460", mid: "#27477a", far: "#c98a80", crest: "#9fb0d8", trough: "#101c3c", glint: "#ffd9a0", shade: [0.4, 0.44, 0.7] },
    cloud: { lit: "#e8a8a0", mid: "#8a7aa8", shade: "#4a4a7a" },
    bounce: [0, 0, 0.02],
    sat: 1.0,
  },
  night: {
    // đêm muộn: xanh đen, chân trời chỉ còn chút sáng đô thị
    sky: { c: ["#2c3766", "#1f2a55", "#141d44", "#0d1535", "#080e26"], e: [0, 4, 10, 20, 40] },
    water: { near: "#0f1e40", mid: "#132650", far: "#2a3a6a", crest: "#5a6ea8", trough: "#081430", glint: "#ffe2a0", shade: [0.36, 0.4, 0.66] },
    cloud: { lit: "#5a6496", mid: "#3a4270", shade: "#232a50" },
    bounce: [0, 0, 0.02],
    sat: 0.95,
  },
};
