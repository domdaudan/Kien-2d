// webpack's require.context, used by Root to find every project's episodes.
declare const require: {
  context(dir: string, recursive: boolean, filter: RegExp): { keys(): string[]; <T>(id: string): T };
};
