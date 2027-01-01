import type { PeerTuning } from '../../config/PeerTuning';
import { createRoomTuning } from '../../config/RoomTuning';
import { decodeServerMessage, type ClientMessage } from '../../network/messages';
import { placesIn, type RoomSettings } from '../../room/RoomSettings';
import type { RoomSummary } from '../../room/RoomSummary';
import type { Seat } from '../../server/lobby/RunningRoom';
import type { PlayerConnection } from '../../server/PlayerConnection';
import { GuestDesk } from '../peer/GuestDesk';
import type { LobbyId, Platform } from '../platform/Platform';
import { writeAdvert } from './advert';
import type { Stay, StayEvents } from './Stay';

/** The part of the match server's `Lobby` that is needed here. */
export interface MatchHost {
  enter(connection: PlayerConnection): Seat<ClientMessage>;
  close(): Promise<void>;
}

export interface HostedRoomSetup {
  readonly platform: Platform;
  readonly host: MatchHost;
  readonly build: string;
  readonly tuning: PeerTuning;
  readonly settings: RoomSettings;
}

/** The host can make the room larger later on. Whether there is a place left is decided by the room itself. */
const MOST_PLACES = Math.max(...createRoomTuning().choices.playersPerTeam.map((playersPerTeam) => placesIn({ playersPerTeam })));

/** The player's own room: the match runs on this computer, and friends reach it through the platform. */
export class HostedRoom implements Stay {
  private readonly desk: GuestDesk;
  private readonly seat: Seat<ClientMessage>;
  /** Is in no room and therefore always hears how the only one is doing. */
  private readonly watcher: Seat<ClientMessage>;
  private readonly stopListening: () => void;
  private summary: RoomSummary | null = null;
  private opened: LobbyId | null = null;
  private isOver = false;

  constructor(
    private readonly setup: HostedRoomSetup,
    private readonly events: StayEvents,
  ) {
    const { platform, host, tuning } = setup;
    this.desk = new GuestDesk({
      lines: platform.lines,
      enter: (connection) => host.enter(connection),
      isInvited: (peer) => this.opened !== null && platform.lobbies.membersOf(this.opened).includes(peer),
      tuning,
    });
    this.seat = host.enter({ send: events.onMessage });
    this.watcher = host.enter({ send: (data) => this.watch(data) });
    this.stopListening = platform.lobbies.listen({
      onEntered: (lobby, peer) => lobby === this.opened && this.desk.expect(peer),
      onLeft: (lobby, peer) => lobby === this.opened && this.desk.dismiss(peer),
    });
  }

  get lobby(): LobbyId | null {
    return this.opened;
  }

  start(): void {
    this.seat.receive({ type: 'open', settings: this.setup.settings });
    void this.openLobby();
  }

  receive(message: ClientMessage): void {
    this.seat.receive(message);
  }

  /** The room closes for everybody. */
  leave(): void {
    this.isOver = true;
    this.desk.close();
    this.stopListening();
    this.watcher.leave();
    this.seat.leave();
    if (this.opened) this.setup.platform.lobbies.leave(this.opened);
    void this.setup.host.close();
  }

  private async openLobby(): Promise<void> {
    const { lobbies } = this.setup.platform;
    const lobby = await lobbies.create(MOST_PLACES);
    if (this.isOver) {
      if (lobby) lobbies.leave(lobby);
      return;
    }
    if (!lobby) {
      this.events.onEnd('offline');
      return;
    }
    this.opened = lobby;
    this.advertise();
  }

  private watch(data: string | Uint8Array): void {
    if (typeof data !== 'string') return;
    const message = decodeServerMessage(data);
    if (message.type !== 'rooms') return;
    this.summary = message.rooms[0] ?? null;
    this.advertise();
  }

  private advertise(): void {
    const { opened, summary } = this;
    if (opened && summary) this.setup.platform.lobbies.describe(opened, writeAdvert({ build: this.setup.build, room: summary }));
  }
}
