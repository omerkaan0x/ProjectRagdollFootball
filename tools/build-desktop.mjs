// Builds what the exe consists of into dist-desktop: the page, the same one as on the web, and the program that
// opens its window. "npm run desktop" starts it from there, package-desktop.mjs turns it into an exe.
//
//   node tools/build-desktop.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';

const OUTPUT = 'dist-desktop';

const { version } = JSON.parse(await readFile('package.json', 'utf8'));

await Promise.all([
  build({ logLevel: 'warn', build: { outDir: `${OUTPUT}/page` } }),
  build({ logLevel: 'warn', build: { ssr: 'src/desktop/main.ts', outDir: `${OUTPUT}/program` } }),
]);
await writeFile(
  `${OUTPUT}/package.json`,
  JSON.stringify({ name: 'ragdoll-football', productName: 'Ragdoll Football', version, type: 'module', main: 'program/main.js' }, null, 2),
);
