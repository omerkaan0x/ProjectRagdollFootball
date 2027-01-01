import type { RecordedStride } from './StrideSync';
import type { RecordedValue } from './Tracked';

/** The prediction right after one command. */
export interface PredictionRecord {
  readonly sequence: number;
  readonly player: RecordedValue;
  readonly stride: RecordedStride;
  readonly isControllable: boolean;
  readonly ball: RecordedValue;
  readonly ballVelocity: RecordedValue;
  readonly ballSpin: RecordedValue;
}

/** Three seconds; no usable connection answers later than that. */
const MAX_RECORDS = 180;

/** Remembers the predictions until the server has answered. */
export class PredictionHistory {
  private records: PredictionRecord[] = [];

  add(record: PredictionRecord): void {
    this.records.push(record);
    if (this.records.length > MAX_RECORDS) this.records.shift();
  }

  /** The prediction for an acknowledged command. Everything older is forgotten. */
  recall(sequence: number): PredictionRecord | null {
    while (this.records[0] && this.records[0].sequence < sequence) this.records.shift();
    const [first] = this.records;
    return first?.sequence === sequence ? first : null;
  }

  clear(): void {
    this.records = [];
  }
}
