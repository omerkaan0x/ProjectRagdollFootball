import type { DismissalReason, RoomMessage } from '../../network/messages';
import type { RoomStatus } from '../../room/RoomSummary';

/** From the main thread, which has the connections, to the thread of a room. Guests are numbered by the main thread. */
export type ToRoom =
  | { readonly type: 'join'; readonly guest: number; readonly isOwner: boolean }
  | { readonly type: 'message'; readonly guest: number; readonly message: RoomMessage }
  | { readonly type: 'leave'; readonly guest: number };

/** The way back. */
export type FromRoom =
  | { readonly type: 'send'; readonly guest: number; readonly data: string | Uint8Array }
  | { readonly type: 'dismiss'; readonly guest: number; readonly reason: DismissalReason }
  | { readonly type: 'status'; readonly status: RoomStatus };
