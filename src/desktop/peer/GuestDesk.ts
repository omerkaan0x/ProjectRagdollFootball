import type { PeerTuning } from '../../config/PeerTuning';
import { parseClientMessage } from '../../network/parseClientMessage';
import type { ClientMessage } from '../../network/messages';
import type { Seat } from '../../server/lobby/RunningRoom';
import type { PlayerConnection } from '../../server/PlayerConnection';
import type { PeerId, PeerLines } from '../platform/Platform';
import { decodeFrame, encodeFrame, isReliable, type Frame } from './frames';

/** Far more than one command needs. */
const MAX_TEXT_LENGTH = 1024;

interface Guest {
  /** Stays when the guest leaves, so that a player who was thrown out does not get in again with a new connection. */
  readonly seat: Seat<ClientMessage>;
  /** `null` while the guest is away. */
  link: number | null;
  heardAt: number;
  /** Counts the snapshots. */
  sequence: number;
}

export interface GuestDeskSetup {
  readonly lines: PeerLines;
  /** Where the guests are brought. */
  readonly enter: (connection: PlayerConnection) => Seat<ClientMessage>;
  /** Nobody else is listened to. */
  readonly isInvited: (peer: PeerId) => boolean;
  readonly tuning: PeerTuning;
}

const seconds = (): number => performance.now() / 1000;

/** The host's end of the connections to all guests. Does for them what `acceptPlayers` does for WebSockets. */
export class GuestDesk {
  private readonly guests = new Map<PeerId, Guest>();
  /** They have called before the platform has said that they are invited. */
  private readonly waiting = new Set<PeerId>();
  private readonly stopListening: () => void;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly setup: GuestDeskSetup) {
    this.stopListening = setup.lines.listen({
      onKnock: (peer) => {
        if (setup.isInvited(peer)) setup.lines.accept(peer);
        else this.waiting.add(peer);
      },
      onMessage: (peer, bytes) => this.receive(peer, decodeFrame(bytes)),
      onBreak: (peer) => this.dismiss(peer),
    });
    this.timer = setInterval(() => this.lookAfter(), setup.tuning.aliveInterval * 1000);
  }

  /** The platform has let the player in. */
  expect(peer: PeerId): void {
    if (this.waiting.delete(peer)) this.setup.lines.accept(peer);
  }

  /** The player is gone and will not say so any more. */
  dismiss(peer: PeerId): void {
    this.waiting.delete(peer);
    const guest = this.guests.get(peer);
    if (guest) this.sendAway(guest);
  }

  /** Tells everybody that the room is closed. */
  close(): void {
    for (const [peer, { link }] of this.guests) if (link !== null) this.post(peer, { kind: 'bye', link });
    this.guests.forEach(({ seat }) => seat.leave());
    this.guests.clear();
    this.stopListening();
    clearInterval(this.timer);
  }

  private receive(peer: PeerId, frame: Frame | null): void {
    if (!frame || !this.setup.isInvited(peer)) return;
    if (frame.kind === 'hello') {
      this.welcome(peer, frame.link);
      return;
    }
    const guest = this.guests.get(peer);
    if (guest?.link !== frame.link) return;
    guest.heardAt = seconds();
    if (frame.kind === 'bye') this.sendAway(guest);
    if (frame.kind !== 'text' || frame.text.length > MAX_TEXT_LENGTH) return;
    const message = parseClientMessage(frame.text);
    if (message) guest.seat.receive(message);
  }

  private welcome(peer: PeerId, link: number): void {
    const guest = this.guests.get(peer) ?? this.seat(peer);
    // Guests say hello until they are answered, so the same one can arrive twice.
    if (guest.link !== link) {
      this.sendAway(guest);
      guest.link = link;
      guest.sequence = 0;
    }
    guest.heardAt = seconds();
    this.post(peer, { kind: 'welcome', link });
  }

  private seat(peer: PeerId): Guest {
    const seat = this.setup.enter({ send: (data) => this.pass(peer, data) });
    const guest: Guest = { seat, link: null, heardAt: 0, sequence: 0 };
    this.guests.set(peer, guest);
    return guest;
  }

  private pass(peer: PeerId, data: string | Uint8Array): void {
    const guest = this.guests.get(peer);
    if (!guest || guest.link === null) return;
    const { link } = guest;
    if (typeof data === 'string') this.post(peer, { kind: 'text', link, text: data });
    else this.post(peer, { kind: 'bytes', link, sequence: guest.sequence++, bytes: data });
  }

  private sendAway(guest: Guest): void {
    if (guest.link === null) return;
    guest.link = null;
    guest.seat.receive({ type: 'leave' });
  }

  private lookAfter(): void {
    const now = seconds();
    for (const [peer, guest] of this.guests) {
      if (guest.link === null) continue;
      if (now - guest.heardAt > this.setup.tuning.silenceLimit) this.sendAway(guest);
      else this.post(peer, { kind: 'alive', link: guest.link });
    }
  }

  private post(peer: PeerId, frame: Frame): void {
    this.setup.lines.send(peer, encodeFrame(frame), isReliable(frame));
  }
}
