import type { MessageData, OpenTransport } from './Transport';

/** Counts what arrives and leaves. */
export class TrafficMeter {
  private received = 0;
  private sent = 0;

  readonly attachTo =
    (open: OpenTransport): OpenTransport =>
    (url, { onMessage, onClose }) => {
      const transport = open(url, {
        onMessage: (data) => {
          this.received += sizeOf(data);
          onMessage(data);
        },
        onClose,
      });
      return {
        send: (data) => {
          this.sent += sizeOf(data);
          transport.send(data);
        },
        close: () => transport.close(),
      };
    };

  /** Kilobytes since the last call. */
  take(): { readonly received: number; readonly sent: number } {
    const traffic = { received: this.received / 1024, sent: this.sent / 1024 };
    this.received = this.sent = 0;
    return traffic;
  }
}

/** Our text messages are nearly always plain ASCII, one byte per character. */
const sizeOf = (data: MessageData): number => (typeof data === 'string' ? data.length : data.byteLength);
