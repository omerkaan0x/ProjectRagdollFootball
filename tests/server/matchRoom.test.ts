import { expect, onTestFinished, test } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { decodeUpdate } from '../../src/network/codec/matchUpdate';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { decodeServerMessage } from '../../src/network/messages';
import { Lineup } from '../../src/server/Lineup';
import { MatchRoom } from '../../src/server/MatchRoom';
import { distance, horizontal, vec3, ZERO } from '../../src/shared/math';
import { createMatch } from '../../src/simulation/createMatch';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import type { SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';

const codec = new SnapshotCodec(footballerSkeleton);

const createRoom = async () => {
  const match = await createMatch(createGameConfig());
  onTestFinished(() => match.dispose());
  const room = new MatchRoom(match, new Lineup(3), codec, { ticksPerSnapshot: 2, maxTicksWithoutInput: 18 });
  const join = () => {
    const received: (string | Uint8Array)[] = [];
    const id = room.join({ send: (data) => received.push(data) });
    const update = () => {
      const data = received.at(-1)!;
      if (typeof data === 'string') throw new Error('No snapshot yet');
      return decodeUpdate(data);
    };
    const snapshot = (): SimulationSnapshot => codec.decode(update().snapshot);
    return { id: id!, received, update, snapshot };
  };
  const run = (ticks: number, onTick?: () => void): void => {
    for (let i = 0; i < ticks; i++) {
      onTick?.();
      room.tick();
    }
  };
  return { match, room, join, run };
};

test('two players meet in the same match, in different teams', async () => {
  const { join, run } = await createRoom();
  const [first, second] = [join(), join()];
  expect(decodeServerMessage(first.received[0] as string)).toEqual({ type: 'welcome', playerId: first.id });
  run(4);
  expect(second.update()).toEqual(first.update());
  expect(first.received).toHaveLength(3);
  const { characters } = first.snapshot();
  expect(characters.map(({ id, team }) => [id, team])).toEqual([
    [first.id, 'home'],
    [second.id, 'away'],
  ]);
});

test('input moves only the player it belongs to', async () => {
  const { room, join, run } = await createRoom();
  const [walker, other] = [join(), join()];
  run(2);
  const [start, otherStart] = walker.snapshot().characters.map(({ parts }) => parts[0]!.position);
  let sequence = 0;
  run(60, () => room.receive(walker.id, ++sequence, { ...IDLE_COMMAND, move: vec3(1, 0, 0) }));
  const [end, otherEnd] = other.snapshot().characters.map(({ parts }) => parts[0]!.position);
  expect(end!.x - start!.x).toBeGreaterThan(1);
  expect(distance(horizontal(otherEnd!), horizontal(otherStart!))).toBeLessThan(0.1);
  expect(walker.update().acknowledged).toBe(60);
  expect(other.update().acknowledged).toBe(0);
});

test('six players fit, stand apart and stay on their feet; the seventh has to wait', async () => {
  const { room, join, run } = await createRoom();
  const players = Array.from({ length: 6 }, join);
  expect(join().id).toBeNull();
  run(60);
  const { characters } = players[0]!.snapshot();
  expect(characters.filter(({ team }) => team === 'home')).toHaveLength(3);
  expect(characters.every(({ state }) => state === 'balanced')).toBe(true);
  room.leave(players[1]!.id);
  expect(join().id).not.toBeNull();
  run(2);
  expect(players[0]!.snapshot().characters.filter(({ team }) => team === 'away')).toHaveLength(3);
});

test('a player who leaves disappears for the others', async () => {
  const { room, join, run } = await createRoom();
  const [leaver, stayer] = [join(), join()];
  run(10);
  room.leave(leaver.id);
  room.receive(leaver.id, 1, { ...IDLE_COMMAND, jump: true });
  run(2);
  expect(stayer.snapshot().characters.map(({ id }) => id)).toEqual([stayer.id]);
});

test('the match starts again once everybody has left', async () => {
  const { match, room, join, run } = await createRoom();
  const player = join();
  match.ball.placeAt(vec3(0, 0.3, 18));
  match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  run(40);
  expect(player.snapshot().score.home).toBe(1);
  room.leave(player.id);
  const { tick } = match.snapshot();
  run(10);
  expect(match.snapshot()).toMatchObject({ tick, score: { home: 0, away: 0 }, characters: [] });
});
