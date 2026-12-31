import type { RoomTuning } from '../config/RoomTuning';
import { encode, type ClientMessage, type ServerMessage } from '../network/messages';
import { startObstacle, type RoomPhase } from '../room/RoomState';
import { TEAMS, type Score } from '../simulation/Team';
import type { LiveMatch } from './LiveMatch';
import { Roster } from './Roster';
import { SnapshotPacer } from './SnapshotPacer';

/** One client, no matter how it is connected. */
export interface PlayerConnection {
  send(data: string | Uint8Array): void;
}

export interface RoomSettings {
  readonly rules: RoomTuning;
  /** Everybody gets a report about the room after every change and at least every so many ticks, for the pings. */
  readonly ticksPerReport: number;
}

interface Client {
  readonly connection: PlayerConnection;
  readonly pacer: SnapshotPacer;
}

/** Where the clients meet: they pick teams, play a match as soon as everybody is ready and then start over. */
export class MatchRoom {
  private readonly clients = new Map<string, Client>();
  private readonly roster: Roster;
  private phase: RoomPhase = 'lobby';
  private lastScore: Score | null = null;
  private joined = 0;
  private ticksSinceReport = 0;

  constructor(
    private readonly live: LiveMatch,
    private readonly settings: RoomSettings,
  ) {
    this.roster = new Roster(settings.rules.playersPerTeam);
  }

  get isPlaying(): boolean {
    return this.phase === 'playing';
  }

  get clientCount(): number {
    return this.clients.size;
  }

  /** The id of the new client, or `null` when the room is full. */
  join(connection: PlayerConnection): string | null {
    if (this.clients.size >= this.settings.rules.playersPerTeam * TEAMS.length) return null;
    // Part of every snapshot, so it is short.
    const id = String(++this.joined);
    this.clients.set(id, { connection, pacer: new SnapshotPacer() });
    this.tell(id, { type: 'welcome', playerId: id });
    return id;
  }

  leave(id: string): void {
    if (!this.clients.delete(id)) return;
    this.roster.leave(id);
    this.live.leave(id);
    if (this.phase === 'playing' && this.live.isEmpty) this.finish(null);
    if (this.clients.size === 0) this.lastScore = null;
    this.settle();
  }

  receive(id: string, message: ClientMessage): void {
    switch (message.type) {
      case 'command':
        this.live.receive(id, message.sequence, message.command);
        return;
      case 'seen':
        this.clients.get(id)?.pacer.confirm(message.tick);
        return;
      case 'ping':
        this.tell(id, { type: 'pong', sentAt: message.sentAt });
        if (message.roundTrip !== null) this.roster.setPing(id, Math.round(message.roundTrip * 1000));
        return;
      case 'name':
        this.roster.enter(id, message.name);
        break;
      case 'team':
        // Nobody changes sides in the middle of a match.
        if (!this.live.has(id)) this.roster.chooseTeam(id, message.team);
        break;
      case 'ready':
        if (!this.live.has(id)) this.roster.setReady(id, message.isReady);
    }
    this.settle();
  }

  /** Without a match or without clients the simulation stands still. */
  tick(): void {
    if (this.clients.size === 0) return;
    if (this.phase === 'playing') this.play();
    if (++this.ticksSinceReport >= this.settings.ticksPerReport) this.report();
  }

  private play(): void {
    this.live.step();
    const updateFor = this.live.updates();
    this.clients.forEach(({ connection, pacer }, id) => {
      if (pacer.isDue(this.live.tick)) connection.send(updateFor(id));
    });
    const score = this.live.finalScore(this.settings.rules.goalsToWin);
    if (!score) return;
    this.finish(score);
    this.report();
  }

  /** Follows every change of the roster: whoever can play now enters the pitch, and everybody hears about it. */
  private settle(): void {
    if (this.phase === 'lobby' && startObstacle(this.roster.members) === null) {
      this.phase = 'playing';
      this.lastScore = null;
    }
    if (this.phase === 'playing') this.letIn();
    this.report();
  }

  /** At the start that is everybody; later it is who comes back or arrives late. */
  private letIn(): void {
    for (const { id, team, isReady } of this.roster.members) {
      if (team && isReady && !this.live.has(id)) this.live.enter(id, team);
    }
  }

  private finish(score: Score | null): void {
    this.phase = 'lobby';
    this.lastScore = score;
    this.live.clear();
    this.roster.clearReady();
  }

  private report(): void {
    this.ticksSinceReport = 0;
    const { phase, lastScore } = this;
    const room = { phase, lastScore, members: this.roster.members };
    for (const id of this.clients.keys()) this.tell(id, { type: 'room', room });
  }

  private tell(id: string, message: ServerMessage): void {
    this.clients.get(id)?.connection.send(encode(message));
  }
}
