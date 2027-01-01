import { BrowserWindow } from 'electron';
import { DESKTOP_PAGE } from '../shared/desktopPage';

/** The colour of the sky, so that nothing flashes before the first picture. */
const BACKGROUND = '#9fd0ee';

export const openGameWindow = async (): Promise<void> => {
  const window = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    show: false,
    backgroundColor: BACKGROUND,
  });
  window.once('ready-to-show', () => window.maximize());
  // The page asks browsers not to close the tab while Ctrl is held. Here only the player closes the window.
  window.webContents.on('will-prevent-unload', (event) => event.preventDefault());
  await window.loadURL(DESKTOP_PAGE);
};
