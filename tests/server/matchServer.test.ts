import { expect, onTestFinished, test, vi } from 'vitest';
import { createGameConfig } from '../../src/config/GameConfig';
import { createNetworkTuning, type NetworkTuning } from '../../src/config/NetworkTuning';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { MatchConnection, type DisconnectReason } from '../../src/network/MatchConnection';
import { createNetworkConditions } from '../../src/network/transport/NetworkConditions';
import { openWebSocket } from '../../src/network/transport/openWebSocket';
import { TrafficMeter } from '../../src/network/transport/TrafficMeter';
import { withLag } from '../../src/network/transport/withLag';
import { startMatchServer, type MatchServer } from '../../src/server/startMatchServer';
import { vec3 } from '../../src/shared/math';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import type { SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';

const HOST = '127.0.0.1';
const { path } = createNetworkTuning();
const addressOf = ({ port }: { readonly port: number }): string => `ws://${HOST}:${port}${path}`;

const startServer = async (changes: Partial<NetworkTuning> = {}): Promise<MatchServer> => {
  const server = await startMatchServer(createGameConfig(), { ...createNetworkTuning(), port: 0, ...changes }, HOST);
  let isRunning = true;
  const stop = async (): Promise<void> => {
    if (isRunning) await server.stop();
    isRunning = false;
  };
  onTestFinished(stop);
  return { port: server.port, room: server.room, stop };
};

class Client {
  readonly joins: string[] = [];
  readonly disconnects: DisconnectReason[] = [];
  readonly pings: number[] = [];
  readonly traffic = new TrafficMeter();
  latest: SimulationSnapshot | null = null;
  /** The numbers of the last command sent and of the last one the server has carried out. */
  sent = 0;
  acknowledged = 0;
  private readonly connection: MatchConnection;

  constructor(url: string, conditions = createNetworkConditions()) {
    const open = this.traffic.attachTo(withLag(openWebSocket, conditions));
    this.connection = new MatchConnection(url, open, new SnapshotCodec(footballerSkeleton), 0.1, {
      onJoin: (id) => this.joins.push(id),
      onSnapshot: (snapshot, acknowledged) => {
        this.latest = snapshot;
        this.acknowledged = acknowledged;
      },
      onDisconnect: (reason) => this.disconnects.push(reason),
      onPong: (roundTrip) => this.pings.push(roundTrip),
    });
    this.connection.open();
    onTestFinished(() => this.close());
  }

  /** Where this client sees a player. */
  see(id: string) {
    return this.latest?.characters.find((character) => character.id === id)?.parts[0]!.position;
  }

  walk(): void {
    this.connection.send(++this.sent, { ...IDLE_COMMAND, move: vec3(1, 0, 0) });
  }

  ping(): void {
    this.connection.ping();
  }

  close(): void {
    this.connection.close();
  }
}

const until = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 15 });

const connectTwo = async (url: string): Promise<[Client, Client]> => {
  const first = new Client(url);
  await until(() => expect(first.joins).toHaveLength(1));
  const second = new Client(url);
  await until(() => expect(first.latest?.characters).toHaveLength(2));
  await until(() => expect(second.latest?.characters).toHaveLength(2));
  return [first, second];
};

test('one player sees over the network how the other one walks and leaves', async () => {
  const [walker, watcher] = await connectTwo(addressOf(await startServer()));
  const [id] = walker.joins as [string];
  const start = watcher.see(id)!.x;
  await until(() => {
    walker.walk();
    expect(watcher.see(id)!.x - start).toBeGreaterThan(0.5);
  });
  await until(() => expect(walker.acknowledged).toBe(walker.sent));
  walker.close();
  await until(() => expect(watcher.see(id)).toBeUndefined());
  expect(watcher.latest!.characters).toHaveLength(1);
});

test('messages that are broken or too long do not disturb the match', async () => {
  const server = await startServer();
  const [player] = await connectTwo(addressOf(server));
  const attacker = new WebSocket(addressOf(server));
  await until(() => expect(player.latest!.characters).toHaveLength(3));
  attacker.send('{');
  attacker.send('{"type":"command","sequence":1,"command":{"move":{"x":null},"aimYaw":0}}');
  attacker.send('x'.repeat(100_000));
  await until(() => expect(player.latest!.characters).toHaveLength(2));
  const { tick } = player.latest!;
  await until(() => expect(player.latest!.tick).toBeGreaterThan(tick + 10));
  expect(player.latest!.characters.every(({ state }) => state === 'balanced')).toBe(true);
});

test('who finds the match full gets in as soon as there is a place', async () => {
  const url = addressOf(await startServer({ playersPerTeam: 1 }));
  const [first] = await connectTwo(url);
  const waiting = new Client(url);
  await until(() => expect(waiting.disconnects).toContain('full'));
  expect(waiting.joins).toHaveLength(0);
  first.close();
  await until(() => expect(waiting.joins).toHaveLength(1));
});

test('clients come back by themselves after a restart of the server', async () => {
  const server = await startServer();
  const client = new Client(addressOf(server));
  await until(() => expect(client.joins).toHaveLength(1));
  await server.stop();
  await until(() => expect(client.disconnects).toContain('unreachable'));
  await startServer({ port: server.port });
  await until(() => expect(client.joins).toHaveLength(2));
});

test('the match also works over a slow and unreliable connection', async () => {
  const url = addressOf(await startServer());
  const walker = new Client(url, { ping: 160, jitter: 40, loss: 5 });
  const watcher = new Client(url);
  await until(() => expect(watcher.latest?.characters).toHaveLength(2));
  await until(() => expect(walker.latest?.characters).toHaveLength(2));
  const [id] = walker.joins as [string];
  walker.ping();
  await until(() => expect(walker.pings).toHaveLength(1));
  expect(walker.pings[0]).toBeGreaterThan(0.155);
  const start = watcher.see(id)!.x;
  await until(() => {
    walker.walk();
    expect(watcher.see(id)!.x - start).toBeGreaterThan(0.5);
    expect(walker.see(id)!.x - start).toBeGreaterThan(0.5);
  });
});

test('one second of a match needs only a few kilobytes', async () => {
  const [first] = await connectTwo(addressOf(await startServer()));
  first.traffic.take();
  const { tick } = first.latest!;
  await until(() => expect(first.latest!.tick).toBeGreaterThanOrEqual(tick + 60));
  const { received } = first.traffic.take();
  const seconds = (first.latest!.tick - tick) / 60;
  expect(received / seconds).toBeGreaterThan(1);
  expect(received / seconds).toBeLessThan(6);
});
