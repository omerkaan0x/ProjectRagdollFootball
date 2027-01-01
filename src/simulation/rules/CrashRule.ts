import type { BalanceTuning } from '../../config/RagdollTuning';
import { distance, dot, length, normalize, scale, sub, type Vec3 } from '../../shared/math';
import type { FootballCharacter } from '../character/FootballCharacter';
import type { MatchRule } from './MatchRule';

/** Metres between the middles of two players whose bodies meet. */
const CRASH_DISTANCE = 0.55;
/** Metres that somebody may stand beside the line of the runner. Further out the shoulders only brush. */
const MAX_OFFSET = 0.2;

/**
 * Whoever runs straight into somebody after a long run-up goes down together with them. The bodies alone do not always show it: legs
 * and ball meet first and spread the blow over several steps, so what counts is the run up to it. A defender who is down
 * in the stance or puts a foot out stays up.
 */
export class CrashRule implements MatchRule {
  constructor(private readonly tuning: BalanceTuning) {}

  apply(players: readonly FootballCharacter[]): void {
    const upright = players.filter(({ isUpright }) => isUpright);
    for (const runner of upright.filter(({ isAtFullPace }) => isAtFullPace)) {
      upright
        .filter((other) => other !== runner && this.hasCrashed(runner, other))
        .forEach((other) => [runner, other].filter(({ isBraced }) => !isBraced).forEach((player) => player.shake(1)));
    }
  }

  private hasCrashed(runner: FootballCharacter, other: FootballCharacter): boolean {
    if (distance(runner.position, other.position) > CRASH_DISTANCE) return false;
    const run = runner.velocityBefore;
    const approach = sub(run, other.velocityBefore);
    // Running alone is not enough: two who run side by side do not meet at the speed of their run.
    const speed = Math.min(length(run), dot(approach, normalize(run)));
    return speed > this.tuning.crashSpeed && offsetFrom(runner, other, normalize(approach)) < MAX_OFFSET;
  }
}

/** How far the middle of the other player is from the line on which the runner comes towards them. */
const offsetFrom = (runner: FootballCharacter, other: FootballCharacter, direction: Vec3): number => {
  const line = sub(other.position, runner.position);
  const ahead = dot(line, direction);
  return ahead > 0 ? length(sub(line, scale(direction, ahead))) : Infinity;
};
