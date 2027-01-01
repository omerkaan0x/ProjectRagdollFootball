import { app, Menu } from 'electron';
import { join } from 'node:path';
import { openGameWindow } from './openGameWindow';
import { allowPageScheme, servePage } from './servePage';

/** Next to the folder of this file, see tools/build-desktop.mjs. */
const PAGE_FOLDER = join(import.meta.dirname, '..', 'page');

const start = async (): Promise<void> => {
  await app.whenReady();
  servePage(PAGE_FOLDER);
  await openGameWindow();
};

allowPageScheme();
// Without the menu its shortcuts are gone as well: Ctrl + W would close the window in the middle of a match.
Menu.setApplicationMenu(null);
app.on('window-all-closed', () => app.quit());
// Not awaited: Electron only becomes ready once this file has run to its end.
start().catch((error: unknown) => {
  console.error(error);
  app.exit(1);
});
