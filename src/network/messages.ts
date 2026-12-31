import type { RoomState } from '../room/RoomState';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { Team } from '../simulation/Team';

/** Text messages. The state of the match is sent as bytes instead, see `SnapshotCodec`. */
export type ClientMessage =
  /** Numbered, so that the server can say which command it has carried out. */
  | { readonly type: 'command'; readonly sequence: number; readonly command: PlayerCommand }
  /**
   * Comes back as `pong`, to measure how long messages travel. Also tells the last result in seconds, so that
   * the others can see it.
   */
  | { readonly type: 'ping'; readonly sentAt: number; readonly roundTrip: number | null }
  /** The snapshot of this tick has arrived. */
  | { readonly type: 'seen'; readonly tick: number }
  /** Introduces the player. Before that the others do not know about them. */
  | { readonly type: 'name'; readonly name: string }
  | { readonly type: 'team'; readonly team: Team }
  | { readonly type: 'ready'; readonly isReady: boolean };

export type ServerMessage =
  /** The first message: which of the players belongs to this client. */
  | { readonly type: 'welcome'; readonly playerId: string }
  | { readonly type: 'pong'; readonly sentAt: number }
  | { readonly type: 'room'; readonly room: RoomState };

/** Close code of a server that has no free place. 4000 to 4999 are free for applications. */
export const ROOM_FULL = 4001;

export const encode = (message: ClientMessage | ServerMessage): string => JSON.stringify(message);

/** Only for messages of our own server. Use `parseClientMessage` for anything a player sends. */
export const decodeServerMessage = (text: string): ServerMessage => JSON.parse(text) as ServerMessage;
