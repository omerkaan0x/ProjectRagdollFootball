import { app, Menu, type BrowserWindow } from 'electron';
import { ONLINE_PAGE } from './page/address';
import { answerPage } from './page/answerPage';
import { CHANNELS } from './page/channels';
import { openGameWindow } from './page/openGameWindow';
import { allowPageScheme, servePage } from './page/servePage';
import type { ServiceNews } from './service/protocol';
import { ServiceClient, type OpenService } from './service/ServiceClient';

export interface DesktopSetup {
  /** The folder with the page. */
  readonly page: string;
  readonly preload: string;
  readonly openService: OpenService;
}

/** Composition root of the exe: a window with the page, and behind it the service that connects it with friends. */
export const startDesktop = ({ page, preload, openService }: DesktopSetup): void => {
  let window: BrowserWindow | null = null;

  const showWindow = (): void => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  };
  const react = (news: ServiceNews): void => {
    switch (news.type) {
      case 'invitation':
        return window?.webContents.send(CHANNELS.invitation, news.code);
      case 'invited':
        return window?.flashFrame(true);
      case 'followed':
        return showWindow();
      case 'pageMissing':
        return void window?.loadURL(ONLINE_PAGE).catch(console.error);
    }
  };
  const service = new ServiceClient(openService, react);

  const start = async (): Promise<void> => {
    await app.whenReady();
    servePage(page);
    answerPage(service);
    window = await openGameWindow(preload);
    window.once('closed', () => (window = null));
    service.start();
  };

  // Two of them would take each other's messages away.
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', showWindow);
  allowPageScheme();
  // Without the menu its shortcuts are gone as well: Ctrl + W would close the window in the middle of a match.
  Menu.setApplicationMenu(null);
  app.on('window-all-closed', () => app.quit());
  app.on('quit', () => service.close());
  // Not awaited: Electron only becomes ready once the main file has run to its end.
  start().catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
};
