import type { RoomMessage } from '../../network/messages';
import type { RoomSettings } from '../../room/RoomSettings';
import type { RoomStatus } from '../../room/RoomSummary';
import type { RoomGuest } from '../PlayerConnection';

/** The place of one client, for as long as it stays. */
export interface Seat<Message> {
  receive(message: Message): void;
  leave(): void;
}

/** A room that is open, no matter where its match is computed. */
export interface RunningRoom {
  /** `isOwner`: the guest has opened the room. */
  join(guest: RoomGuest, isOwner: boolean): Seat<RoomMessage>;
  /** Resolves when nothing of the room is left. */
  close(): Promise<void>;
}

export interface RoomEvents {
  readonly onStatus: (status: RoomStatus) => void;
  /** The room has stopped without having been closed. */
  readonly onBreakdown: () => void;
}

export type OpenRoom = (settings: RoomSettings, events: RoomEvents) => RunningRoom;
