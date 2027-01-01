// Turns dist-desktop into a folder with an exe for Windows, and into a zip of that folder for friends.
//
//   node tools/package-desktop.mjs

import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { packager } from '@electron/packager';

const OUTPUT = 'release/desktop';
/** The one that comes with Windows can write zip files. */
const TAR = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');

const { version: electronVersion } = createRequire(import.meta.url)('electron/package.json');

const [folder] = await packager({
  dir: 'dist-desktop',
  out: OUTPUT,
  platform: 'win32',
  arch: 'x64',
  electronVersion,
  // Steam only downloads the files that have changed, and threads and libraries can only be started from real files.
  asar: false,
  prune: false,
  overwrite: true,
});

const zip = `${folder}.zip`;
await rm(zip, { force: true });
execFileSync(TAR, ['-a', '-c', '-f', zip, '-C', dirname(folder), basename(folder)]);
console.log(`\nOyun:            ${folder}\nArkadaşlar için: ${zip}`);
