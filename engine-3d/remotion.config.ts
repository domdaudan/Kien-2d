// Remotion CLI (npm run preview): same webpack override and browser as scripts/ (see webpack.mjs).
import fs from "node:fs";
import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: { ...c.resolve, modules: [path.resolve(process.cwd(), "node_modules"), "node_modules"] },
}));
const chrome = process.env.CHROME_PATH || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"].find((p) => fs.existsSync(p));
if (chrome) Config.setBrowserExecutable(chrome);
Config.setChromiumOpenGlRenderer("angle");
