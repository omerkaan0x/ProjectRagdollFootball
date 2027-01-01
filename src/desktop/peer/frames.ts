import { ByteReader } from '../../network/codec/ByteReader';
import { ByteWriter } from '../../network/codec/ByteWriter';

/**
 * What two computers send each other. `link` is a number that the guest makes up for every connection, so that nothing
 * that is still on its way from an older one is taken for a part of the new one.
 */
export type Frame =
  /** The guest wants to come in, and the host lets them. */
  | { readonly kind: 'hello' | 'welcome'; readonly link: number }
  | { readonly kind: 'alive' | 'bye'; readonly link: number }
  /** Messages of the game: text arrives in any case and in order. */
  | { readonly kind: 'text'; readonly link: number; readonly text: string }
  /** Snapshots: one that got lost is not missed, and `sequence` tells when one has been overtaken. */
  | { readonly kind: 'bytes'; readonly link: number; readonly sequence: number; readonly bytes: Uint8Array };

const KINDS: readonly Frame['kind'][] = ['hello', 'welcome', 'alive', 'bye', 'text', 'bytes'];
const LINK_BYTES = 5;
const SEQUENCE_BYTES = 4;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const isReliable = ({ kind }: Frame): boolean => kind !== 'bytes';

export const encodeFrame = (frame: Frame): Uint8Array => {
  const head = new ByteWriter();
  head.uint8(KINDS.indexOf(frame.kind));
  head.uint32(frame.link);
  if (frame.kind === 'bytes') head.uint32(frame.sequence);
  const start = head.finish();
  const body = frame.kind === 'text' ? encoder.encode(frame.text) : frame.kind === 'bytes' ? frame.bytes : null;
  if (!body) return start;
  const bytes = new Uint8Array(start.length + body.length);
  bytes.set(start);
  bytes.set(body, start.length);
  return bytes;
};

/** `null` for anything that `encodeFrame` has not written. */
export const decodeFrame = (bytes: Uint8Array): Frame | null => {
  const kind = KINDS[bytes[0] ?? KINDS.length];
  if (!kind || bytes.length < LINK_BYTES + (kind === 'bytes' ? SEQUENCE_BYTES : 0)) return null;
  const reader = new ByteReader(bytes);
  reader.uint8();
  const link = reader.uint32();
  if (kind === 'text') return { kind, link, text: decoder.decode(bytes.subarray(LINK_BYTES)) };
  if (kind !== 'bytes') return { kind, link };
  return { kind, link, sequence: reader.uint32(), bytes: bytes.subarray(LINK_BYTES + SEQUENCE_BYTES) };
};
