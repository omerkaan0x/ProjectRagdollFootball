import { smoothstep } from '../../../../shared/math';

/** 1 between `from` and `to`, with a soft start before and a soft end after it. All in seconds. */
export const during = (time: number, from: number, to: number, fadeIn: number, fadeOut: number): number =>
  smoothstep(from - fadeIn, from, time) * (1 - smoothstep(to, to + fadeOut, time));
