import type { RoomSettings } from '../room/RoomSettings';
import type { RoomState } from '../room/RoomState';
import type { RoomSummary } from '../room/RoomSummary';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { Team } from '../simulation/Team';

/** What players say to the lobby to get from room to room. */
export type LobbyMessage =
  /** Opens a room and enters it. */
  | { readonly type: 'open'; readonly settings: RoomSettings }
  /** `key`: what `entered` has given to the one who opened the room, to be its host again. */
  | { readonly type: 'join'; readonly code: string; readonly key: string | null }
  | { readonly type: 'leave' };

/** What only the host of a room may say to it. */
export type HostMessage =
  | { readonly type: 'start' }
  | { readonly type: 'kick'; readonly playerId: string }
  | { readonly type: 'settings'; readonly settings: RoomSettings };

/** What players say to the room they are in. */
export type RoomMessage =
  | HostMessage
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

/** Text messages. The state of the match is sent as bytes instead, see `SnapshotCodec`. */
export type ClientMessage = LobbyMessage | RoomMessage;

/** Why a room sends a client away. */
export type DismissalReason = 'full' | 'kicked';
/**
 * Only without a server of our own, when the room is on the computer of a friend. `lost`: the connection has failed.
 * `unreachable`: there never was one. `otherVersion`: the friend plays another version of the game. `offline`: a new room
 * cannot be seen by anybody.
 */
export type PeerRefusalReason = 'lost' | 'unreachable' | 'otherVersion' | 'offline';
/** `closed`: there is no such room, or not any more. */
export type RefusalReason = DismissalReason | 'closed' | 'tooManyRooms' | PeerRefusalReason;

export type ServerMessage =
  /** All rooms. Comes after connecting, after leaving a room and with every change, but only to those without a room. */
  | { readonly type: 'rooms'; readonly rooms: readonly RoomSummary[] }
  /** The client has no room: it did not get in, was kicked, or the room has broken down. */
  | { readonly type: 'refused'; readonly reason: RefusalReason }
  /** `key`: only for the one who has opened the room, and a secret of theirs. */
  | { readonly type: 'entered'; readonly code: string; readonly key: string | null }
  /** The first message of the room itself: which of the players belongs to this client. */
  | { readonly type: 'welcome'; readonly playerId: string }
  | { readonly type: 'pong'; readonly sentAt: number }
  | { readonly type: 'room'; readonly room: RoomState };

export const encode = (message: ClientMessage | ServerMessage): string => JSON.stringify(message);

/** Only for messages of our own server. Use `parseClientMessage` for anything a player sends. */
export const decodeServerMessage = (text: string): ServerMessage => JSON.parse(text) as ServerMessage;
