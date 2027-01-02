import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lobbyFromArguments, STEAM_APP_ID } from '../steam/appId';
import { SteamPlatform } from '../steam/SteamPlatform';
import type { ToService } from './protocol';
import { startService } from './startService';
import { pack } from './wire';

/** What tools/build-desktop.mjs puts together. This file is in the folder "program". */
const root = join(import.meta.dirname, '..');

const { receive, end } = startService(
  {
    openPlatform: (onClosed) =>
      SteamPlatform.open({ file: join(root, 'native', 'steam_api64.dll'), appId: STEAM_APP_ID }, onClosed),
    firstLobby: lobbyFromArguments(process.argv),
    build: readFileSync(join(root, 'build.txt'), 'utf8').trim(),
    roomWorker: new URL('./roomWorker.js', import.meta.url),
  },
  (message) => {
    // The window may just have been closed, and then it does not matter that nobody hears this.
    if (process.connected) process.send?.(pack(message), undefined, undefined, () => undefined);
  },
);
process.on('message', (message) => receive(message as ToService));
// Whatever has happened to the window, nobody needs the service without it.
process.on('disconnect', () => {
  end();
  process.exit();
});
