import type { ClientMessage, RefusalReason } from '../../network/messages';
import type { Seat } from '../../server/lobby/RunningRoom';
import type { LobbyId } from '../platform/Platform';

export interface StayEvents {
  /** What the room says to the player. */
  readonly onMessage: (data: string | Uint8Array) => void;
  /** The player is in no room any more, or never got into it. */
  readonly onEnd: (reason: RefusalReason) => void;
}

/** The player is in a room, on this computer or on that of a friend. */
export interface Stay extends Seat<ClientMessage> {
  /** Has to be called once. */
  start(): void;
  /** Where friends can be invited to. `null` until the platform has opened it. */
  readonly lobby: LobbyId | null;
}
