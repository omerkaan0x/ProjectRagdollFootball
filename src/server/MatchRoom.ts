import { encode, type HostMessage, type RoomMessage, type ServerMessage } from '../network/messages';
import { placesIn, type RoomSettings } from '../room/RoomSettings';
import { hasRoomFor, startObstacle, type RoomPhase, type RoomState } from '../room/RoomState';
import type { RoomStatus } from '../room/RoomSummary';
import type { Score } from '../simulation/Team';
import type { LiveMatch } from './LiveMatch';
import type { RoomGuest } from './PlayerConnection';
import { Roster } from './Roster';
import { SnapshotPacer } from './SnapshotPacer';

export interface RoomTiming {
  readonly ticksPerSecond: number;
  /** Everybody gets a report about the room after every change and at least every so many ticks, for pings and clock. */
  readonly ticksPerReport: number;
}

interface Client {
  readonly connection: RoomGuest;
  readonly pacer: SnapshotPacer;
}

/** Where the clients meet: they pick teams, play a match when the host starts it and then start over. */
export class MatchRoom {
  private readonly clients = new Map<string, Client>();
  private readonly roster = new Roster();
  private phase: RoomPhase = 'lobby';
  private lastScore: Score | null = null;
  private ownerId: string | null = null;
  private joined = 0;
  private ticksPlayed = 0;
  private ticksSinceReport = 0;

  constructor(
    private readonly live: LiveMatch,
    private settings: RoomSettings,
    private readonly timing: RoomTiming,
    private readonly onStatus: (status: RoomStatus) => void = () => undefined,
  ) {}

  get isPlaying(): boolean {
    return this.phase === 'playing';
  }

  /**
   * The id of the new client, or `null` when the room is full. `isOwner`: the client has opened the room and is its host
   * whenever they are there.
   */
  join(connection: RoomGuest, isOwner = false): string | null {
    if (this.clients.size >= placesIn(this.settings)) return null;
    // Part of every snapshot, so it is short.
    const id = String(++this.joined);
    this.clients.set(id, { connection, pacer: new SnapshotPacer() });
    if (isOwner) this.ownerId = id;
    this.tell(id, { type: 'welcome', playerId: id });
    return id;
  }

  leave(id: string): void {
    if (!this.clients.delete(id)) return;
    this.roster.leave(id);
    this.live.leave(id);
    if (this.isPlaying && this.live.isEmpty) this.finish(null);
    if (this.clients.size === 0) this.lastScore = null;
    this.settle();
  }

  receive(id: string, message: RoomMessage): void {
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
        if (!this.live.has(id)) this.roster.chooseTeam(id, message.team, this.settings.playersPerTeam);
        break;
      case 'ready':
        if (!this.live.has(id)) this.roster.setReady(id, message.isReady);
        break;
      default:
        if (id === this.hostId) this.obey(id, message);
    }
    this.settle();
  }

  /** Without a match or without clients the simulation stands still. */
  tick(): void {
    if (this.clients.size === 0) return;
    if (this.isPlaying) this.play();
    if (++this.ticksSinceReport >= this.timing.ticksPerReport) this.report();
  }

  /** While the owner is away, the one who has been here for the longest time takes their place. */
  private get hostId(): string | null {
    if (this.ownerId !== null && this.roster.has(this.ownerId)) return this.ownerId;
    return this.roster.members[0]?.id ?? null;
  }

  private get state(): RoomState {
    const { phase, settings, lastScore, hostId, timeLeft } = this;
    return { phase, settings, lastScore, hostId, timeLeft, members: this.roster.members };
  }

  private get timeLeft(): number | null {
    const { matchTime } = this.settings;
    if (matchTime === null || !this.isPlaying) return null;
    return Math.max(0, Math.ceil(matchTime * 60 - this.ticksPlayed / this.timing.ticksPerSecond));
  }

  private obey(hostId: string, message: HostMessage): void {
    switch (message.type) {
      case 'start':
        if (!this.isPlaying && startObstacle(this.state) === null) this.start();
        return;
      case 'kick':
        if (message.playerId !== hostId) this.kick(message.playerId);
        return;
      case 'settings':
        if (!this.isPlaying) this.change(message.settings);
    }
  }

  private start(): void {
    for (const { id } of this.roster.members) this.roster.setReady(id, true);
    this.lastScore = null;
    this.ticksPlayed = 0;
    this.enter('playing');
  }

  private kick(id: string): void {
    const connection = this.clients.get(id)?.connection;
    this.leave(id);
    connection?.dismiss('kicked');
  }

  /** Whoever was ready was so under the old rules and is asked again. */
  private change(settings: RoomSettings): void {
    if (this.clients.size > placesIn(settings) || !hasRoomFor(settings, this.roster.members)) return;
    this.settings = settings;
    this.roster.clearReady();
    this.announce();
  }

  private play(): void {
    this.live.step();
    this.ticksPlayed++;
    const updateFor = this.live.updates();
    this.clients.forEach(({ connection, pacer }, id) => {
      if (pacer.isDue(this.live.tick)) connection.send(updateFor(id));
    });
    const score = this.live.settledScore;
    if (!score || !this.isDecided(score)) return;
    this.finish(score);
    this.report();
  }

  private isDecided({ home, away }: Score): boolean {
    return Math.max(home, away) >= this.settings.goalsToWin || this.timeLeft === 0;
  }

  /** Follows every change of the roster: whoever can play now enters the pitch, and everybody hears about it. */
  private settle(): void {
    if (this.isPlaying) this.letIn();
    this.report();
  }

  /** At the start that is everybody; later it is who comes back or arrives late. */
  private letIn(): void {
    for (const { id, team, isReady } of this.roster.members) {
      if (team && isReady && !this.live.has(id)) this.live.enter(id, team);
    }
  }

  private finish(score: Score | null): void {
    this.enter('lobby');
    this.lastScore = score;
    this.live.clear();
    this.roster.clearReady();
  }

  private enter(phase: RoomPhase): void {
    this.phase = phase;
    this.announce();
  }

  private announce(): void {
    this.onStatus({ phase: this.phase, settings: this.settings });
  }

  private report(): void {
    this.ticksSinceReport = 0;
    const { state: room } = this;
    for (const id of this.clients.keys()) this.tell(id, { type: 'room', room });
  }

  private tell(id: string, message: ServerMessage): void {
    this.clients.get(id)?.connection.send(encode(message));
  }
}
