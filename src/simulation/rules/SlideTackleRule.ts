import type { SlideTuning } from '../../config/SlideTuning';
import { distance, horizontal, length } from '../../shared/math';
import type { FootballCharacter } from '../character/FootballCharacter';
import type { MatchRule } from './MatchRule';

const LEG_PARTS = ['footL', 'footR', 'lowerLegL', 'lowerLegR'] as const;

/** The legs of a sliding player take others off their feet. Whoever jumps over them stays up. */
export class SlideTackleRule implements MatchRule {
  constructor(private readonly tuning: SlideTuning) {}

  apply(players: readonly FootballCharacter[]): void {
    for (const slider of players) {
      const speed = length(horizontal(slider.ragdoll.part('pelvis').linearVelocity()));
      if (!slider.isSliding || speed < this.tuning.tackleSpeed) continue;
      players
        .filter((other) => other !== slider && (other.isControllable || other.isEmoting) && this.hits(slider, other))
        .forEach((other) => other.shake(1));
    }
  }

  private hits(slider: FootballCharacter, other: FootballCharacter): boolean {
    const legsOf = ({ ragdoll }: FootballCharacter) => LEG_PARTS.map((name) => ragdoll.part(name).position());
    const legs = legsOf(other);
    return legsOf(slider).some((leg) => legs.some((target) => distance(leg, target) < this.tuning.tackleReach));
  }
}
