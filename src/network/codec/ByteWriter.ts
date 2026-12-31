/** Far more than the largest message needs. */
const CAPACITY = 4096;

/** Writes numbers one after another. The counterpart of `ByteReader`. */
export class ByteWriter {
  private readonly bytes = new Uint8Array(CAPACITY);
  private readonly view = new DataView(this.bytes.buffer);
  private length = 0;

  uint8(value: number): void {
    this.view.setUint8(this.length, value);
    this.length += 1;
  }

  uint16(value: number): void {
    this.view.setUint16(this.length, value);
    this.length += 2;
  }

  int16(value: number): void {
    this.view.setInt16(this.length, value);
    this.length += 2;
  }

  uint32(value: number): void {
    this.view.setUint32(this.length, value);
    this.length += 4;
  }

  /** Up to 255 characters of plain ASCII. */
  text(value: string): void {
    this.uint8(value.length);
    for (let i = 0; i < value.length; i++) this.uint8(value.charCodeAt(i));
  }

  finish(): Uint8Array<ArrayBuffer> {
    return this.bytes.slice(0, this.length);
  }
}
