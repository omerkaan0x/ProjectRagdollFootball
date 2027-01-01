import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createPeerTuning } from '../../src/config/PeerTuning';
import { PeerLobby } from '../../src/desktop/rooms/PeerLobby';
import { decodeServerMessage, type ClientMessage, type RefusalReason, type RoomMessage, type ServerMessage } from '../../src/network/messages';
import type { RoomSettings } from '../../src/room/RoomSettings';
import { Lobby } from '../../src/server/lobby/Lobby';
import type { RoomEvents, RunningRoom } from '../../src/server/lobby/RunningRoom';
import type { RoomGuest } from '../../src/server/PlayerConnection';
import { FakePeers, type FakeComputer } from '../support/FakePeers';
import { roomSettings } from '../support/roomSettings';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const tuning = createPeerTuning();
const pass = (seconds: number): Promise<unknown> => vi.advanceTimersByTimeAsync(seconds * 1000);

/** A room without a match, in which everybody can be heard and talked to. */
class FakeRoom implements RunningRoom {
  readonly heard: [guest: number, message: RoomMessage][] = [];
  readonly guests = new Map<number, RoomGuest>();
  isClosed = false;
  private joined = 0;

  constructor(readonly events: RoomEvents) {}

  join: RunningRoom['join'] = (connection) => {
    const guest = ++this.joined;
    this.guests.set(guest, connection);
    connection.send(JSON.stringify({ type: 'welcome', playerId: String(guest) }));
    return { receive: (message) => this.heard.push([guest, message]), leave: () => this.guests.delete(guest) };
  };

  close = async (): Promise<void> => void (this.isClosed = true);
}

/** One player with the exe: the page on one side, the friends on the other. */
class Player {
  readonly received: (ServerMessage | Uint8Array)[] = [];
  readonly invitations: string[] = [];
  readonly rooms: FakeRoom[] = [];
  readonly onPageMissing = vi.fn();
  readonly lobby: PeerLobby;
  private seat: ReturnType<PeerLobby['enter']> | null = null;

  constructor(
    readonly computer: FakeComputer,
    build = 'same',
  ) {
    const openRoom = (_settings: RoomSettings, events: RoomEvents): FakeRoom => {
      const room = new FakeRoom(events);
      this.rooms.push(room);
      return room;
    };
    this.lobby = new PeerLobby(
      { platform: computer, openHost: () => new Lobby(openRoom, { maxRooms: 1, emptyRoomLifetime: 30 }), build, tuning },
      { onInvitation: (code) => this.invitations.push(code), onPageMissing: this.onPageMissing },
    );
  }

  openPage(): this {
    this.seat = this.lobby.enter({
      send: (data) => this.received.push(typeof data === 'string' ? decodeServerMessage(data) : data),
    });
    return this;
  }

  closePage(): void {
    this.seat?.leave();
  }

  say(message: ClientMessage): this {
    this.seat!.receive(message);
    return this;
  }

  openRoom(settings: Partial<RoomSettings> = {}): this {
    return this.say({ type: 'open', settings: roomSettings(settings) });
  }

  join(code: string): this {
    return this.say({ type: 'join', code, key: null });
  }

  last<Type extends ServerMessage['type']>(type: Type): Extract<ServerMessage, { type: Type }> | undefined {
    return this.received.findLast(
      (message): message is Extract<ServerMessage, { type: Type }> => 'type' in message && message.type === type,
    );
  }

  get codes(): readonly string[] {
    return this.last('rooms')!.rooms.map(({ code }) => code);
  }

  get refusal(): RefusalReason | undefined {
    return this.last('refused')?.reason;
  }
}

const meet = async (...builds: readonly string[]) => {
  const peers = new FakePeers();
  const [host, guest, other] = ['Ali', 'Veli', 'Can'].map((name, i) => new Player(peers.add(name), builds[i]).openPage()) as [Player, Player, Player];
  host.openRoom({ name: 'Ev' });
  await pass(tuning.searchInterval + 1);
  const { code } = host.last('entered')!;
  return { peers, host, guest, other, code, room: host.rooms[0]! };
};

const meetInRoom = async () => {
  const meeting = await meet();
  meeting.guest.join(meeting.code);
  await pass(1);
  expect(meeting.guest.last('entered')?.code).toBe(meeting.code);
  return meeting;
};

test('friends see the room as soon as it is open, and how it is doing', async () => {
  const { host, guest, other, code, room } = await meet();
  expect(guest.last('rooms')!.rooms).toEqual([{ code, players: 1, phase: 'lobby', settings: roomSettings({ name: 'Ev' }) }]);
  expect(host.last('rooms')!.rooms).toEqual([]);
  guest.join(code);
  await pass(1);
  expect(other.last('rooms')!.rooms[0]!.players).toBe(2);
  room.events.onStatus({ phase: 'playing', settings: roomSettings({ name: 'Ev' }) });
  await pass(1);
  expect(other.last('rooms')!.rooms[0]!.phase).toBe('playing');
});

test('a guest talks to the room on the computer of the host', async () => {
  const { guest, room } = await meetInRoom();
  expect(guest.last('welcome')?.playerId).toBe('2');
  guest.say({ type: 'ready', isReady: true });
  await pass(1);
  expect(room.heard).toEqual([[2, { type: 'ready', isReady: true }]]);
  room.guests.get(2)!.send(new Uint8Array([1, 2, 3]));
  await pass(1);
  expect(guest.received.at(-1)).toEqual(new Uint8Array([1, 2, 3]));
});

test('lost snapshots do not hold anything up', async () => {
  const { peers, guest, room } = await meetInRoom();
  const connection = room.guests.get(2)!;
  peers.isLossy = true;
  connection.send(new Uint8Array([1]));
  connection.send(JSON.stringify({ type: 'pong', sentAt: 5 }));
  await pass(1);
  expect(guest.received.at(-1)).toEqual({ type: 'pong', sentAt: 5 });
  peers.isLossy = false;
  connection.send(new Uint8Array([2]));
  await pass(1);
  expect(guest.received.at(-1)).toEqual(new Uint8Array([2]));
});

test('the room closes for everybody when the host leaves, and nothing of it is left', async () => {
  const { peers, host, guest, room } = await meetInRoom();
  host.say({ type: 'leave' });
  await pass(tuning.searchInterval + 1);
  expect(guest.refusal).toBe('closed');
  expect(guest.codes).toEqual([]);
  expect(room.isClosed).toBe(true);
  expect(peers.lobbies.size).toBe(0);
  // Both can go on with something else.
  guest.openRoom();
  await pass(tuning.searchInterval + 1);
  expect(host.codes).toEqual([guest.last('entered')!.code]);
});

test('a guest who leaves is gone for the others and can come back', async () => {
  const { guest, room, code } = await meetInRoom();
  guest.say({ type: 'leave' });
  await pass(1);
  expect([...room.guests.keys()]).toEqual([1]);
  expect(guest.codes).toEqual([code]);
  guest.join(code);
  await pass(1);
  expect([...room.guests.keys()]).toEqual([1, 3]);
});

test('who closes the page or whose program breaks down has left', async () => {
  const { guest, other, room, code } = await meetInRoom();
  other.join(code);
  await pass(1);
  expect(room.guests.size).toBe(3);
  guest.closePage();
  other.computer.crash();
  await pass(1);
  expect([...room.guests.keys()]).toEqual([1]);
});

test('the guests notice when the program of the host breaks down', async () => {
  const { host, guest } = await meetInRoom();
  host.computer.crash();
  await pass(1);
  expect(guest.refusal).toBe('closed');
});

test('both sides notice when nothing arrives any more', async () => {
  const { peers, guest, room } = await meetInRoom();
  await pass(tuning.silenceLimit * 3);
  // Nobody has said anything for a long time, but the line is fine.
  expect(guest.refusal).toBeUndefined();
  expect(room.guests.size).toBe(2);
  peers.offline.add('Veli');
  await pass(tuning.silenceLimit + tuning.aliveInterval + 1);
  expect(guest.refusal).toBe('lost');
  expect(room.guests.size).toBe(1);
});

test('a line that Steam gives up ends at once', async () => {
  const { guest, host, room } = await meetInRoom();
  guest.computer.breakLine('Ali');
  host.computer.breakLine('Veli');
  expect(guest.refusal).toBe('lost');
  expect(room.guests.size).toBe(1);
});

test('a host who cannot be reached is given up after a while', async () => {
  const { peers, guest, code } = await meet();
  peers.offline.add('Ali');
  guest.join(code);
  await pass(tuning.connectLimit - 2);
  expect(guest.refusal).toBeUndefined();
  await pass(4);
  expect(guest.refusal).toBe('unreachable');
});

test('who was thrown out does not get in again', async () => {
  const { guest, room, code } = await meetInRoom();
  room.guests.get(2)!.dismiss('kicked');
  await pass(1);
  expect(guest.refusal).toBe('kicked');
  expect(room.guests.size).toBe(1);
  guest.received.length = 0;
  guest.join(code);
  await pass(1);
  expect(guest.refusal).toBe('kicked');
  expect(room.guests.size).toBe(1);
});

test('only who is in the lobby of the room is listened to', async () => {
  const { other, room } = await meet();
  const hello = new Uint8Array([0, 0, 0, 0, 7]);
  other.computer.lines.send('Ali', hello, true);
  await pass(1);
  expect(room.guests.size).toBe(1);
});

test('a page that is loaded anew starts over, no matter when the old one is noticed to be gone', async () => {
  const { guest, room, code } = await meetInRoom();
  const closeOldPage = guest.closePage.bind({ seat: guest['seat'] });
  guest.openPage();
  closeOldPage();
  await pass(1);
  expect(room.guests.size).toBe(1);
  guest.join(code);
  await pass(1);
  expect(room.guests.size).toBe(2);
});

test('two versions of the game do not play together', async () => {
  const { guest, room, code } = await meet('new', 'old');
  guest.join(code);
  await pass(1);
  expect(guest.refusal).toBe('otherVersion');
  expect(room.guests.size).toBe(1);
});

test('lobbies of other games and broken descriptions are no rooms', async () => {
  const { peers, guest, code } = await meet();
  peers.lobbies.set('foreign', { members: ['Can'], description: { game: 'spacewar', room: '{}' } });
  peers.lobbies.set('broken', { members: ['Can'], description: { game: 'ragdoll-football', room: '{"code":1' } });
  const room = { code: 'AAAA', players: -1, phase: 'lobby', settings: roomSettings() };
  peers.lobbies.set('wrong', { members: ['Can'], description: { game: 'ragdoll-football', room: JSON.stringify(room) } });
  await pass(tuning.searchInterval + 1);
  expect(guest.codes).toEqual([code]);
});

test('an invitation is proposed to a player without a room', async () => {
  const { host, guest, code } = await meet();
  expect(guest.lobby.invite('Ali')).toBe(false);
  expect(host.lobby.invite('Veli')).toBe(true);
  await pass(1);
  expect(guest.invitations).toEqual([code]);
});

test('an invitation does not take a player out of their room, unless they have accepted it in Steam', async () => {
  const { peers, host, guest, code } = await meet();
  guest.openRoom();
  await pass(1);
  host.lobby.invite('Veli');
  await pass(1);
  expect(guest.invitations).toEqual([]);
  expect(guest.rooms[0]!.isClosed).toBe(false);
  const lobby = [...peers.lobbies.keys()][0]!;
  guest.computer.friendEvents.tell(({ onFollow }) => onFollow(lobby));
  await pass(1);
  expect(guest.rooms[0]!.isClosed).toBe(true);
  expect(guest.invitations).toEqual([code]);
  expect(guest.onPageMissing).not.toHaveBeenCalled();
});

test('who accepts an invitation while practising gets the page for it first', async () => {
  const { peers, guest, code } = await meet();
  guest.closePage();
  const lobby = [...peers.lobbies.keys()][0]!;
  guest.computer.friendEvents.tell(({ onFollow }) => onFollow(lobby));
  expect(guest.onPageMissing).toHaveBeenCalledOnce();
  await pass(30);
  expect(guest.invitations).toEqual([]);
  guest.openPage();
  await pass(1);
  expect(guest.invitations).toEqual([code]);
});

test('without Steam nobody waits for friends in vain', async () => {
  const peers = new FakePeers();
  const computer = peers.add('Ali');
  computer.canOpenLobbies = false;
  const host = new Player(computer).openPage().openRoom();
  await pass(1);
  expect(host.refusal).toBe('offline');
  expect(host.rooms[0]!.isClosed).toBe(true);
});

test('who leaves before Steam has answered leaves no lobby behind', async () => {
  const { peers, host, guest, code } = await meet();
  guest.join(code).say({ type: 'leave' });
  host.say({ type: 'leave' }).openRoom().say({ type: 'leave' });
  await pass(1);
  expect(peers.lobbies.size).toBe(0);
});
