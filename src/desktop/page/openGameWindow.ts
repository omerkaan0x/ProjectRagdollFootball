import { BrowserWindow } from 'electron';
import { PAGE, PAGE_SCHEME } from './address';

/** The colour of the sky, so that nothing flashes before the first picture. */
const BACKGROUND = '#9fd0ee';

/** `preload`: the file that gives the page its `DesktopBridge`. */
export const openGameWindow = async (preload: string): Promise<BrowserWindow> => {
  const window = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    show: false,
    backgroundColor: BACKGROUND,
    webPreferences: { preload },
  });
  const { webContents } = window;
  window.once('ready-to-show', () => window.maximize());
  // The page asks browsers not to close the tab while Ctrl is held. Here only the player closes the window.
  webContents.on('will-prevent-unload', (event) => event.preventDefault());
  // No other page ever gets what the preload file offers.
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  webContents.on('will-navigate', (event) => {
    if (new URL(event.url).protocol !== `${PAGE_SCHEME}:`) event.preventDefault();
  });
  await window.loadURL(PAGE);
  return window;
};
