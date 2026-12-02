// Projects live outside the studio folder, so the bundler is told where packages and the engine are.
import path from 'node:path';

const here = process.cwd(); // every command runs from studio/
export const PROJECTS = path.resolve(here, '../projects');
export const webpackOverride = (config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    modules: [path.join(here, 'node_modules'), 'node_modules'],
    alias: { ...config.resolve?.alias, '@engine': path.join(here, 'src/engine'), '@studio': path.join(here, 'src') },
  },
});
