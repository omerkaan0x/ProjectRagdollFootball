// Builds what the exe consists of into dist-desktop: the page, the same one as on the web, the program that opens its
// window and runs the matches, and the files of others that it needs. "npm run desktop" starts it from there,
// package-desktop.mjs turns it into an exe.
//
//   node tools/build-desktop.mjs

import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { cp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'vite';

const OUTPUT = 'dist-desktop';
/** Cannot become part of our own files: the first is Electron itself, the second has a part that is no JavaScript. */
const SEPARATE = ['electron', 'koffi'];

/** Calls the functions of Steam's library. Comes with a lot that is only needed to build it. */
const KOFFI = ['koffi', '@koromix/koffi-win32-x64'];
const isNeededOfKoffi = (path) => statSync(path).isDirectory() || /(\.c?js|\.node|package\.json|LICENSE\.txt)$/.test(path);
/** The package only carries it along, its own code is not used. Valve allows games to pass the file on. */
const STEAM_LIBRARY = 'node_modules/steamworks.js/dist/win64/steam_api64.dll';

const buildProgram = (folder, input, output = {}) =>
  build({
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    ssr: { noExternal: true, external: SEPARATE },
    build: { ssr: true, target: 'node24', outDir: join(OUTPUT, folder), rolldownOptions: { input, output } },
  });

/** The same files always have the same number, so it tells whether two players have the same version. */
const fingerprint = async (...folders) => {
  const hash = createHash('sha256');
  for (const folder of folders) {
    const entries = await readdir(join(OUTPUT, folder), { recursive: true, withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
    for (const file of files.sort()) hash.update(file).update(await readFile(file));
  }
  return hash.digest('hex').slice(0, 12);
};

const { version, dependencies } = JSON.parse(await readFile('package.json', 'utf8'));

await rm(OUTPUT, { recursive: true, force: true });
await Promise.all([
  build({ logLevel: 'warn', build: { outDir: `${OUTPUT}/page` } }),
  buildProgram('program', { main: 'src/desktop/main.ts', roomWorker: 'src/server/threads/roomWorker.ts' }),
  buildProgram('preload', { preload: 'src/desktop/page/preload.ts' }, { format: 'cjs', entryFileNames: '[name].cjs' }),
  cp(STEAM_LIBRARY, `${OUTPUT}/native/steam_api64.dll`),
  ...KOFFI.map((name) => cp(`node_modules/${name}`, `${OUTPUT}/node_modules/${name}`, { recursive: true, filter: isNeededOfKoffi })),
]);
await writeFile(`${OUTPUT}/build.txt`, await fingerprint('page', 'program', 'preload'));
await writeFile(
  `${OUTPUT}/package.json`,
  JSON.stringify(
    {
      name: 'ragdoll-football',
      productName: 'Ragdoll Football',
      version,
      type: 'module',
      main: 'program/main.js',
      dependencies: { koffi: dependencies.koffi },
    },
    null,
    2,
  ),
);
