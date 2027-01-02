import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { ServiceClient } from '../../src/desktop/service/ServiceClient';
import { spawnService } from '../../src/desktop/service/spawnService';

const program = resolve('tests/support/echoService.ts');

test('texts and bytes get to the other program and back', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const received: (string | Uint8Array)[] = [];
  const client = new ServiceClient(spawnService({ node: process.execPath, program, args: [] }), () => undefined);
  const onHangUp = vi.fn();
  client.enter({ onData: (data) => received.push(data), onHangUp }).send('Çağrı');
  // The first message is that the page has come.
  await vi.waitFor(() => expect(received).toHaveLength(4), 5000);
  expect(received[2]).toBe('Çağrı');
  expect([...(received[3] as Uint8Array)]).toEqual([1, 2, 255]);
  client.close();
  await vi.waitFor(() => expect(onHangUp).toHaveBeenCalledOnce(), 5000);
});

test('a program that Windows does not let run is like one that has ended', async () => {
  const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  // Not a program at all.
  const client = new ServiceClient(spawnService({ node: resolve('package.json'), program, args: [] }), () => undefined);
  const onHangUp = vi.fn();
  client.enter({ onData: () => undefined, onHangUp });
  await vi.waitFor(() => expect(onHangUp).toHaveBeenCalledOnce(), 5000);
  expect(report).toHaveBeenCalled();
});
