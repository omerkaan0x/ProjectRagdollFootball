/** A pose as one number per name, for example the slope of each part of the body. */
export type KeyPose<Name extends string> = Readonly<Record<Name, number>>;

export interface TimedPose<Name extends string> {
  readonly at: number;
  readonly pose: KeyPose<Name>;
}

/** A smooth way through key poses that never stops at one of them, only at the first and the last. */
export const glide = <Name extends string>(keys: readonly TimedPose<Name>[], time: number): KeyPose<Name> => {
  const last = keys.length - 1;
  const following = keys.findIndex(({ at }) => at > time);
  if (following === 0) return keys[0]!.pose;
  if (following < 0) return keys[last]!.pose;
  const from = keys[following - 1]!;
  const to = keys[following]!;
  const span = to.at - from.at;
  const t = (time - from.at) / span;
  const rate = (index: number, name: Name): number => {
    if (index === 0 || index === last) return 0;
    const [before, after] = [keys[index - 1]!, keys[index + 1]!];
    return (after.pose[name] - before.pose[name]) / (after.at - before.at);
  };
  const names = Object.keys(from.pose) as Name[];
  return Object.fromEntries(
    names.map((name) => [
      name,
      from.pose[name] * (1 + 2 * t) * (1 - t) ** 2 +
        to.pose[name] * t ** 2 * (3 - 2 * t) +
        rate(following - 1, name) * span * t * (1 - t) ** 2 -
        rate(following, name) * span * t ** 2 * (1 - t),
    ]),
  ) as KeyPose<Name>;
};

/** Goes round and round through key poses. The first one comes again `length` after it was there. */
export const loop = <Name extends string>(
  keys: readonly TimedPose<Name>[],
  length: number,
  time: number,
): KeyPose<Name> => {
  const shifted = (key: TimedPose<Name>, by: number): TimedPose<Name> => ({ at: key.at + by, pose: key.pose });
  // Two more on each side, so that the way across the seam is as smooth as everywhere else.
  const around = [
    ...keys.slice(-2).map((key) => shifted(key, -length)),
    ...keys,
    ...keys.slice(0, 2).map((key) => shifted(key, length)),
  ];
  return glide(around, time - Math.floor(time / length) * length);
};
