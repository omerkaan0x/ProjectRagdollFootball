import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { LobbyTuning } from '../../src/config/LobbyTuning';
import { decodeServerMessage, type ClientMessage, type RoomMessage, type ServerMessage } from '../../src/network/messages';
import type { RoomSettings } from '../../src/room/RoomSettings';
import type { RoomSummary } from '../../src/room/RoomSummary';
import { Lobby } from '../../src/server/lobby/Lobby';
import type { RoomEvents, RunningRoom } from '../../src/server/lobby/RunningRoom';
import type { RoomGuest } from '../../src/server/PlayerConnection';
import { roomSettings } from '../support/roomSettings';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Stands in for a room with a match: only remembers who is there and what they have said. */
class FakeRoom implements RunningRoom {
  readonly heard: [guest: number, message: RoomMessage][] = [];
  readonly guests = new Map<number, RoomGuest>();
  /** The guests who have come as the one who has opened the room. */
  readonly owners: number[] = [];
  isClosed = false;
  private joined = 0;

  constructor(
    readonly settings: RoomSettings,
    readonly events: RoomEvents,
  ) {}

  join: RunningRoom['join'] = (connection, isOwner) => {
    const guest = ++this.joined;
    this.guests.set(guest, connection);
    if (isOwner) this.owners.push(guest);
    connection.send(JSON.stringify({ type: 'welcome', playerId: String(guest) }));
    return { receive: (message) => this.heard.push([guest, message]), leave: () => this.guests.delete(guest) };
  };

  close = async (): Promise<void> => {
    this.isClosed = true;
  };
}

class Client {
  readonly received: ServerMessage[] = [];
  private readonly seat;

  constructor(lobby: Lobby) {
    this.seat = lobby.enter({ send: (data) => this.received.push(decodeServerMessage(data as string)) });
  }

  say(message: ClientMessage): this {
    this.seat.receive(message);
    return this;
  }

  hangUp(): void {
    this.seat.leave();
  }

  last<Type extends ServerMessage['type']>(type: Type): Extract<ServerMessage, { type: Type }> | undefined {
    return this.received.findLast((message): message is Extract<ServerMessage, { type: Type }> => message.type === type);
  }

  /** The list as this client sees it at the moment. */
  get rooms(): readonly RoomSummary[] {
    return this.last('rooms')!.rooms;
  }

  get code(): string {
    return this.last('entered')!.code;
  }
}

const createLobby = (tuning: Partial<LobbyTuning> = {}) => {
  const opened: FakeRoom[] = [];
  const openRoom = (settings: RoomSettings, events: RoomEvents): FakeRoom => {
    const room = new FakeRoom(settings, events);
    opened.push(room);
    return room;
  };
  const lobby = new Lobby(openRoom, { maxRooms: 4, emptyRoomLifetime: 30, ...tuning });
  const arrive = (): Client => new Client(lobby);
  const open = (name: string, rules: Partial<RoomSettings> = {}): Client =>
    arrive().say({ type: 'open', settings: roomSettings({ ...rules, name }) });
  return { lobby, opened, arrive, open };
};

test('whoever opens a room is in it, and everybody else can see and join it', () => {
  const { arrive, opened } = createLobby();
  const guest = arrive();
  expect(guest.rooms).toEqual([]);
  const host = arrive().say({ type: 'open', settings: roomSettings({ name: "Ali'nin odası" }) });
  expect(host.received.map(({ type }) => type)).toEqual(['rooms', 'entered', 'welcome']);
  const settings = roomSettings({ name: "Ali'nin odası" });
  expect(opened[0]!.settings).toEqual(settings);
  expect(guest.rooms).toEqual([{ code: host.code, settings, players: 1, phase: 'lobby' }]);

  guest.say({ type: 'join', code: host.code, key: null });
  expect(guest.code).toBe(host.code);
  expect(opened).toHaveLength(1);
  expect(opened[0]!.guests.size).toBe(2);
  expect(arrive().rooms[0]).toMatchObject({ players: 2 });
});

test('every room only hears its own guests', () => {
  const { open, arrive, opened } = createLobby();
  const [ali, can] = [open('A'), open('B')];
  ali.say({ type: 'ready', isReady: true });
  can.say({ type: 'team', team: 'away' });
  arrive().say({ type: 'ready', isReady: true });
  expect(opened.map(({ heard }) => heard)).toEqual([[[1, { type: 'ready', isReady: true }]], [[1, { type: 'team', team: 'away' }]]]);
});

test('rooms with the same name stay apart', () => {
  const { open, arrive, opened } = createLobby();
  const [, second] = [open('Oda'), open('Oda')];
  arrive().say({ type: 'join', code: second!.code, key: null });
  expect(opened.map(({ guests }) => guests.size)).toEqual([1, 2]);
});

test('a full room takes nobody else until somebody leaves', () => {
  const { open, arrive, opened } = createLobby();
  const host = open('Oda', { playersPerTeam: 1 });
  const guest = arrive().say({ type: 'join', code: host.code, key: null });
  const late = arrive().say({ type: 'join', code: host.code, key: null });
  expect(late.last('refused')).toMatchObject({ reason: 'full' });
  expect(opened[0]!.guests.size).toBe(2);
  guest.say({ type: 'leave' });
  expect(late.rooms[0]).toMatchObject({ players: 1 });
  late.say({ type: 'join', code: host.code, key: null });
  expect(late.code).toBe(host.code);
});

test('who leaves a room is back in the lobby and can go into another one', () => {
  const { open, opened } = createLobby();
  const [ali, can] = [open('A'), open('B')];
  ali.say({ type: 'leave' }).say({ type: 'leave' });
  expect(ali.rooms.map(({ settings, players }) => [settings.name, players])).toEqual([
    ['A', 0],
    ['B', 1],
  ]);
  ali.say({ type: 'join', code: can.code, key: null });
  expect(opened.map(({ guests }) => guests.size)).toEqual([0, 2]);
});

test('nobody is in two rooms at once', () => {
  const { open, opened } = createLobby();
  const [ali, can] = [open('A'), open('B')];
  ali.say({ type: 'join', code: can.code, key: null }).say({ type: 'open', settings: roomSettings({ name: 'C' }) });
  expect(opened.map(({ guests }) => guests.size)).toEqual([1, 1]);
});

test('the list tells where a match is running and what the host has changed', () => {
  const { open, arrive, opened } = createLobby();
  open('Oda');
  const guest = arrive();
  opened[0]!.events.onStatus({ phase: 'playing', settings: roomSettings() });
  expect(guest.rooms[0]).toMatchObject({ phase: 'playing' });
  const settings = roomSettings({ name: 'Yeni ad', playersPerTeam: 1 });
  opened[0]!.events.onStatus({ phase: 'lobby', settings });
  expect(guest.rooms[0]).toMatchObject({ phase: 'lobby', settings });
  // The room has as many places as its host wants.
  guest.say({ type: 'join', code: guest.rooms[0]!.code, key: null });
  const late = arrive();
  late.say({ type: 'join', code: late.rooms[0]!.code, key: null });
  expect(late.last('refused')).toMatchObject({ reason: 'full' });
});

test('only the one who has opened a room gets its key and is its owner again with it', () => {
  const { open, arrive, opened } = createLobby();
  const host = open('Oda');
  const { code, key } = host.last('entered')!;
  expect(key).toEqual(expect.any(String));
  const guest = arrive().say({ type: 'join', code, key: null });
  const cheat = arrive().say({ type: 'join', code, key: 'guessed' });
  expect([guest, cheat].map((client) => client.last('entered')!.key)).toEqual([null, null]);
  host.hangUp();
  const again = arrive().say({ type: 'join', code, key });
  expect(again.last('entered')!.key).toBe(key);
  expect(opened[0]!.owners).toEqual([1, 4]);
  expect(open('B').last('entered')!.key).not.toBe(key);
});

test('whoever is kicked is back in the lobby and cannot return to that room', () => {
  const { open, arrive, opened } = createLobby();
  const [host, other] = [open('A'), open('B')];
  const guest = arrive().say({ type: 'join', code: host.code, key: null });
  opened[0]!.guests.get(2)!.dismiss('kicked');
  expect(guest.last('refused')).toMatchObject({ reason: 'kicked' });
  expect(guest.rooms.map(({ players }) => players)).toEqual([1, 1]);
  expect(opened[0]!.guests.size).toBe(1);

  guest.say({ type: 'join', code: host.code, key: null });
  expect(opened[0]!.guests.size).toBe(1);
  expect(guest.received.filter(({ type }) => type === 'refused')).toHaveLength(2);
  guest.say({ type: 'join', code: other.code, key: null });
  expect(opened[1]!.guests.size).toBe(2);
});

test('whoever finds the room full after all can try again', () => {
  const { open, arrive, opened } = createLobby();
  const { code } = open('A');
  const guest = arrive().say({ type: 'join', code, key: null });
  opened[0]!.guests.get(2)!.dismiss('full');
  expect(guest.last('refused')).toMatchObject({ reason: 'full' });
  guest.say({ type: 'join', code, key: null });
  expect(opened[0]!.guests.size).toBe(2);
});

test('players in a room are not bothered with the list', () => {
  const { open } = createLobby();
  const host = open('A');
  const { length } = host.received;
  open('B');
  expect(host.received).toHaveLength(length);
});

test('an empty room waits for somebody to come back', () => {
  const { open, arrive, opened } = createLobby();
  const host = open('Oda');
  const { code } = host;
  host.hangUp();
  const again = arrive();
  expect(again.rooms).toMatchObject([{ code, players: 0 }]);
  vi.advanceTimersByTime(29_000);
  again.say({ type: 'join', code, key: null });
  expect(again.code).toBe(code);
  vi.advanceTimersByTime(60_000);
  expect(opened[0]!.isClosed).toBe(false);

  const guest = arrive();
  again.hangUp();
  vi.advanceTimersByTime(31_000);
  expect(opened[0]!.isClosed).toBe(true);
  expect(guest.rooms).toEqual([]);
  expect(arrive().say({ type: 'join', code, key: null }).last('refused')).toMatchObject({ reason: 'closed' });
});

test('there is a limit to the rooms', () => {
  const { open, arrive, opened } = createLobby({ maxRooms: 2 });
  open('A');
  open('B').hangUp();
  const late = arrive().say({ type: 'open', settings: roomSettings({ name: 'C' }) });
  expect(late.last('refused')).toMatchObject({ reason: 'tooManyRooms' });
  vi.advanceTimersByTime(31_000);
  late.say({ type: 'open', settings: roomSettings({ name: 'C' }) });
  expect(late.last('entered')).toBeDefined();
  expect(opened).toHaveLength(3);
});

test('opening and leaving rooms again and again does not keep the server busy', () => {
  const { arrive, opened } = createLobby();
  const restless = arrive();
  for (let i = 0; i < 100; i++) restless.say({ type: 'open', settings: roomSettings({ name: 'Oda' }) }).say({ type: 'leave' });
  expect(opened).toHaveLength(4);
});

test('if a room breaks down, its players are back in the lobby and the others play on', () => {
  const { open, arrive, opened } = createLobby();
  const [ali, can] = [open('A'), open('B')];
  const guest = arrive().say({ type: 'join', code: ali.code, key: null });
  opened[0]!.events.onBreakdown();
  for (const client of [ali, guest]) {
    expect(client.last('refused')).toMatchObject({ reason: 'closed' });
    expect(client.rooms.map(({ settings }) => settings.name)).toEqual(['B']);
  }
  ali.say({ type: 'ready', isReady: true });
  expect(opened[0]!.heard).toEqual([]);
  ali.say({ type: 'join', code: can.code, key: null });
  expect(opened[1]!.guests.size).toBe(2);
  // Nothing is left that could be closed a second time.
  vi.advanceTimersByTime(60_000);
  expect(opened[0]!.isClosed).toBe(false);
});

test('the end of the server closes all rooms', async () => {
  const { lobby, open, opened } = createLobby();
  open('A');
  open('B').hangUp();
  await lobby.close();
  expect(opened.every(({ isClosed }) => isClosed)).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
