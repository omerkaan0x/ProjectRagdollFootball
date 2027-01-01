import { randomUUID } from 'node:crypto';
import type { RoomMessage } from '../../network/messages';
import type { RoomSettings } from '../../room/RoomSettings';
import { hasPlace, type RoomStatus, type RoomSummary } from '../../room/RoomSummary';
import type { RoomGuest } from '../PlayerConnection';
import type { RunningRoom, Seat } from './RunningRoom';

/** A room as the lobby knows it: how it is set up and how many are in it. */
export class GuestRoom {
  /** Whoever has it has opened the room. */
  readonly key: string = randomUUID();
  private status: RoomStatus;
  private players = 0;

  constructor(
    readonly code: string,
    settings: RoomSettings,
    private readonly room: RunningRoom,
  ) {
    this.status = { phase: 'lobby', settings };
  }

  get isEmpty(): boolean {
    return this.players === 0;
  }

  get isFull(): boolean {
    return !hasPlace(this.summary);
  }

  get summary(): RoomSummary {
    return { code: this.code, players: this.players, ...this.status };
  }

  update(status: RoomStatus): void {
    this.status = status;
  }

  /** Only as long as the room is not full. */
  join(guest: RoomGuest, isOwner: boolean): Seat<RoomMessage> {
    this.players++;
    const seat = this.room.join(guest, isOwner);
    return {
      receive: (message) => seat.receive(message),
      leave: () => {
        this.players--;
        seat.leave();
      },
    };
  }

  close(): Promise<void> {
    return this.room.close();
  }
}
