// Shared composition: one three.js world posed per frame from the pack's timeline. Post chain:
//   InkPass -> lens blur pre + main -> [bloom + NEUTRAL tone mapping + colour grade] (one merged EffectPass), MSAA 4.
// Ink runs before the DOF so lines blur with what they belong to; bloom after the DOF so glows defocus with their
// source; the grade is display-referred, so it comes after tone mapping. Every pixel-sized parameter is specified at
// 1080x1920 and scaled with the output size. Crossfades stack a second canvas for the fade frames.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Kit, VideoPack } from "../pack";
import { GraphicsLayer } from "./GraphicsLayer";

/** A/B switches for test stills only (Remotion inputProps `{ post: { ink: false, ... } }`); everything is on by default. */
type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: false, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only (depth.md 6.4). Its MIP chain always starts at 540x960 (half of 1080x1920),
 *  whatever the output size, so the glow keeps the same size relative to the frame (e-fold ~30 px at 1080p,
 *  ~1.5 % of the frame height) at 540, 1080 and 1440 widths. ADD blend: HDR-safe (SCREEN darkens values > 1). */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

/** Loads the pack's optional GLB kit once; missing models are skipped, so a pack renders with an empty kit. */
const kits = new Map<string, Promise<Kit>>();
const loadKit = (pack: VideoPack) => {
  let p = kits.get(pack.id);
  if (!p) {
    const loader = new GLTFLoader();
    p = Promise.all(pack.kit.names.map((n) => loader.loadAsync(staticFile(`${pack.kit.dir}/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
    kits.set(pack.id, p);
  }
  return p;
};

const useKit = (pack: VideoPack) => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender(`${pack.id} kit`));
  useEffect(() => { loadKit(pack).then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return kit;
};

/** Draw passes to wait for after a frame change, so the capture never sees a partly built post chain. */
const SETTLE_TICKS = 3;
const useFrameDrawn = (f: number) => {
  const pending = useRef<{ handle: number; ticks: number } | null>(null);
  useLayoutEffect(() => {
    const p = { handle: delayRender(`frame ${f} drawn`), ticks: 0 };
    pending.current = p;
    return () => { if (pending.current === p) { continueRender(p.handle); pending.current = null; } };
  }, [f]);
  useFrame(() => {
    const p = pending.current;
    if (p && ++p.ticks >= SETTLE_TICKS) { continueRender(p.handle); pending.current = null; }
  }, 5); // after the composer (priority 1)
};

/** pack.prepare: hold the capture until the frame's assets are loaded, then draw the frame again with them. */
const usePrepared = (pack: VideoPack, f: number) => {
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const p = pack.prepare?.(f);
    if (!p) return;
    const h = delayRender(`prepare ${f}`);
    p.then(() => { redraw((x) => x + 1); setTimeout(() => continueRender(h), 120); });
  }, [pack, f]);
};

const Inner: React.FC<{ pack: VideoPack; id: number; kit: Kit }> = ({ pack, id, kit }) => {
  const f = useCurrentFrame();
  useFrameDrawn(f);
  usePrepared(pack, f);
  const { camera, scene } = useThree();
  const world = useMemo(() => pack.createWorld(kit), [pack, kit]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }), // film grain, OFF by default (inputProps post.grain): the reference measures no grain and it quadruples the file size
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : null}
      {on.lens && on.pre ? <primitive object={fx.lens.pre} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : null}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : null}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : null}
      {on.grain ? <primitive object={fx.grain} dispose={null} /> : null}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  // thin-lens focus: distance along the view axis to the shot's focus point (default: the camera's look target)
  const d = pack.dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, pack.lightOf(id) as Parameters<typeof gradeFor>[1]);
  fx.grain.seed = f; // deterministic per frame
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

/** test stills only: inputProps `{ post: { dpr: 0.5 } }` forces the WebGL buffer size (R3F clamps dpr to >= 1 by default) */
const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ pack: VideoPack; id: number; kit: Kit; alpha: number }> = ({ pack, id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner pack={pack} id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

/** The shared composition for one video pack. */
export const createShort = (pack: VideoPack): React.FC => () => {
  const f = useCurrentFrame();
  const kit = useKit(pack);
  if (!kit) return null;
  const at = pack.flashAt;
  const flash = at !== null && f >= at && f < at + 4 ? [1, 0.75, 0.45, 0.2][f - at] : 0;
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {pack.layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} pack={pack} id={l.id} kit={kit} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {pack.texts?.length ? <GraphicsLayer cues={pack.texts} /> : null}
      {pack.overlay ? <pack.overlay /> : null}
    </AbsoluteFill>
  );
};
