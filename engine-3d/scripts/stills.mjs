// The storyboard of a 3d-cards episode: one still in the middle of every cut, and a contact sheet of them all.
//   npm run stills -- <slug> [frame,frame,...] [--scale=0.5]
// Writes ../studio/out/<slug>/board3d/<nn>-<shot>.png (or f<frame>.png) and ../studio/out/<slug>/storyboard3d.jpg
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { HERE, browserExecutable, chromiumOptions, webpackOverride } from "../webpack.mjs";
import { requireReady } from "./episode.mjs";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
if (!slug) { console.error("usage: npm run stills -- <slug> [frame,frame,...] [--scale=0.5]"); process.exit(2); }
const scale = Number((args.find((a) => a.startsWith("--scale=")) ?? "--scale=0.5").split("=")[1]);
const { timeline } = requireReady(slug);
const picked = args.filter((a) => a !== slug && !a.startsWith("--"))[0];
const jobs = picked
  ? picked.split(",").map(Number).map((f) => ({ frame: f, name: `f${String(f).padStart(4, "0")}` }))
  : timeline.segments.map((s, i) => ({ frame: Math.floor((s.a + s.b) / 2), name: `${String(i + 1).padStart(2, "0")}-${s.shot}` }));
const outDir = path.resolve(HERE, "..", "studio", "out", slug, "board3d");
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(HERE, "src/index.ts"), webpackOverride });
const composition = await selectComposition({ serveUrl, id: slug, browserExecutable, chromiumOptions });
for (const j of jobs) {
  await renderStill({ composition, serveUrl, frame: j.frame, output: path.join(outDir, `${j.name}.png`), imageFormat: "png", scale, browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000 });
  process.stdout.write(`${j.name} `);
}
if (!picked) {
  const sheet = path.resolve(outDir, "..", "storyboard3d.jpg"), cols = 6, rows = Math.ceil(jobs.length / cols);
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", path.join(outDir, "[0-9]*.png"), "-vf", `scale=270:-1,tile=${cols}x${rows}:padding=6:color=0x1b1a24`, "-frames:v", "1", sheet]);
  console.log(r.status === 0 ? `\n${sheet}` : `\ncontact sheet failed: ${r.stderr}`);
} else console.log(`\n${outDir}`);
