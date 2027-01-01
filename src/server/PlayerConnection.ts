import type { DismissalReason } from '../network/messages';

/** One client, no matter how it is connected. */
export interface PlayerConnection {
  send(data: string | Uint8Array): void;
}

/** A client as the room knows it that it is in. */
export interface RoomGuest extends PlayerConnection {
  /** The room does not want the client, or not any more. */
  dismiss(reason: DismissalReason): void;
}
