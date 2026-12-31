export type MessageData = string | ArrayBuffer;

export interface TransportEvents {
  readonly onMessage: (data: MessageData) => void;
  readonly onClose: (code: number) => void;
}

/** An open line to the server that keeps messages in order. */
export interface Transport {
  /** Messages are lost while the line is not open. */
  send(data: string): void;
  /** Hangs up without calling `onClose`. */
  close(): void;
}

export type OpenTransport = (url: string, events: TransportEvents) => Transport;
