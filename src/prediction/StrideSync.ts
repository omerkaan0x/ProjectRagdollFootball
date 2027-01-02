import { clamp } from '../shared/math';

/**
 * Keeps the legs of both versions of the player in step. Who has a foot in the air here and on the ground there meets
 * the ball at another moment, and after a few touches the two balls lie far apart.
 */
export class StrideSync {
  private missing = 0;

  /** Two strides that belong to the same command. */
  compare(server: number, predicted: number): void {
    this.missing = shortestWay(server - predicted);
  }

  /** The strides to go ahead (or back, if negative) at once, at most `limit`. */
  catchUp(limit: number): number {
    const step = clamp(this.missing, -limit, limit);
    this.missing -= step;
    return step;
  }
}

/** A stride begins again where it ends, so half a stride is the most that can be missing. */
const shortestWay = (strides: number): number => strides - Math.round(strides);
