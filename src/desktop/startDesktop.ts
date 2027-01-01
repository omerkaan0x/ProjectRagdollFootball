import { app, Menu, type BrowserWindow } from 'electron';
import { createGameConfig } from '../config/GameConfig';
import { createLobbyTuning } from '../config/LobbyTuning';
import { createNetworkTuning } from '../config/NetworkTuning';
import { createPeerTuning } from '../config/PeerTuning';
import { openLobby } from '../server/openLobby';
import { shortenWakeInterval } from './native/shortenWakeInterval';
import { ONLINE_PAGE } from './page/address';
import { answerPage } from './page/answerPage';
import { CHANNELS } from './page/channels';
import { openGameWindow } from './page/openGameWindow';
import { allowPageScheme, servePage } from './page/servePage';
import type { LobbyId, Platform } from './platform/Platform';
import { PeerLobby } from './rooms/PeerLobby';

/** A platform that has to be closed at the end. */
export interface OpenPlatform extends Platform {
  close(): void;
}

export interface DesktopSetup {
  /** `null` while the platform is not running. It is asked again until it is there. */
  readonly openPlatform: (onClosed: () => void) => OpenPlatform | null;
  /** The room with which the game was started. */
  readonly firstLobby: LobbyId | null;
  /** See `RoomAdvert`. */
  readonly build: string;
  readonly files: { readonly page: string; readonly preload: string; readonly roomWorker: URL };
}

interface Session {
  readonly platform: OpenPlatform;
  readonly lobby: PeerLobby;
}

/** Composition root of the exe: a window with the page, and behind it the lobby that connects it with friends. */
export const startDesktop = ({ openPlatform, firstLobby, build, files }: DesktopSetup): void => {
  const settings = {
    game: createGameConfig(),
    network: createNetworkTuning(),
    // Every room has a lobby of its own, which ends with it.
    lobby: { ...createLobbyTuning(), maxRooms: 1 },
  };
  let window: BrowserWindow | null = null;
  let session: Session | null = null;
  let endVisit: () => void = () => undefined;
  // For guests as well: it also decides how soon their messages are noticed.
  const wakeInterval = shortenWakeInterval();

  const showWindow = (): void => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  };
  const endSession = (): void => {
    // Says goodbye to the others, which is only possible as long as the platform is there.
    endVisit();
    session?.platform.close();
    session = null;
  };
  const openSession = (): Session | null => {
    if (session) return session;
    const platform = openPlatform(endSession);
    if (!platform) return null;
    platform.friends.listen({ onInvited: () => window?.flashFrame(true), onFollow: showWindow });
    const openHost = () => openLobby(settings, { roomWorker: files.roomWorker, wakeInterval });
    const lobby = new PeerLobby(
      { platform, openHost, build, tuning: createPeerTuning() },
      {
        onInvitation: (code) => window?.webContents.send(CHANNELS.invitation, code),
        onPageMissing: () => void window?.loadURL(ONLINE_PAGE).catch(console.error),
      },
    );
    return (session = { platform, lobby });
  };

  const start = async (): Promise<void> => {
    await app.whenReady();
    servePage(files.page);
    answerPage({
      enter: (page, hangUp) => {
        const lobby = openSession()?.lobby;
        if (!lobby) return null;
        const seat = lobby.enter(page);
        endVisit = () => {
          endVisit = () => undefined;
          seat.leave();
          hangUp();
        };
        return seat;
      },
      ownName: () => openSession()?.platform.friends.ownName ?? '',
      friends: () => session?.platform.friends.online ?? [],
      invite: (friend) => session?.lobby.invite(friend) ?? false,
    });
    window = await openGameWindow(files.preload);
    window.once('closed', () => (window = null));
    // Not only for online matches: this way the player can accept an invitation while practising.
    const lobby = openSession()?.lobby;
    if (firstLobby) lobby?.follow(firstLobby);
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
  app.on('quit', endSession);
  // Not awaited: Electron only becomes ready once the main file has run to its end.
  start().catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
};
