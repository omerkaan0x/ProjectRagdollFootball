import { beforeAll, expect, onTestFinished, test, vi } from 'vitest';
import { WebSocket as RawWebSocket } from 'ws';
import { createGameConfig } from '../../src/config/GameConfig';
import { createLobbyTuning } from '../../src/config/LobbyTuning';
import { createNetworkTuning, type NetworkTuning } from '../../src/config/NetworkTuning';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { MatchConnection } from '../../src/network/MatchConnection';
import { encode, type ClientMessage, type RefusalReason } from '../../src/network/messages';
import { createNetworkConditions } from '../../src/network/transport/NetworkConditions';
import { openWebSocket } from '../../src/network/transport/openWebSocket';
import { TrafficMeter } from '../../src/network/transport/TrafficMeter';
import { withLag } from '../../src/network/transport/withLag';
import { startObstacle, type RoomState } from '../../src/room/RoomState';
import type { RoomSettings } from '../../src/room/RoomSettings';
import type { RoomSummary } from '../../src/room/RoomSummary';
import { startMatchServer, type MatchServer } from '../../src/server/startMatchServer';
import { vec3 } from '../../src/shared/math';
import { IDLE_COMMAND } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import type { SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';
import type { Team } from '../../src/simulation/Team';
import { buildRoomWorker } from '../support/buildRoomWorker';
import { roomSettings } from '../support/roomSettings';

const HOST = '127.0.0.1';
const { path } = createNetworkTuning();
const addressOf = ({ port }: { readonly port: number }): string => `ws://${HOST}:${port}${path}`;

let roomWorker: URL;
beforeAll(async () => {
  roomWorker = await buildRoomWorker('matchServer');
});

const startServer = async (network: Partial<NetworkTuning> = {}, worker = roomWorker): Promise<MatchServer> => {
  const settings = {
    game: createGameConfig(),
    network: { ...createNetworkTuning(), port: 0, ...network },
    lobby: createLobbyTuning(),
  };
  const server = await startMatchServer(settings, { host: HOST, roomWorker: worker });
  let isRunning = true;
  const stop = async (): Promise<void> => {
    if (isRunning) await server.stop();
    isRunning = false;
  };
  onTestFinished(stop);
  return { port: server.port, stop };
};

/** Everybody meets in the first room, and whoever finds none opens it. */
const joinFirstRoom = (rooms: readonly RoomSummary[]): ClientMessage =>
  rooms[0] ? { type: 'join', code: rooms[0].code, key: null } : { type: 'open', settings: roomSettings({ name: 'Oda' }) };

class Client {
  readonly joins: string[] = [];
  readonly refusals: RefusalReason[] = [];
  rooms: readonly RoomSummary[] = [];
  disconnects = 0;
  readonly pings: number[] = [];
  readonly traffic = new TrafficMeter();
  room: RoomState | null = null;
  latest: SimulationSnapshot | null = null;
  /** The numbers of the last command sent and of the last one the server has carried out. */
  sent = 0;
  acknowledged = 0;
  /** Makes this client the host of the room again. */
  private key: string | null = null;
  private readonly connection: MatchConnection;

  /**
   * Goes into a room, gets ready and starts the match by itself, also after a reconnection. Without a team it stays in
   * the lobby.
   */
  constructor(url: string, team: Team | null, conditions = createNetworkConditions(), choose = joinFirstRoom) {
    const open = this.traffic.attachTo(withLag(openWebSocket, conditions));
    this.connection = new MatchConnection(url, open, new SnapshotCodec(footballerSkeleton), { ...createNetworkTuning(), retryDelay: 0.1 }, {
      onRooms: (rooms) => {
        this.rooms = rooms;
        const wish = team && choose(rooms);
        if (wish?.type === 'open') this.connection.openRoom(wish.settings);
        if (wish?.type === 'join') this.connection.joinRoom(wish.code, this.key);
      },
      onRefuse: (reason) => this.refusals.push(reason),
      onEnter: (_code, key) => (this.key = key),
      onJoin: (id) => {
        this.joins.push(id);
        this.connection.introduce(team!);
        this.connection.chooseTeam(team!);
        this.connection.setReady(true);
      },
      onRoom: (room) => {
        this.room = room;
        const canStart = room.phase === 'lobby' && room.hostId === this.joins.at(-1) && startObstacle(room) === null;
        if (canStart) this.connection.startMatch();
      },
      onSnapshot: (snapshot, acknowledged) => {
        this.latest = snapshot;
        this.acknowledged = acknowledged;
      },
      onDisconnect: () => this.disconnects++,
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

  kick(id: string): void {
    this.connection.kick(id);
  }

  changeSettings(changes: Partial<RoomSettings>): void {
    this.connection.changeSettings(roomSettings(changes));
  }

  close(): void {
    this.connection.close();
  }
}

const until = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 15 });

/** Speaks without the help of `MatchConnection`, which would never say anything wrong. */
const joinByHand = async (socket: WebSocket | RawWebSocket, code: string): Promise<void> => {
  await until(() => expect(socket.readyState).toBe(WebSocket.OPEN));
  socket.send(encode({ type: 'join', code, key: null }));
};

const connectTwo = async (url: string): Promise<[Client, Client]> => {
  const first = new Client(url, 'home');
  await until(() => expect(first.joins).toHaveLength(1));
  const second = new Client(url, 'away');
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
  const lobby = new Client(addressOf(server), null);
  await until(() => expect(lobby.rooms).toMatchObject([{ players: 2, phase: 'playing' }]));
  const attacker = new WebSocket(addressOf(server));
  await joinByHand(attacker, lobby.rooms[0]!.code);
  await until(() => expect(lobby.rooms[0]!.players).toBe(3));
  attacker.send('{');
  attacker.send('{"type":"command","sequence":1,"command":{"move":{"x":null},"aimYaw":0}}');
  attacker.send('{"type":"name","name":"<img src=x>"}');
  attacker.send('x'.repeat(100_000));
  await until(() => expect(lobby.rooms[0]!.players).toBe(2));
  const { tick } = player.latest!;
  await until(() => expect(player.latest!.tick).toBeGreaterThan(tick + 10));
  expect(player.latest!.characters.every(({ state }) => state === 'balanced')).toBe(true);
});

test('two rooms play at the same time, each its own match', async () => {
  const url = addressOf(await startServer());
  const [walker] = await connectTwo(url);
  const joinSecondRoom = (rooms: readonly RoomSummary[]): ClientMessage =>
    rooms[1] ? { type: 'join', code: rooms[1].code, key: null } : { type: 'open', settings: roomSettings({ name: 'Başka oda' }) };
  const host = new Client(url, 'home', undefined, joinSecondRoom);
  await until(() => expect(host.joins).toHaveLength(1));
  const guest = new Client(url, 'away', undefined, joinSecondRoom);
  await until(() => expect(guest.latest?.characters).toHaveLength(2));
  // Both are the first player of their room.
  expect(host.joins).toEqual(walker.joins);
  const [id] = host.joins as [string];
  const start = { here: walker.see(id)!.x, there: guest.see(id)!.x };
  await until(() => {
    walker.walk();
    expect(walker.see(id)!.x - start.here).toBeGreaterThan(0.5);
  });
  expect(Math.abs(guest.see(id)!.x - start.there)).toBeLessThan(0.1);
  expect(walker.latest!.characters).toHaveLength(2);
});

test('the host kicks a player out of the running match, who then is in the lobby', async () => {
  const url = addressOf(await startServer());
  const [host, guest] = await connectTwo(url);
  const [id] = guest.joins as [string];
  guest.kick(host.joins[0]!);
  host.kick(id);
  await until(() => expect(guest.refusals[0]).toBe('kicked'));
  await until(() => expect(host.see(id)).toBeUndefined());
  await until(() => expect(guest.rooms).toMatchObject([{ players: 1 }]));
  expect(guest.disconnects).toBe(0);
  expect(host.refusals).toEqual([]);
  expect(guest.joins).toHaveLength(1);
});

test('everybody hears about other settings, also those who are still looking for a room', async () => {
  const url = addressOf(await startServer());
  const host = new Client(url, 'home');
  await until(() => expect(host.room).not.toBeNull());
  const lobby = new Client(url, null);
  const settings = { name: 'Kısa maç', playersPerTeam: 1, goalsToWin: 3, matchTime: 5 };
  host.changeSettings(settings);
  await until(() => expect(host.room!.settings).toEqual(settings));
  await until(() => expect(lobby.rooms).toMatchObject([{ settings, players: 1 }]));
});

test('a room that breaks down does not take the server with it', async () => {
  const complaint = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  onTestFinished(() => complaint.mockRestore());
  const url = addressOf(await startServer({}, new URL('./missing.mjs', import.meta.url)));
  let hasTried = false;
  const client = new Client(url, 'home', undefined, () => {
    const wish: ClientMessage = hasTried ? { type: 'leave' } : { type: 'open', settings: roomSettings({ name: 'Oda' }) };
    hasTried = true;
    return wish;
  });
  await until(() => expect(client.refusals).toEqual(['closed']));
  await until(() => expect(client.rooms).toEqual([]));
  expect(client.disconnects).toBe(0);
  expect(complaint).toHaveBeenCalled();
});

test('a client that falls silent does not hold up the others', async () => {
  const server = await startServer({ silenceLimit: 0.2 });
  const [player] = await connectTwo(addressOf(server));
  // Neither hangs up nor answers, like a computer that has lost its internet.
  const gone = new RawWebSocket(addressOf(server), { autoPong: false });
  onTestFinished(() => gone.terminate());
  const lobby = new Client(addressOf(server), null);
  await until(() => expect(lobby.rooms).toHaveLength(1));
  await joinByHand(gone, lobby.rooms[0]!.code);
  await until(() => expect(lobby.rooms[0]!.players).toBe(3));
  await until(() => expect(lobby.rooms[0]!.players).toBe(2));
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(lobby.rooms[0]!.players).toBe(2);
  expect(player.disconnects).toBe(0);
});

test('clients come back by themselves after a restart of the server', async () => {
  const server = await startServer();
  const client = new Client(addressOf(server), 'home');
  await until(() => expect(client.joins).toHaveLength(1));
  await server.stop();
  await until(() => expect(client.disconnects).toBeGreaterThan(0));
  await startServer({ port: server.port });
  await until(() => expect(client.joins).toHaveLength(2));
});

test('the match also works over a slow and unreliable connection', async () => {
  const url = addressOf(await startServer());
  const watcher = new Client(url, 'away');
  await until(() => expect(watcher.joins).toHaveLength(1));
  const walker = new Client(url, 'home', { ping: 160, jitter: 40, loss: 5 });
  await until(() => expect(watcher.latest?.characters).toHaveLength(2));
  await until(() => expect(walker.latest?.characters).toHaveLength(2));
  const [id] = walker.joins as [string];
  walker.ping();
  await until(() => expect(walker.pings).toHaveLength(1));
  expect(walker.pings[0]).toBeGreaterThan(0.155);
  walker.ping();
  await until(() => expect(watcher.room!.members.find((member) => member.id === id)!.ping).toBeGreaterThan(155));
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
  expect(received / seconds).toBeLessThan(15);
});
