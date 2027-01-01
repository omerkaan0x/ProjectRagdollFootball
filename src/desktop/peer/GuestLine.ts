import type { PeerTuning } from '../../config/PeerTuning';
import type { PeerId, PeerLines } from '../platform/Platform';
import { decodeFrame, encodeFrame, isReliable, type Frame } from './frames';

/** `closed`: the host has hung up. `lost`: the connection has failed. `unreachable`: there never was one. */
export type LineEnd = 'closed' | 'lost' | 'unreachable';

export interface GuestLineEvents {
  readonly onOpen: () => void;
  readonly onMessage: (data: string | Uint8Array) => void;
  /** Nothing comes after it. */
  readonly onEnd: (end: LineEnd) => void;
}

const LINKS = 2 ** 32;

const seconds = (): number => performance.now() / 1000;

/** The guest's end of the connection to the computer that hosts the room. */
export class GuestLine {
  private readonly link = Math.floor(Math.random() * LINKS);
  private readonly stopListening: () => void;
  private readonly timers: readonly ReturnType<typeof setInterval>[];
  private readonly startedAt = seconds();
  private heardAt = seconds();
  private lastSequence = -1;
  private isOpen = false;

  constructor(
    private readonly lines: PeerLines,
    private readonly host: PeerId,
    private readonly tuning: PeerTuning,
    private readonly events: GuestLineEvents,
  ) {
    this.stopListening = lines.listen({
      // Only the host is called, never the guest.
      onKnock: () => undefined,
      onMessage: (peer, bytes) => peer === host && this.receive(decodeFrame(bytes)),
      onBreak: (peer) => peer === host && this.isOpen && this.end('lost'),
    });
    this.timers = [
      setInterval(() => this.knock(), tuning.helloInterval * 1000),
      setInterval(() => this.isOpen && this.post({ kind: 'alive', link: this.link }), tuning.aliveInterval * 1000),
    ];
    this.post({ kind: 'hello', link: this.link });
  }

  /** Only after `onOpen`. */
  send(text: string): void {
    this.post({ kind: 'text', link: this.link, text });
  }

  /** Without calling `onEnd`. */
  hangUp(): void {
    this.post({ kind: 'bye', link: this.link });
    this.stop();
  }

  /** The host may not have known yet that this player is allowed to come in. Also notices when nobody answers. */
  private knock(): void {
    const now = seconds();
    if (this.isOpen) {
      if (now - this.heardAt > this.tuning.silenceLimit) this.end('lost');
    } else if (now - this.startedAt > this.tuning.connectLimit) this.end('unreachable');
    else this.post({ kind: 'hello', link: this.link });
  }

  private receive(frame: Frame | null): void {
    if (frame?.link !== this.link) return;
    this.heardAt = seconds();
    switch (frame.kind) {
      case 'welcome':
        if (this.isOpen) return;
        this.isOpen = true;
        this.events.onOpen();
        return;
      case 'text':
        this.events.onMessage(frame.text);
        return;
      case 'bytes':
        if (frame.sequence <= this.lastSequence) return;
        this.lastSequence = frame.sequence;
        this.events.onMessage(frame.bytes);
        return;
      case 'bye':
        this.end('closed');
    }
  }

  private end(end: LineEnd): void {
    this.stop();
    this.events.onEnd(end);
  }

  private stop(): void {
    this.stopListening();
    this.timers.forEach((timer) => clearInterval(timer));
  }

  private post(frame: Frame): void {
    this.lines.send(this.host, encodeFrame(frame), isReliable(frame));
  }
}
