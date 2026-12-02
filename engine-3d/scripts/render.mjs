// The finished picture and sound of a 3d-cards episode.
//   npm run render -- <slug> [--frames=a-b] [--scale=0.5] [--concurrency=3]
// Writes ../studio/out/<slug>/<slug>-3d.mp4
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { HERE, browserExecutable, chromiumOptions, webpackOverride } from "../webpack.mjs";
import { requireReady } from "./episode.mjs";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
if (!slug) { console.error("usage: npm run render -- <slug> [--frames=a-b] [--scale=0.5] [--concurrency=3]"); process.exit(2); }
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
requireReady(slug);
const out = path.resolve(HERE, "..", "studio", "out", slug, `${slug}-3d.mp4`);
fs.mkdirSync(path.dirname(out), { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(HERE, "src/index.ts"), webpackOverride });
const composition = await selectComposition({ serveUrl, id: slug, browserExecutable, chromiumOptions });
const range = flag("frames")?.split("-").map(Number);
const t0 = Date.now();
await renderMedia({
  composition, serveUrl, codec: "h264", crf: 18, outputLocation: out, browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000,
  concurrency: flag("concurrency") ? Number(flag("concurrency")) : 3, scale: flag("scale") ? Number(flag("scale")) : 1,
  frameRange: range ? [range[0], range[1]] : undefined,
  onProgress: ({ progress }) => process.stdout.write(`\r${Math.round(progress * 100)}%`),
});
console.log(`\n${out} (${Math.round((Date.now() - t0) / 1000)} s)`);
