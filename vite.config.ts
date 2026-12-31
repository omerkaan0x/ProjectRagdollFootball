import { defineConfig } from 'vitest/config';
import { createNetworkTuning } from './src/config/NetworkTuning.ts';

const { path, port } = createNetworkTuning();

export default defineConfig(({ isSsrBuild }) => ({
  // The page and the match share one address, during development as well as online.
  server: { proxy: { [path]: { target: `ws://127.0.0.1:${port}`, ws: true } } },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, copyPublicDir: !isSsrBuild },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, maxWorkers: 4 },
}));
