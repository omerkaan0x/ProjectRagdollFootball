import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { createRoomTuning, type RoomTuning } from '../../src/config/RoomTuning';
import { createStrikeClaimTuning } from '../../src/config/StrikeClaimTuning';
import { decodeUpdate } from '../../src/network/codec/matchUpdate';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { decodeServerMessage, type ClientMessage } from '../../src/network/messages';
import type { RoomState } from '../../src/room/RoomState';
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
  readonly id: string;
  private sequence = 0;

  constructor(private readonly room: MatchRoom) {
    this.id = room.join({ send: (data) => this.receive(data) })!;
  }

  private receive(data: string | Uint8Array): void {
    this.received.push(data);
    if (typeof data !== 'string') this.say({ type: 'seen', tick: this.match.tick });
  }

  say(message: ClientMessage): void {
    this.room.receive(this.id, message);
  }

  /** Goes through the menu as far as wanted. */
  enter(name: string, team?: Team, isReady = team !== undefined): this {
    this.say({ type: 'name', name });
    if (team) this.say({ type: 'team', team });
    if (isReady) this.say({ type: 'ready', isReady });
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

const createRoom = async (rules: Partial<RoomTuning> = {}) => {
  const match = await createMatch(createGameConfig());
  onTestFinished(() => match.dispose());
  const room = new MatchRoom(new LiveMatch(match, codec, 18, new StrikeReferee(createStrikeClaimTuning())), {
    rules: { ...createRoomTuning(), ...rules },
    ticksPerReport: 60,
  });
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
  return { match, room, run, score, join: () => new Client(room) };
};

const playersIn = ({ characters }: SimulationSnapshot) => characters.map(({ id, team }) => [id, team]);

test('nobody plays before both teams have players and everybody is ready', async () => {
  const { match, join, run } = await createRoom();
  const ali = join().enter('Ali', 'home');
  const veli = join().enter('Veli');
  const isPlaying = () => (run(2), ali.sees.phase === 'playing' || match.characters.length > 0);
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

test('one who is not ready holds up the match until they are ready or gone', async () => {
  const { join } = await createRoom();
  const ali = join().enter('Ali', 'home');
  join().enter('Veli', 'away', false);
  const late = join().enter('Can');
  expect(ali.sees.phase).toBe('lobby');
  late.leave();
  expect(ali.sees.phase).toBe('lobby');
  ali.say({ type: 'ready', isReady: false });
  expect(ali.sees.members.map(({ isReady }) => isReady)).toEqual([false, false]);
});

test('the match starts when the last one who was not ready leaves', async () => {
  const { join } = await createRoom();
  const undecided = join().enter('Can');
  const ali = join().enter('Ali', 'home');
  join().enter('Veli', 'away');
  expect(ali.sees.phase).toBe('lobby');
  undecided.leave();
  expect(ali.sees.phase).toBe('playing');
});

test('input moves only the player it belongs to', async () => {
  const { join, run } = await createRoom();
  const [walker, other] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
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
  run(60);
  const { characters } = players[0]!.match;
  expect(characters.filter(({ team }) => team === 'home')).toHaveLength(3);
  expect(characters).toHaveLength(6);
  expect(characters.every(({ state }) => state === 'balanced')).toBe(true);
  players[1]!.leave();
  expect(join().id).not.toBeNull();
});

test('who arrives during a match watches it and enters once a team is chosen', async () => {
  const { join, run } = await createRoom();
  const [ali] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
  const late = join().enter('Can', 'away', false);
  run(2);
  expect(late.sees.phase).toBe('playing');
  expect(playersIn(late.match)).toHaveLength(2);
  late.say({ type: 'ready', isReady: true });
  run(2);
  expect(playersIn(ali.match)).toContainEqual([late.id, 'away']);
});

test('nobody changes sides or gets out of a running match through the menu', async () => {
  const { join, run } = await createRoom();
  const [ali] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
  ali.say({ type: 'team', team: 'away' });
  ali.say({ type: 'ready', isReady: false });
  run(2);
  expect(ali.sees.members[0]).toMatchObject({ team: 'home', isReady: true });
  expect(playersIn(ali.match)[0]).toEqual([ali.id, 'home']);
});

test('the first team with enough goals wins, and everybody can play again', async () => {
  const { match, join, run, score } = await createRoom({ goalsToWin: 2 });
  const [ali, veli] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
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
  [ali, veli].forEach((player) => player.say({ type: 'ready', isReady: true }));
  run(2);
  expect(ali.sees).toMatchObject({ phase: 'playing', lastScore: null });
  expect(ali.match.score).toEqual({ home: 0, away: 0 });
  expect(playersIn(ali.match)).toEqual([
    [ali.id, 'away'],
    [veli.id, 'home'],
  ]);
  run(5, () => ali.play({}));
  expect(ali.update.acknowledged).toBeGreaterThan(0);
});

test('a match goes to ten goals', () => {
  expect(createRoomTuning().goalsToWin).toBe(10);
});

test('the last goal is celebrated before the match ends', async () => {
  const { match, join, run } = await createRoom({ goalsToWin: 1 });
  const [ali] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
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
  const { join, run } = await createRoom();
  const [leaver, stayer] = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
  run(10);
  leaver.leave();
  leaver.play({ jump: true });
  run(2);
  expect(playersIn(stayer.match)).toEqual([[stayer.id, 'away']]);
  expect(stayer.sees.members.map(({ name }) => name)).toEqual(['Veli']);
});

test('without players the match is over, and without clients time stands still', async () => {
  const { match, join, run, score } = await createRoom({ goalsToWin: 2 });
  const players = [join().enter('Ali', 'home'), join().enter('Veli', 'away')];
  score('home');
  const watcher = join().enter('Can');
  players.forEach((player) => player.leave());
  expect(watcher.sees).toMatchObject({ phase: 'lobby', lastScore: null });
  watcher.leave();
  const { tick } = match.snapshot();
  run(10);
  expect(match.snapshot()).toMatchObject({ tick, score: { home: 0, away: 0 }, characters: [] });
});
