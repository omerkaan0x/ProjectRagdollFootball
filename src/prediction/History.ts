interface Entry<Value> {
  readonly sequence: number;
  readonly value: Value;
}

/** A second and a half. No usable connection answers later than that. */
const MAX_ENTRIES = 90;

/** Remembers what was predicted for each command until the server has answered. */
export class History<Value> {
  private entries: Entry<Value>[] = [];

  add(sequence: number, value: Value): void {
    this.entries.push({ sequence, value });
    if (this.entries.length > MAX_ENTRIES) this.entries.shift();
  }

  recall(sequence: number): Value | null {
    return this.entries.find((entry) => entry.sequence === sequence)?.value ?? null;
  }

  /**
   * Whatever is corrected has to be corrected here as well, as if the prediction had been right from the start.
   * Otherwise the next answers would report the same difference again, and it would be made up several times.
   */
  rewrite(change: (value: Value, sequence: number) => Value): void {
    this.entries = this.entries.map(({ sequence, value }) => ({ sequence, value: change(value, sequence) }));
  }

  clear(): void {
    this.entries = [];
  }
}
