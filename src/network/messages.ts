import type { PlayerCommand } from '../simulation/PlayerCommand';

/** Text messages. Commands are numbered, so that the server can say which one it has carried out. The state of the match is sent as bytes instead, see `SnapshotCodec`. */
export type ClientMessage =
  | { readonly type: 'command'; readonly sequence: number; readonly command: PlayerCommand }
  /** Comes back as `pong`, to measure how long messages travel. */
  | { readonly type: 'ping'; readonly sentAt: number };

export type ServerMessage =
  /** The first message: which of the characters belongs to this client. */
  | { readonly type: 'welcome'; readonly playerId: string }
  | { readonly type: 'pong'; readonly sentAt: number };

/** Close code of a server that has no free place. 4000 to 4999 are free for applications. */
export const MATCH_FULL = 4001;

export const encode = (message: ClientMessage | ServerMessage): string => JSON.stringify(message);

/** Only for messages of our own server. Use `parseClientMessage` for anything a player sends. */
export const decodeServerMessage = (text: string): ServerMessage => JSON.parse(text) as ServerMessage;
