// Hai người đứng trên lối đi của công viên 3D (scene.ts): người bên trái và người bên phải; mỗi góc máy là một chỗ đặt
// camera. Lịch cắt cảnh lấy từ timeline.json của tập (studio: npm run plan), ánh sáng đổi theo câu ("light" trong episode.json).
import * as THREE from "three";
import { glide } from "../../engine/camera";
import { CardStage } from "../../engine/draw/stage";
import type { Stage } from "../../engine/draw/cards";
import { NOINK } from "../../engine/render/ink";
import { Environment } from "../../engine/world/environment";
import type { DofState, ShortWorld, V3 } from "../../engine/pack";
import type { Light } from "../../engine/world/lights";
import { buildPark, setEvening } from "./scene";
import { placeCast, prepareCast, Want } from "./cast";
import { FPS, type Acting } from "./acting";
import type { EpisodeData, Side } from "./data";

/** Các góc máy có sẵn. Chữ cuối: K = người bên trái, L = người bên phải.
 *  HIGH trên cao nhìn xuống, WIDE toàn cảnh rộng, TWO hai người thấy cả chân, MK/ML trung cảnh, OK/OL qua vai,
 *  CK/CL cận mặt, XK/XL siêu cận (vẽ thẳng lên khung cho nét). */
export const SHOT_TYPES = ["HIGH", "WIDE", "TWO", "MK", "ML", "OK", "OL", "CK", "CL", "XK", "XL"] as const;
export type ShotType = (typeof SHOT_TYPES)[number];

const KX = -0.72, LX = 0.72;
type Move = { from: V3; to: V3; look: V3; fov: number; cInf: number };
const MOVES: Record<ShotType, Move> = {
  HIGH: { from: [-7, 10.5, 14], to: [-6, 9.4, 12.4], look: [0.3, 0.4, -3], fov: 40, cInf: 0 },
  WIDE: { from: [-3.6, 1.6, 13], to: [-3.3, 1.55, 12.2], look: [0.3, 0.9, -2], fov: 44, cInf: 2 },
  TWO: { from: [-1.9, 1.15, 7.6], to: [-1.75, 1.12, 7.1], look: [0.25, 0.78, 0], fov: 44, cInf: 4 },
  MK: { from: [0.1, 1.0, 2.7], to: [0.06, 0.99, 2.5], look: [KX, 0.86, 0], fov: 38, cInf: 9 },
  ML: { from: [-0.1, 0.96, 2.6], to: [-0.06, 0.95, 2.4], look: [LX, 0.8, 0], fov: 38, cInf: 9 },
  OK: { from: [2.25, 1.05, 1.32], to: [2.12, 1.04, 1.24], look: [KX, 0.86, 0], fov: 38, cInf: 9 },
  OL: { from: [-2.25, 1.0, 1.32], to: [-2.12, 0.99, 1.24], look: [LX, 0.8, 0], fov: 38, cInf: 9 },
  CK: { from: [0.25, 0.98, 1.55], to: [0.22, 0.98, 1.44], look: [KX, 0.93, 0], fov: 40, cInf: 12 },
  CL: { from: [-0.2, 0.93, 1.6], to: [-0.17, 0.93, 1.48], look: [LX, 0.86, 0], fov: 40, cInf: 12 },
  XK: { from: [KX + 0.1, 0.92, 1.2], to: [KX + 0.1, 0.92, 1.1], look: [KX, 0.92, 0], fov: 30, cInf: 16 },
  XL: { from: [LX - 0.1, 0.84, 1.2], to: [LX - 0.1, 0.84, 1.1], look: [LX, 0.84, 0], fov: 30, cInf: 16 },
};
/** cỡ vẽ tấm (pixel trên mỗi đơn vị thiết kế) theo góc máy: đủ nét ở 1080 x 1920 mà không phí bộ nhớ */
const CARD_K: Record<ShotType, [number, number]> = {
  HIGH: [0.6, 0.6], WIDE: [0.7, 0.7], TWO: [1.0, 1.0], MK: [2.4, 1.2], ML: [1.2, 2.4], OK: [2.2, 1.4], OL: [1.4, 2.2],
  CK: [3.0, 1.0], CL: [1.0, 3.0], XK: [1.0, 1.0], XL: [1.0, 1.0],
};
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const SUN: Record<Light, THREE.Vector3> = {
  day: new THREE.Vector3(0.5, 0.75, 0.45).normalize(),
  golden: new THREE.Vector3(0.72, 0.2, 0.66).normalize(),
  dusk: new THREE.Vector3(0.55, 0.12, -0.83).normalize(),  // hoàng hôn: nắng thấp từ phía hồ
  night: new THREE.Vector3(-0.4, 0.6, 0.7).normalize(),    // đêm: ánh trăng cao
};

export type Shot = { id: number; type: ShotType; a: number; b: number; light: Light };

export const makeShots = (d: EpisodeData, act: Acting) => {
  const changes = [...d.light].sort((x, y) => x.line - y.line).map((c) => {
    const line = act.LINES[Math.min(Math.max(0, c.line), act.LINES.length - 1)];
    return { f: c.line <= 0 ? 0 : Math.round((line.s - 0.2) * FPS), light: c.light };
  });
  const lightAt = (f: number) => changes.filter((c) => c.f <= f).pop()?.light ?? changes[0]?.light ?? "dusk";
  const shots: Shot[] = d.segments.map((s, i) => {
    if (!SHOT_TYPES.includes(s.shot as ShotType)) throw new Error(`${d.id}: góc máy "${s.shot}" không có (chọn: ${SHOT_TYPES.join(", ")})`);
    return { id: i + 1, type: s.shot as ShotType, a: s.a, b: s.b, light: lightAt(s.a) };
  });
  const shotAt = (f: number) => shots.find((s) => f >= s.a && f < s.b) ?? shots[shots.length - 1];
  return { shots, shotAt };
};

export const makeWorld = (d: EpisodeData, act: Acting, shots: Shot[], shotAt: (f: number) => Shot) => {
  const END = Math.round((act.LAST_WORD_END + 0.3) * FPS); // sau câu cuối, người ở "exit" quay lưng bỏ đi

  /** ai đứng đâu, quay mặt hay quay lưng, ở khung f */
  const castAt = (f: number): Want[] => {
    const s = shotAt(f), [kk, kl] = CARD_K[s.type];
    const walk = Math.max(0, (f - END) / FPS);
    const out: Want[] = [];
    const leaving = (who: Side) => d.exit === who && walk > 0;
    const gone = (who: Side) => ({ x: (who === "left" ? -1 : 1) * walk * 0.25, z: -walk * 1.3 });
    // siêu cận: người đó vẽ thẳng lên khung (overlay.tsx) cho nét, không đặt tấm trong cảnh
    if (s.type !== "XK") {
      const g = leaving("left") ? gone("left") : { x: 0, z: 0 };
      out.push({ id: `${d.id}-left`, look: d.looks.left, x: KX + g.x, z: g.z, k: kk,
        st: leaving("left") ? { face: "teary", talk: 0, blink: false, look: 0, back: true } : { ...act.actAt("left", f), back: s.type === "OL" } });
    }
    if (s.type !== "XL") {
      const g = leaving("right") ? gone("right") : { x: 0, z: 0 };
      out.push({ id: `${d.id}-right`, look: d.looks.right, x: LX + g.x, z: g.z, k: kl,
        st: leaving("right") ? { face: "teary", talk: 0, blink: false, look: 0, back: true } : { ...act.actAt("right", f), back: s.type === "OK" } });
    }
    return out;
  };
  const prepareAt = (f: number) => prepareCast(castAt(f));
  const camAt = (s: Shot, f: number) => {
    const m = MOVES[s.type], u = glide((f - s.a) / Math.max(1, s.b - s.a));
    return { pos: mix3(m.from, m.to, u), look: m.look, fov: m.fov };
  };
  const dofAt = (f: number): DofState => ({ cInf: MOVES[shotAt(f).type].cInf });

  class ParkWorld implements ShortWorld {
    root = new THREE.Group();
    private env = new Environment(this.root);
    private cards = new CardStage(this.root);
    constructor() { buildPark(this.root); }
    update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
      const s = shots[id - 1], c = camAt(s, f), focus = new THREE.Vector3(...c.look);
      cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(focus);
      cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      cam.layers.enable(NOINK);
      setEvening(s.light === "dusk" || s.light === "night" ? s.light : "off", cam.position);
      this.env.update({ light: s.light, shadowFloor: 0, showSun: false, sunDir: SUN[s.light], focus, dist: cam.position.distanceTo(focus), cam, scene });
      for (const m of (this.env as unknown as { clouds: THREE.Mesh[] }).clouds) m.visible = MOVES[s.type].cInf < 8;
      const st: Stage = { places: [], fx: [] };
      placeCast(st, castAt(f));
      this.cards.draw(st, cam, s.light === "golden");
      return focus;
    }
  }
  return { ParkWorld, prepareAt, dofAt };
};
