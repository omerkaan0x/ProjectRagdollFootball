import type { LobbyTuning } from '../../config/LobbyTuning';
import type { RoomSettings } from '../../room/RoomSettings';
import type { RoomSummary } from '../../room/RoomSummary';
import { createRoomCode } from './createRoomCode';
import { GuestRoom } from './GuestRoom';
import type { OpenRoom } from './RunningRoom';

export interface DirectoryEvents {
  /** A room has other settings, its match has started or ended, or it was empty and has been closed. */
  readonly onChange: () => void;
  /** The room has broken down and is not in the directory any more. */
  readonly onBreakdown: (room: GuestRoom) => void;
}

/** All open rooms. Opens new ones and closes those that stay empty. */
export class RoomDirectory {
  private readonly rooms = new Map<string, GuestRoom>();
  private readonly closings = new Map<GuestRoom, ReturnType<typeof setTimeout>>();

  constructor(
    private readonly openRoom: OpenRoom,
    private readonly tuning: LobbyTuning,
    private readonly events: DirectoryEvents,
  ) {}

  /** Also those without players: they wait for somebody to come back. */
  get summaries(): RoomSummary[] {
    return [...this.rooms.values()].map(({ summary }) => summary);
  }

  find(code: string): GuestRoom | undefined {
    return this.rooms.get(code);
  }

  /**
   * `null` when there are too many rooms already. Empty ones count as well: starting a room is hard work, and this way
   * nobody can keep the server busy with opening and leaving rooms.
   */
  open(settings: RoomSettings): GuestRoom | null {
    if (this.rooms.size >= this.tuning.maxRooms) return null;
    const code = createRoomCode((taken) => this.rooms.has(taken));
    const running = this.openRoom(settings, {
      onStatus: (status) => {
        room.update(status);
        this.events.onChange();
      },
      onBreakdown: () => {
        this.forget(room);
        this.events.onBreakdown(room);
      },
    });
    const room = new GuestRoom(code, settings, running);
    this.rooms.set(code, room);
    this.review(room);
    return room;
  }

  /** Has to follow every change of who is in the room. */
  review(room: GuestRoom): void {
    clearTimeout(this.closings.get(room));
    this.closings.delete(room);
    if (!room.isEmpty || this.find(room.code) !== room) return;
    const closing = setTimeout(() => {
      void this.close(room);
      this.events.onChange();
    }, this.tuning.emptyRoomLifetime * 1000);
    this.closings.set(room, closing);
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.rooms.values()].map((room) => this.close(room)));
  }

  private close(room: GuestRoom): Promise<void> {
    this.forget(room);
    return room.close();
  }

  private forget(room: GuestRoom): void {
    clearTimeout(this.closings.get(room));
    this.closings.delete(room);
    this.rooms.delete(room.code);
  }
}
