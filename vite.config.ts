import { defineConfig } from 'vitest/config';
import { createNetworkTuning } from './src/config/NetworkTuning.ts';

const { path, port } = createNetworkTuning();

/** The program itself and the one that runs in the thread of every room. */
const SERVER_ENTRIES = { main: 'src/server/main.ts', roomWorker: 'src/server/threads/roomWorker.ts' };

export default defineConfig(({ isSsrBuild }) => ({
  // The page and the match share one address, during development as well as online.
  server: { proxy: { [path]: { target: `ws://127.0.0.1:${port}`, ws: true } } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    copyPublicDir: !isSsrBuild,
    rolldownOptions: isSsrBuild ? { input: SERVER_ENTRIES } : {},
  },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, maxWorkers: 4 },
}));
