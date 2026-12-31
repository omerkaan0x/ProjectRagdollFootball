import { DelayLine } from './DelayLine';
import { LagModel } from './LagModel';
import type { NetworkConditions } from './NetworkConditions';
import type { MessageData, OpenTransport } from './Transport';

/** Makes a good connection feel like a bad one, for testing. The conditions may change at any time. */
export const withLag =
  (open: OpenTransport, conditions: NetworkConditions): OpenTransport =>
  (url, { onMessage, onClose }) => {
    const incoming = new DelayLine<MessageData>(new LagModel(conditions), onMessage);
    const transport = open(url, {
      onMessage: (data) => incoming.push(data),
      onClose: (code) => {
        incoming.clear();
        outgoing.clear();
        onClose(code);
      },
    });
    const outgoing = new DelayLine<string>(new LagModel(conditions), (data) => transport.send(data));
    return {
      send: (data) => outgoing.push(data),
      close: () => {
        incoming.clear();
        outgoing.clear();
        transport.close();
      },
    };
  };
