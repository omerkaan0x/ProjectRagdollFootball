import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

/** Threads only run what has been built. Each test file needs a folder of its own, because they run side by side. */
export const buildRoomWorker = async (name: string): Promise<URL> => {
  const outDir = resolve('node_modules/.cache/room-worker', name);
  await build({
    logLevel: 'error',
    build: {
      ssr: 'src/server/threads/roomWorker.ts',
      outDir,
      emptyOutDir: true,
      rolldownOptions: { output: { entryFileNames: 'roomWorker.mjs' } },
    },
  });
  return pathToFileURL(resolve(outDir, 'roomWorker.mjs'));
};
