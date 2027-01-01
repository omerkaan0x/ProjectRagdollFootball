import type { LobbyTuning } from '../../config/LobbyTuning';
import { encode, type ClientMessage, type RefusalReason, type RoomMessage, type ServerMessage } from '../../network/messages';
import type { PlayerConnection } from '../PlayerConnection';
import type { GuestRoom } from './GuestRoom';
import { RoomDirectory } from './RoomDirectory';
import type { OpenRoom, Seat } from './RunningRoom';

interface Visitor {
  readonly connection: PlayerConnection;
  /** `null` while the visitor is looking for a room. */
  stay: { readonly room: GuestRoom; readonly seat: Seat<RoomMessage> } | null;
  /** Rooms whose host does not want the visitor. */
  readonly kickedFrom: WeakSet<GuestRoom>;
}

/** Where every client arrives: here they see all rooms, open their own or join one, and come back to afterwards. */
export class Lobby {
  private readonly visitors = new Set<Visitor>();
  private readonly rooms: RoomDirectory;

  constructor(openRoom: OpenRoom, tuning: LobbyTuning) {
    this.rooms = new RoomDirectory(openRoom, tuning, {
      onChange: () => this.announce(),
      onBreakdown: (room) => this.bringBack(room),
    });
  }

  enter(connection: PlayerConnection): Seat<ClientMessage> {
    const visitor: Visitor = { connection, stay: null, kickedFrom: new WeakSet() };
    this.visitors.add(visitor);
    this.tell(visitor, { type: 'rooms', rooms: this.rooms.summaries });
    return {
      receive: (message) => this.receive(visitor, message),
      leave: () => {
        this.visitors.delete(visitor);
        this.leaveRoom(visitor);
      },
    };
  }

  /** For the end of the server. */
  close(): Promise<void> {
    return this.rooms.closeAll();
  }

  private receive(visitor: Visitor, message: ClientMessage): void {
    switch (message.type) {
      case 'open':
        if (!visitor.stay) this.open(visitor, this.rooms.open(message.settings));
        return;
      case 'join':
        if (!visitor.stay) this.join(visitor, this.rooms.find(message.code), message.key);
        return;
      case 'leave':
        this.leaveRoom(visitor);
        return;
      default:
        visitor.stay?.seat.receive(message);
    }
  }

  private open(visitor: Visitor, room: GuestRoom | null): void {
    if (room) this.letIn(visitor, room, true);
    else this.refuse(visitor, 'tooManyRooms');
  }

  private join(visitor: Visitor, room: GuestRoom | undefined, key: string | null): void {
    if (!room) this.refuse(visitor, 'closed');
    else if (visitor.kickedFrom.has(room)) this.refuse(visitor, 'kicked');
    else if (room.isFull) this.refuse(visitor, 'full');
    else this.letIn(visitor, room, key === room.key);
  }

  private letIn(visitor: Visitor, room: GuestRoom, isOwner: boolean): void {
    // Comes before anything that the room itself has to say.
    this.tell(visitor, { type: 'entered', code: room.code, key: isOwner ? room.key : null });
    const guest = {
      send: (data: string | Uint8Array) => visitor.connection.send(data),
      dismiss: (reason: RefusalReason) => {
        if (reason === 'kicked') visitor.kickedFrom.add(room);
        this.leaveRoom(visitor);
        this.refuse(visitor, reason);
      },
    };
    visitor.stay = { room, seat: room.join(guest, isOwner) };
    this.rooms.review(room);
    this.announce();
  }

  private leaveRoom(visitor: Visitor): void {
    const { stay } = visitor;
    if (!stay) return;
    visitor.stay = null;
    stay.seat.leave();
    this.rooms.review(stay.room);
    this.announce();
  }

  private bringBack(room: GuestRoom): void {
    for (const visitor of this.visitors) {
      if (visitor.stay?.room !== room) continue;
      visitor.stay = null;
      this.refuse(visitor, 'closed');
    }
    this.announce();
  }

  /** Who is in a room does not need the list. */
  private announce(): void {
    const { summaries: rooms } = this.rooms;
    for (const visitor of this.visitors) if (!visitor.stay) this.tell(visitor, { type: 'rooms', rooms });
  }

  private refuse(visitor: Visitor, reason: RefusalReason): void {
    this.tell(visitor, { type: 'refused', reason });
  }

  private tell({ connection }: Visitor, message: ServerMessage): void {
    connection.send(encode(message));
  }
}
