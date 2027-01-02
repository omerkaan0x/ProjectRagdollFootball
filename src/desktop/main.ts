import { join } from 'node:path';
import { spawnService } from './service/spawnService';
import { startDesktop } from './startDesktop';

/** What tools/build-desktop.mjs puts together. This file is in the folder "program". */
const root = join(import.meta.dirname, '..');

startDesktop({
  page: join(root, 'page'),
  preload: join(root, 'preload', 'preload.cjs'),
  openService: spawnService({
    node: join(root, 'native', 'node.exe'),
    program: join(import.meta.dirname, 'service.js'),
    args: process.argv.slice(1),
  }),
});
