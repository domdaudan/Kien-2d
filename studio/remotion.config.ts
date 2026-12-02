import { Config } from '@remotion/cli/config';
import { webpackOverride } from './webpack-override.mjs';

Config.setVideoImageFormat('png');
Config.setOverwriteOutput(true);
Config.setEntryPoint('src/index.ts');
Config.setPublicDir('../projects'); // staticFile('<project>/...') reads from projects/
Config.overrideWebpackConfig(webpackOverride);
