import type { ToWindow } from './protocol';

/**
 * How messages get from one program to the other: as JSON, in which bytes are text as well. There is a binary format, but
 * Electron and Node may have different versions of it and then cannot read each other.
 */
export type OnWire = Exclude<ToWindow, { type: 'data' }> | { type: 'data'; visit: number; text: string } | { type: 'data'; visit: number; base64: string };

export const pack = (message: ToWindow): OnWire => {
  if (message.type !== 'data') return message;
  const { type, visit, data } = message;
  if (typeof data === 'string') return { type, visit, text: data };
  return { type, visit, base64: Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64') };
};

export const unpack = (message: OnWire): ToWindow => {
  if (message.type !== 'data') return message;
  const { type, visit } = message;
  return { type, visit, data: 'text' in message ? message.text : Buffer.from(message.base64, 'base64') };
};
