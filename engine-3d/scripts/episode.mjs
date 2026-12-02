// Finds an episode by slug under ../projects (slugs are unique across projects).
import fs from "node:fs";
import path from "node:path";
import { HERE } from "../webpack.mjs";

export const PROJECTS = path.resolve(HERE, "..", "projects");
export const findEpisode = (slug) => {
  for (const p of fs.readdirSync(PROJECTS)) {
    const dir = path.join(PROJECTS, p, "episodes", slug);
    if (fs.existsSync(path.join(dir, "episode.json"))) return dir;
  }
  throw new Error(`Episode "${slug}" not found under projects/*/episodes/`);
};
/** Stops with a clear message unless the studio steps that engine-3d reads have run. */
export const requireReady = (slug) => {
  const dir = findEpisode(slug);
  const ep = JSON.parse(fs.readFileSync(path.join(dir, "episode.json"), "utf8"));
  if (ep.render !== "3d-cards") throw new Error(`${slug}: "render" is "${ep.render}", not "3d-cards"`);
  for (const [f, step] of [["words.json", "npm run voice"], ["timeline.json", "npm run plan"], ["lines.json", "npm run cards"]]) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p) || fs.readFileSync(p, "utf8").trim().length < 5) throw new Error(`${slug}: no ${f} yet: run ${step} -- ${slug} in studio/`);
  }
  if (!fs.existsSync(path.join(dir, "audio", "mix.wav"))) console.warn(`${slug}: no audio/mix.wav yet (npm run cards -- ${slug} in studio/): the picture renders silent`);
  return { dir, ep, timeline: JSON.parse(fs.readFileSync(path.join(dir, "timeline.json"), "utf8")) };
};
