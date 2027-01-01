import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startDesktop } from './startDesktop';
import { lobbyFromArguments, STEAM_APP_ID } from './steam/appId';
import { SteamPlatform } from './steam/SteamPlatform';

/** What tools/build-desktop.mjs puts together. This file is in the folder "program". */
const root = join(import.meta.dirname, '..');

startDesktop({
  openPlatform: (onClosed) =>
    SteamPlatform.open({ file: join(root, 'native', 'steam_api64.dll'), appId: STEAM_APP_ID }, onClosed),
  firstLobby: lobbyFromArguments(process.argv),
  build: readFileSync(join(root, 'build.txt'), 'utf8').trim(),
  files: {
    page: join(root, 'page'),
    preload: join(root, 'preload', 'preload.cjs'),
    roomWorker: new URL('./roomWorker.js', import.meta.url),
  },
});
