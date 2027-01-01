import type { Platform } from '../platform/Platform';
import { SteamCallbacks } from './SteamCallbacks';
import { SteamFriends } from './SteamFriends';
import { SteamLines } from './SteamLines';
import { SteamLobbies } from './SteamLobbies';
import { loadSteamLibrary, type SteamLibrary } from './steamLibrary';

export interface SteamAccess {
  /** Where `steam_api64.dll` is. */
  readonly file: string;
  readonly appId: number;
}

const ERROR_BYTES = 1024;
/** `SteamShutdown_t`: the player closes Steam. */
const SHUTDOWN = 704;
/** Milliseconds between two looks for news, with and without somebody at the other end of a line. */
const BUSY_INTERVAL = 1;
const CALM_INTERVAL = 30;

/** Stays loaded when Steam is closed, and can be used again when it is back. */
let library: SteamLibrary | undefined;

/** The running Steam of the player. */
export class SteamPlatform implements Platform {
  readonly lines: SteamLines;
  readonly lobbies: SteamLobbies;
  readonly friends: SteamFriends;
  private readonly callbacks: SteamCallbacks;
  private timer: ReturnType<typeof setTimeout> | undefined;

  private constructor(
    private readonly library: SteamLibrary,
    onClosed: () => void,
  ) {
    this.callbacks = new SteamCallbacks(library);
    this.lines = new SteamLines(library, this.callbacks);
    this.lobbies = new SteamLobbies(library, this.callbacks);
    this.friends = new SteamFriends(library, this.callbacks);
    // Not in the middle of the news.
    this.callbacks.on(SHUTDOWN, () => setImmediate(onClosed));
    this.run();
  }

  /** `null` while Steam is not running or the player has not signed in. `onClosed`: it was there, but not any more. */
  static open({ file, appId }: SteamAccess, onClosed: () => void): SteamPlatform | null {
    // Steam only asks for it when it has not started the game itself.
    process.env.SteamAppId = process.env.SteamGameId = String(appId);
    library ??= loadSteamLibrary(file);
    return library.init(Buffer.alloc(ERROR_BYTES)) === 0 ? new SteamPlatform(library, onClosed) : null;
  }

  close(): void {
    clearTimeout(this.timer);
    this.library.shutdown();
  }

  private run(): void {
    this.timer = setTimeout(() => this.run(), this.lines.isInUse ? BUSY_INTERVAL : CALM_INTERVAL);
    this.callbacks.run();
    this.lines.run();
  }
}
