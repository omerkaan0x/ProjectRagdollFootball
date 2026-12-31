import { ZERO, add, sub, type Vec3 } from '../shared/math';

/**
 * A predicted value that has been corrected along the way. Old values can be read as if the corrections had
 * been there from the start, so that the same difference is never made up twice.
 */
export class Tracked {
  private corrections: Vec3 = ZERO;

  correct(offset: Vec3): void {
    this.corrections = add(this.corrections, offset);
  }

  record(value: Vec3): RecordedValue {
    return { value, corrections: this.corrections };
  }

  read({ value, corrections }: RecordedValue): Vec3 {
    return add(value, sub(this.corrections, corrections));
  }
}

export interface RecordedValue {
  readonly value: Vec3;
  readonly corrections: Vec3;
}
