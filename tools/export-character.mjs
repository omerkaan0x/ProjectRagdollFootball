// Converts a character .blend from assets-source into a .glb the game can load.
// Usage: npm run assets:character -- [characterFolder] [BlendFileName]
// Set BLENDER_PATH if Blender is not in one of the default locations.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const [folder = 'footballer', fileName = 'Footballer'] = process.argv.slice(2);

const blender = [
  process.env.BLENDER_PATH,
  'C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
].find((path) => path && existsSync(path));

if (!blender) {
  console.error('Blender not found. Set the BLENDER_PATH environment variable.');
  process.exit(1);
}

const source = resolve(`assets-source/models/characters/${folder}/${fileName}.blend`);
const output = resolve(`public/assets/models/characters/${folder}/${folder}.glb`);
mkdirSync(dirname(output), { recursive: true });

const result = spawnSync(
  blender,
  ['-b', source, '--python-exit-code', '1', '--python', resolve('tools/blender/export_character.py'), '--', output],
  { stdio: 'inherit' },
);
process.exit(result.status ?? 1);
