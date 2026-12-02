import type React from "react";
import * as THREE from "three";
import type { Layer } from "./timing/layers";

export type V3 = [number, number, number];
export type Kit = Record<string, THREE.Object3D>;
export type DofState = { cInf: number; focus?: (f: number) => V3 };

export type GraphicCue = {
  kind: "number" | "tally"; text: string; sub?: string; a: number; b: number;
  y?: number; rot?: number; size?: number;
  steps?: { f: number }[];
};

export interface ShortWorld {
  root: THREE.Object3D;
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3;
}

/** Everything the shared composition needs from one video. */
export interface VideoPack {
  id: string;
  total: number;
  kit: { dir: string; names: string[] };
  layersAt(f: number): Layer[];
  flashAt: number | null;
  lightOf(id: number): string;
  createWorld(kit: Kit): ShortWorld;
  dofAt(f: number): DofState;
  texts?: GraphicCue[];
  /** optional: load what frame f needs before it is drawn (e.g. character drawings made from SVG). Return null when
   *  everything is ready; the composition then waits for the promise and draws the frame again. */
  prepare?(f: number): Promise<void> | null;
  /** optional: drawn over the world on every frame (captions, the sound track) */
  overlay?: React.FC;
}
