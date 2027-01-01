export interface DesktopFriend {
  readonly id: string;
  readonly name: string;
  /** In any game. */
  readonly isPlaying: boolean;
}

export interface DesktopLine {
  send(data: string): void;
  close(): void;
}

/** What the exe offers the page. In a browser there is none. */
export interface DesktopBridge {
  /** Leads to the lobby in the exe, which speaks like the match server. Closes at once as long as Steam is not running. */
  openLine(onMessage: (data: string | ArrayBuffer) => void, onClose: () => void): DesktopLine;
  /** What the player is called on Steam, or nothing. */
  ownName(): Promise<string>;
  onlineFriends(): Promise<readonly DesktopFriend[]>;
  /** Into the room that the player is in. */
  invite(friendId: string): Promise<boolean>;
  /** The player is invited into the room with this code. */
  onInvitation(listener: (code: string) => void): void;
}

declare global {
  interface Window {
    readonly desktop?: DesktopBridge;
  }
}
