import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { createRoomTuning } from '../../src/config/RoomTuning';
import { createStrikeClaimTuning } from '../../src/config/StrikeClaimTuning';
import { decodeUpdate } from '../../src/network/codec/matchUpdate';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { decodeServerMessage, type DismissalReason, type RoomMessage } from '../../src/network/messages';
import type { RoomSettings } from '../../src/room/RoomSettings';
import type { RoomState } from '../../src/room/RoomState';
import type { RoomStatus } from '../../src/room/RoomSummary';
import { LiveMatch } from '../../src/server/LiveMatch';
import { MatchRoom } from '../../src/server/MatchRoom';
import { StrikeReferee } from '../../src/server/StrikeReferee';
import { distance, horizontal, vec3, ZERO } from '../../src/shared/math';
import { createMatch } from '../../src/simulation/createMatch';
import { IDLE_COMMAND, type PlayerCommand } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import type { SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';
import type { Team } from '../../src/simulation/Team';

const codec = new SnapshotCodec(footballerSkeleton);

class Client {
  readonly received: (string | Uint8Array)[] = [];
  readonly dismissals: DismissalReason[] = [];
  readonly id: string;
  private sequence = 0;

  constructor(
    private readonly room: MatchRoom,
    isOwner = false,
  ) {
    const dismiss = (reason: DismissalReason) => this.dismissals.push(reason);
    this.id = room.join({ send: (data) => this.receive(data), dismiss }, isOwner)!;
  }

  private receive(data: string | Uint8Array): void {
    this.received.push(data);
    if (typeof data !== 'string') this.say({ type: 'seen', tick: this.match.tick });
  }

  say(message: RoomMessage): void {
    this.room.receive(this.id, message);
  }

  /** Goes through the menu as far as wanted. */
  enter(name: string, team?: Team, isReady = team !== undefined): this {
    this.say({ type: 'name', name });
    if (team) this.say({ type: 'team', team });
    if (isReady) this.say({ type: 'ready', isReady });
    return this;
  }

  /** Only works for the host. */
  start(): this {
    this.say({ type: 'start' });
    return this;
  }

  play(command: Partial<PlayerCommand>): void {
    this.say({ type: 'command', sequence: ++this.sequence, command: { ...IDLE_COMMAND, ...command } });
  }

  leave(): void {
    this.room.leave(this.id);
  }

  /** The last report about the room. */
  get sees(): RoomState {
    const reports = this.received.flatMap((data) => (typeof data === 'string' ? [decodeServerMessage(data)] : []));
    const last = reports.findLast((message) => message.type === 'room');
    if (last?.type !== 'room') throw new Error('No report yet');
    return last.room;
  }

  get update() {
    return decodeUpdate(this.received.findLast((data) => typeof data !== 'string') as Uint8Array);
  }

  get match(): SimulationSnapshot {
    return codec.decode(this.update.snapshot);
  }
}

const SETTINGS: RoomSettings = { name: 'Oda', ...createRoomTuning().defaults };

const createRoom = async (changes: Partial<RoomSettings> = {}) => {
  const match = await createMatch(createGameConfig());
  onTestFinished(() => match.dispose());
  const told: RoomStatus[] = [];
  const live = new LiveMatch(match, codec, 18, new StrikeReferee(createStrikeClaimTuning()));
  const timing = { ticksPerSecond: 60, ticksPerReport: 60 };
  const room = new MatchRoom(live, { ...SETTINGS, ...changes }, timing, (status) => told.push(status));
  const run = (ticks: number, onTick?: () => void): void => {
    for (let i = 0; i < ticks; i++) {
      onTick?.();
      room.tick();
    }
  };
  /** Enough time for the ball to cross the line and for the celebration. */
  const score = (team: Team): void => {
    const direction = team === 'home' ? 1 : -1;
    match.ball.placeAt(vec3(0, 0.3, 18 * direction));
    match.ball.body.setVelocity(vec3(0, 0, 15 * direction), ZERO);
    run(200);
  };
  const join = (isOwner = false) => new Client(room, isOwner);
  /** Ali, who is the host, and Veli play against each other. */
  const startDuel = (): [Client, Client] => {
    const [ali, veli] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
    ali.start();
    return [ali, veli];
  };
  return { match, room, told, run, score, join, startDuel };
};

const playersIn = ({ characters }: SimulationSnapshot) => characters.map(({ id, team }) => [id, team]);

test('the host can only start when both teams have players and everybody else is ready', async () => {
  const { match, join, run } = await createRoom();
  const ali = join().enter('Ali', 'home', false);
  const veli = join().enter('Veli');
  const isPlaying = () => (ali.start(), run(2), ali.sees.phase === 'playing' || match.characters.length > 0);
  expect(isPlaying()).toBe(false);
  veli.say({ type: 'team', team: 'home' });
  veli.say({ type: 'ready', isReady: true });
  expect(isPlaying()).toBe(false);
  veli.say({ type: 'team', team: 'away' });
  expect(veli.sees.members[1]).toMatchObject({ name: 'Veli', team: 'away', isReady: false });
  expect(isPlaying()).toBe(false);
  veli.say({ type: 'ready', isReady: true });
  expect(isPlaying()).toBe(true);
  expect(playersIn(ali.match)).toEqual([
    [ali.id, 'home'],
    [veli.id, 'away'],
  ]);
  expect(veli.match).toEqual(ali.match);
});

test('the match waits for the host, even if everybody is ready', async () => {
  const { join, run } = await createRoom();
  const [ali, veli] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
  run(60);
  expect(ali.sees.phase).toBe('lobby');
  veli.start();
  expect(ali.sees.phase).toBe('lobby');
  ali.start();
  expect(ali.sees.phase).toBe('playing');
});

test('one who is not ready holds up the match until they are ready or gone', async () => {
  const { join } = await createRoom();
  const ali = join().enter('Ali', 'home');
  const veli = join().enter('Veli', 'away');
  const late = join().enter('Can', 'away', false);
  expect(ali.start().sees.phase).toBe('lobby');
  late.leave();
  veli.say({ type: 'ready', isReady: false });
  expect(ali.start().sees.phase).toBe('lobby');
  veli.say({ type: 'ready', isReady: true });
  expect(ali.start().sees.phase).toBe('playing');
});

test('whoever has opened the room is its host whenever they are there', async () => {
  const { join } = await createRoom();
  const [veli, can] = [join().enter('Veli'), join().enter('Can')];
  const owner = join(true);
  expect(can.sees.hostId).toBe(veli.id);
  owner.enter('Ali');
  expect(can.sees.hostId).toBe(owner.id);
  owner.leave();
  expect(can.sees.hostId).toBe(veli.id);
  veli.leave();
  expect(can.sees.hostId).toBe(can.id);
  const again = join(true).enter('Ali');
  expect(can.sees.hostId).toBe(again.id);
});

test('the host throws players out, in the menu as well as during a match', async () => {
  const { join, startDuel, run } = await createRoom();
  const [ali, veli] = startDuel();
  const can = join().enter('Can', 'home');
  run(2);
  expect(playersIn(ali.match)).toHaveLength(3);
  veli.say({ type: 'kick', playerId: can.id });
  ali.say({ type: 'kick', playerId: ali.id });
  ali.say({ type: 'kick', playerId: '99' });
  expect(ali.sees.members).toHaveLength(3);

  ali.say({ type: 'kick', playerId: can.id });
  run(2);
  expect(can.dismissals).toEqual(['kicked']);
  expect(ali.sees.members.map(({ name }) => name)).toEqual(['Ali', 'Veli']);
  expect(playersIn(ali.match)).toEqual([
    [ali.id, 'home'],
    [veli.id, 'away'],
  ]);
  const { length } = can.received;
  can.play({ jump: true });
  run(60);
  expect(can.received).toHaveLength(length);
  expect([ali, veli].flatMap(({ dismissals }) => dismissals)).toEqual([]);
});

test('the host changes the settings between matches, and everybody is asked again', async () => {
  const { join, told } = await createRoom();
  const [ali, veli] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
  const settings: RoomSettings = { name: 'Yeni ad', playersPerTeam: 2, goalsToWin: 5, matchTime: 3 };
  veli.say({ type: 'settings', settings });
  expect(veli.sees.settings).toEqual(SETTINGS);
  ali.say({ type: 'settings', settings });
  expect(veli.sees.settings).toEqual(settings);
  expect(veli.sees.members.map(({ team, isReady }) => [team, isReady])).toEqual([
    ['home', false],
    ['away', false],
  ]);
  expect(told).toEqual([{ phase: 'lobby', settings }]);

  veli.say({ type: 'ready', isReady: true });
  ali.start();
  ali.say({ type: 'settings', settings: SETTINGS });
  expect(veli.sees.settings).toEqual(settings);
});

test('the room never gets too small for those who are there', async () => {
  const { join } = await createRoom();
  const smaller: RoomSettings = { ...SETTINGS, playersPerTeam: 1 };
  const ali = join().enter('Ali', 'home');
  const veli = join().enter('Veli', 'home');
  ali.say({ type: 'settings', settings: smaller });
  expect(ali.sees.settings).toEqual(SETTINGS);
  veli.say({ type: 'team', team: 'away' });
  // Has not said a word yet, but is there.
  const silent = join();
  ali.say({ type: 'settings', settings: smaller });
  expect(ali.sees.settings).toEqual(SETTINGS);
  silent.leave();
  ali.say({ type: 'settings', settings: smaller });
  expect(ali.sees.settings).toEqual(smaller);
  expect(join().id).toBeNull();
});

test('input moves only the player it belongs to', async () => {
  const { startDuel, run } = await createRoom();
  const [walker, other] = startDuel();
  run(2);
  const [start, otherStart] = walker.match.characters.map(({ parts }) => parts[0]!.position);
  run(60, () => walker.play({ move: vec3(1, 0, 0) }));
  const [end, otherEnd] = other.match.characters.map(({ parts }) => parts[0]!.position);
  expect(end!.x - start!.x).toBeGreaterThan(1);
  expect(distance(horizontal(otherEnd!), horizontal(otherStart!))).toBeLessThan(0.1);
  expect(walker.update.acknowledged).toBe(60);
  expect(other.update.acknowledged).toBe(0);
});

test('six players fit, stand apart and stay on their feet; the seventh has to wait', async () => {
  const { join, run } = await createRoom();
  const players = Array.from({ length: 6 }, join);
  expect(join().id).toBeNull();
  players.forEach((player, index) => player.enter(`Oyuncu ${index}`, index % 2 ? 'away' : 'home'));
  players[0]!.start();
  run(60);
  const { characters } = players[0]!.match;
  expect(characters.filter(({ team }) => team === 'home')).toHaveLength(3);
  expect(characters).toHaveLength(6);
  expect(characters.every(({ state }) => state === 'balanced')).toBe(true);
  players[1]!.leave();
  expect(join().id).not.toBeNull();
});

test('who arrives during a match watches it and enters once a team is chosen', async () => {
  const { join, startDuel, run } = await createRoom();
  const [ali] = startDuel();
  const late = join().enter('Can', 'away', false);
  run(2);
  expect(late.sees.phase).toBe('playing');
  expect(playersIn(late.match)).toHaveLength(2);
  late.say({ type: 'ready', isReady: true });
  run(2);
  expect(playersIn(ali.match)).toContainEqual([late.id, 'away']);
});

test('nobody changes sides or gets out of a running match through the menu', async () => {
  const { startDuel, run } = await createRoom();
  const [ali] = startDuel();
  ali.say({ type: 'team', team: 'away' });
  ali.say({ type: 'ready', isReady: false });
  run(2);
  expect(ali.sees.members[0]).toMatchObject({ team: 'home', isReady: true });
  expect(playersIn(ali.match)[0]).toEqual([ali.id, 'home']);
});

test('the first team with enough goals wins, and everybody can play again', async () => {
  const { match, startDuel, run, score, told } = await createRoom({ goalsToWin: 2 });
  const [ali, veli] = startDuel();
  score('home');
  score('away');
  expect(ali.sees).toMatchObject({ phase: 'playing', lastScore: null });
  score('away');
  expect(ali.sees).toMatchObject({ phase: 'lobby', lastScore: { home: 1, away: 2 } });
  expect(ali.sees.members.map(({ team, isReady }) => [team, isReady])).toEqual([
    ['home', false],
    ['away', false],
  ]);
  expect(match.characters).toHaveLength(0);

  // This time on the other side.
  ali.say({ type: 'team', team: 'away' });
  veli.say({ type: 'team', team: 'home' });
  veli.say({ type: 'ready', isReady: true });
  ali.start();
  run(2);
  expect(ali.sees).toMatchObject({ phase: 'playing', lastScore: null });
  expect(ali.match.score).toEqual({ home: 0, away: 0 });
  expect(playersIn(ali.match)).toEqual([
    [ali.id, 'away'],
    [veli.id, 'home'],
  ]);
  run(5, () => ali.play({}));
  expect(ali.update.acknowledged).toBeGreaterThan(0);
  expect(told.map(({ phase }) => phase)).toEqual(['playing', 'lobby', 'playing']);
});

test('unless the host chooses something else, a match goes to ten goals', () => {
  expect(createRoomTuning().defaults).toEqual({ playersPerTeam: 3, goalsToWin: 10, matchTime: null });
});

test('a match with a time limit ends with it, and can end in a draw', async () => {
  const { startDuel, run, score } = await createRoom({ matchTime: 0.2 });
  const [ali, veli] = startDuel();
  expect(ali.sees.timeLeft).toBe(12);
  run(60);
  expect(ali.sees.timeLeft).toBe(11);
  score('home');
  score('away');
  run(12 * 60 - 460 - 1);
  expect(ali.sees.phase).toBe('playing');
  run(1);
  expect(ali.sees).toMatchObject({ phase: 'lobby', timeLeft: null, lastScore: { home: 1, away: 1 } });

  // The next one starts from the beginning.
  veli.say({ type: 'ready', isReady: true });
  ali.start();
  expect(ali.sees.timeLeft).toBe(12);
});

test('a goal in the last second is celebrated and counts', async () => {
  const { match, startDuel, run } = await createRoom({ matchTime: 0.05 });
  const [ali] = startDuel();
  run(3 * 60 - 20);
  match.ball.placeAt(vec3(0, 0.3, 18));
  match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  run(40);
  expect(ali.sees.phase).toBe('playing');
  run(200);
  expect(ali.sees).toMatchObject({ phase: 'lobby', lastScore: { home: 1, away: 0 } });
});

test('the last goal is celebrated before the match ends', async () => {
  const { match, startDuel, run } = await createRoom({ goalsToWin: 1 });
  const [ali] = startDuel();
  match.ball.placeAt(vec3(0, 0.3, 18));
  match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  run(60);
  expect(ali.match).toMatchObject({ celebrating: 'home', score: { home: 1, away: 0 } });
  expect(ali.sees.phase).toBe('playing');
});

test('everybody hears the ping of the others', async () => {
  const { join, run } = await createRoom();
  const [ali, veli] = [join().enter('Ali'), join().enter('Veli')];
  ali.say({ type: 'ping', sentAt: 5, roundTrip: null });
  expect(decodeServerMessage(ali.received.at(-1) as string)).toEqual({ type: 'pong', sentAt: 5 });
  ali.say({ type: 'ping', sentAt: 6, roundTrip: 0.0424 });
  run(60);
  expect(veli.sees.members.map(({ name, ping }) => [name, ping])).toEqual([
    ['Ali', 42],
    ['Veli', null],
  ]);
});

test('a player who leaves disappears for the others', async () => {
  const { startDuel, run } = await createRoom();
  const [leaver, stayer] = startDuel();
  run(10);
  leaver.leave();
  leaver.play({ jump: true });
  run(2);
  expect(playersIn(stayer.match)).toEqual([[stayer.id, 'away']]);
  expect(stayer.sees.members.map(({ name }) => name)).toEqual(['Veli']);
});

test('without players the match is over, and without clients time stands still', async () => {
  const { match, join, startDuel, run, score } = await createRoom({ goalsToWin: 2 });
  const players = startDuel();
  score('home');
  const watcher = join().enter('Can');
  players.forEach((player) => player.leave());
  expect(watcher.sees).toMatchObject({ phase: 'lobby', lastScore: null });
  watcher.leave();
  const { tick } = match.snapshot();
  run(10);
  expect(match.snapshot()).toMatchObject({ tick, score: { home: 0, away: 0 }, characters: [] });
});
