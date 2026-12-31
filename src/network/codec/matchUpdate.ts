import { ByteReader } from './ByteReader';
import { ByteWriter } from './ByteWriter';

const HEADER_BYTES = 4;

/** What one client receives: the state of the match and the last of its own commands that is part of it. */
export interface MatchUpdate {
  readonly acknowledged: number;
  readonly snapshot: Uint8Array;
}

/** The snapshot is the same for everybody, so it is encoded once and only gets a new header. */
export const encodeUpdate = ({ acknowledged, snapshot }: MatchUpdate): Uint8Array<ArrayBuffer> => {
  const header = new ByteWriter();
  header.uint32(acknowledged);
  const bytes = new Uint8Array(HEADER_BYTES + snapshot.byteLength);
  bytes.set(header.finish());
  bytes.set(snapshot, HEADER_BYTES);
  return bytes;
};

export const decodeUpdate = (bytes: Uint8Array): MatchUpdate => ({
  acknowledged: new ByteReader(bytes).uint32(),
  snapshot: bytes.subarray(HEADER_BYTES),
});
