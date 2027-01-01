import { clamp } from '../shared/math';

/** How far a stride had got after one command, and what had been corrected until then. */
export interface RecordedStride {
  readonly value: number;
  readonly corrections: number;
}

/**
 * Keeps the legs of both versions of the player in step. Who has a foot in the air here and on the ground there meets
 * the ball at another moment, and after a few touches the two balls lie far apart.
 */
export class StrideSync {
  private corrections = 0;
  private missing = 0;

  record(value: number): RecordedStride {
    return { value, corrections: this.corrections };
  }

  compare(server: number, { value, corrections }: RecordedStride): void {
    this.missing = shortestWay(server - value - (this.corrections - corrections));
  }

  /** The strides to go ahead (or back, if negative) at once, at most `limit`. */
  catchUp(limit: number): number {
    const step = clamp(this.missing, -limit, limit);
    this.missing -= step;
    this.corrections += step;
    return step;
  }
}

/** A stride begins again where it ends, so half a stride is the most that can be missing. */
const shortestWay = (strides: number): number => strides - Math.round(strides);
