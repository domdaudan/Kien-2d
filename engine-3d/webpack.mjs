// Shared by the Remotion CLI (remotion.config.ts) and scripts/: the episode data, the chibi rig and the fonts live outside
// engine-3d (../projects, ../studio, ../library), so their bare imports (react, ...) are resolved from engine-3d/node_modules.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const webpackOverride = (c) => ({
  ...c,
  resolve: { ...c.resolve, modules: [path.join(HERE, "node_modules"), "node_modules"] },
});
// The 3D world needs WebGL: the system Chrome with ANGLE draws it reliably. CHROME_PATH overrides the place.
const CHROMES = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"];
const fromEnvFile = (name) => {
  const f = path.join(HERE, "..", ".env");
  if (!fs.existsSync(f)) return null;
  const line = fs.readFileSync(f, "utf8").split(/\r?\n/).find((l) => l.trim().startsWith(`${name}=`));
  return line ? line.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "") || null : null;
};
export const browserExecutable = process.env.CHROME_PATH || fromEnvFile("CHROME_PATH") || CHROMES.find((p) => fs.existsSync(p)) || null;
export const chromiumOptions = { gl: "angle" };
