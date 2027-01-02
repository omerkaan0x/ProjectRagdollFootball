import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createPeerTuning } from '../../src/config/PeerTuning';
import type { ServiceNews, ToService, ToWindow } from '../../src/desktop/service/protocol';
import { ServiceClient, type OpenService } from '../../src/desktop/service/ServiceClient';
import { startService, type OpenPlatform } from '../../src/desktop/service/startService';
import { decodeServerMessage, encode, type ServerMessage } from '../../src/network/messages';
import { FakePeers } from '../support/FakePeers';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const pass = (seconds: number): Promise<unknown> => vi.advanceTimersByTimeAsync(seconds * 1000);
const LIST_ROOMS = createPeerTuning().searchInterval + 1;

/** The program with the window, the service and the platform of one player. Messages between the two take a moment. */
class Computer {
  readonly news: ServiceNews[] = [];
  readonly client: ServiceClient;
  readonly close = vi.fn();
  isSteamRunning = true;
  canStart = true;
  starts = 0;
  /** The platform ends, or the whole service. */
  closeSteam: () => void = () => undefined;
  crash: () => void = () => undefined;

  constructor(
    readonly peers: FakePeers,
    readonly id: string,
  ) {
    const steam = peers.add(id);
    const platform: OpenPlatform = {
      lines: steam.lines,
      lobbies: steam.lobbies,
      get friends() {
        return steam.friends;
      },
      close: this.close,
    };
    const open: OpenService = (onMessage, onEnd) => {
      this.starts++;
      let isRunning = this.canStart;
      this.crash = () => {
        isRunning = false;
        onEnd();
      };
      if (!isRunning) {
        setTimeout(onEnd);
        return { send: () => undefined, release: () => undefined };
      }
      const openPlatform = (onClosed: () => void): OpenPlatform | null => {
        this.closeSteam = onClosed;
        return this.isSteamRunning ? platform : null;
      };
      const service = startService(
        { openPlatform, firstLobby: null, build: 'same', roomWorker: new URL('file:///unused') },
        (message: ToWindow) => void setTimeout(() => isRunning && onMessage(message)),
      );
      return {
        send: (message: ToService) => void setTimeout(() => isRunning && service.receive(message)),
        release: () => void setTimeout(() => service.end()),
      };
    };
    this.client = new ServiceClient(open, (news) => this.news.push(news));
  }

  openPage() {
    const received: ServerMessage[] = [];
    const onHangUp = vi.fn();
    const visit = this.client.enter({
      onData: (data) => typeof data === 'string' && received.push(decodeServerMessage(data)),
      onHangUp,
    });
    return { ...visit, received, onHangUp };
  }
}

test('the page reaches the lobby behind the window', async () => {
  const computer = new Computer(new FakePeers(), 'Ali');
  const page = computer.openPage();
  await pass(LIST_ROOMS);
  expect(page.received.at(-1)).toEqual({ type: 'rooms', rooms: [] });
  page.send(encode({ type: 'join', code: 'ABCD', key: null }));
  page.send('no message at all');
  await pass(1);
  expect(page.received.at(-1)?.type).toBe('refused');
  expect(computer.starts).toBe(1);
});

test('a player learns who is there, and is only able to invite them from a room', async () => {
  const peers = new FakePeers();
  const computer = new Computer(peers, 'Ali');
  peers.add('Veli');
  const ask = async <Answer>(question: Promise<Answer>): Promise<Answer> => (await pass(0.1), question);
  expect(await ask(computer.client.ask('ownName'))).toBe('Ali');
  expect((await ask(computer.client.ask('friends'))).map(({ id }) => id)).toEqual(['Veli']);
  expect(await ask(computer.client.ask('invite', 'Veli'))).toBe(false);
  expect(await ask(computer.client.ask('invite', 'somebody else'))).toBe(false);
});

test('a service that cannot run keeps nobody waiting, and is started again when it is needed', async () => {
  const computer = new Computer(new FakePeers(), 'Ali');
  computer.canStart = false;
  const page = computer.openPage();
  const name = computer.client.ask('ownName');
  await pass(0.1);
  expect(page.onHangUp).toHaveBeenCalledOnce();
  expect(await name).toBe('');
  computer.canStart = true;
  const second = computer.openPage();
  await pass(0.1);
  expect(second.received.at(-1)?.type).toBe('rooms');
  computer.crash();
  expect(second.onHangUp).toHaveBeenCalledOnce();
  expect(page.onHangUp).toHaveBeenCalledOnce();
});

test('when the platform is closed the page is told, and finds it again later', async () => {
  const computer = new Computer(new FakePeers(), 'Ali');
  const page = computer.openPage();
  await pass(0.1);
  computer.isSteamRunning = false;
  computer.closeSteam();
  await pass(0.1);
  expect(page.onHangUp).toHaveBeenCalledOnce();
  expect(computer.close).toHaveBeenCalledOnce();
  const early = computer.openPage();
  await pass(0.1);
  expect(early.onHangUp).toHaveBeenCalledOnce();
  computer.isSteamRunning = true;
  const late = computer.openPage();
  await pass(0.1);
  expect(late.received.at(-1)?.type).toBe('rooms');
  expect(computer.starts).toBe(1);
});

test('a page that is late to leave does not take the line of the next one', async () => {
  const computer = new Computer(new FakePeers(), 'Ali');
  const old = computer.openPage();
  const page = computer.openPage();
  await pass(0.1);
  old.leave();
  await pass(0.1);
  page.send(encode({ type: 'join', code: 'ABCD', key: null }));
  await pass(1);
  expect(page.received.at(-1)?.type).toBe('refused');
});

test('the window closes: the platform is closed as well', async () => {
  const computer = new Computer(new FakePeers(), 'Ali');
  computer.openPage();
  await pass(0.1);
  computer.client.close();
  await pass(0.1);
  expect(computer.close).toHaveBeenCalledOnce();
});
