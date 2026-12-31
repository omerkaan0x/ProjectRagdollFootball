import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DelayLine } from '../../src/network/transport/DelayLine';
import { LagModel } from '../../src/network/transport/LagModel';
import { createNetworkConditions } from '../../src/network/transport/NetworkConditions';
import { TrafficMeter } from '../../src/network/transport/TrafficMeter';
import type { MessageData, OpenTransport, TransportEvents } from '../../src/network/transport/Transport';
import { withLag } from '../../src/network/transport/withLag';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A line whose other end is this test. */
const createLine = () => {
  const sent: string[] = [];
  let events: TransportEvents | undefined;
  const open: OpenTransport = (_url, handlers) => {
    events = handlers;
    return { send: (data) => sent.push(data), close: () => undefined };
  };
  return { open, sent, receive: (data: MessageData) => events!.onMessage(data), hangUp: () => events!.onClose(1006) };
};

const connect = (open: OpenTransport) => {
  const received: MessageData[] = [];
  const closed: number[] = [];
  const transport = open('', { onMessage: (data) => received.push(data), onClose: (code) => closed.push(code) });
  return { transport, received, closed };
};

test('half of the ping passes in each direction', () => {
  const line = createLine();
  const { transport, received } = connect(withLag(line.open, { ping: 100, jitter: 0, loss: 0 }));
  transport.send('up');
  line.receive('down');
  vi.advanceTimersByTime(45);
  expect([line.sent, received]).toEqual([[], []]);
  vi.advanceTimersByTime(10);
  expect([line.sent, received]).toEqual([['up'], ['down']]);
});

test('without imitated conditions messages pass at once', () => {
  const line = createLine();
  const { transport, received } = connect(withLag(line.open, createNetworkConditions()));
  transport.send('up');
  line.receive('down');
  expect([line.sent, received]).toEqual([['up'], ['down']]);
});

test('messages stay in order, also when the conditions improve in between', () => {
  const conditions = { ping: 200, jitter: 80, loss: 20 };
  const received: number[] = [];
  const line = new DelayLine<number>(new LagModel(conditions), (message) => received.push(message));
  for (let i = 0; i < 200; i++) {
    if (i === 150) Object.assign(conditions, createNetworkConditions());
    line.push(i);
    vi.advanceTimersByTime(7);
  }
  vi.advanceTimersByTime(2000);
  expect(received).toEqual(Array.from({ length: 200 }, (_, index) => index));
});

test('a lost message holds up the ones behind it', () => {
  const random = [0, 0, 0.99, 0, 0.99, 0];
  const lag = new LagModel({ ping: 100, jitter: 0, loss: 50 }, () => random.shift()!);
  const lost = lag.arrivalOf(1);
  expect(lost).toBeCloseTo(1.25);
  expect(lag.arrivalOf(1.03)).toBe(lost);
  expect(lag.arrivalOf(1.3)).toBeCloseTo(1.35);
});

test('nothing arrives any more after the line is closed', () => {
  const line = createLine();
  const { transport, received, closed } = connect(withLag(line.open, { ping: 100, jitter: 0, loss: 0 }));
  line.receive('late');
  transport.send('late');
  line.hangUp();
  vi.advanceTimersByTime(500);
  expect({ received, sent: line.sent, closed }).toEqual({ received: [], sent: [], closed: [1006] });
});

test('the traffic meter counts text and bytes in both directions', () => {
  const line = createLine();
  const meter = new TrafficMeter();
  const { transport } = connect(meter.attachTo(line.open));
  transport.send('x'.repeat(512));
  line.receive('x'.repeat(1024));
  line.receive(new ArrayBuffer(1024));
  expect(meter.take()).toEqual({ received: 2, sent: 0.5 });
  expect(meter.take()).toEqual({ received: 0, sent: 0 });
});
