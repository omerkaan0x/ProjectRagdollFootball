/** Reads what a `ByteWriter` has written, in the same order. */
export class ByteReader {
  private readonly view: DataView;
  private offset = 0;

  constructor(bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  uint8(): number {
    return this.view.getUint8(this.skip(1));
  }

  uint16(): number {
    return this.view.getUint16(this.skip(2));
  }

  int16(): number {
    return this.view.getInt16(this.skip(2));
  }

  uint32(): number {
    return this.view.getUint32(this.skip(4));
  }

  text(): string {
    return String.fromCharCode(...Array.from({ length: this.uint8() }, () => this.uint8()));
  }

  private skip(bytes: number): number {
    const start = this.offset;
    this.offset += bytes;
    return start;
  }
}
