import type { PossessionTuning } from '../../config/PossessionTuning';
import { distance, horizontal } from '../../shared/math';
import type { FootballCharacter } from '../character/FootballCharacter';
import type { RigidBody } from '../physics/RigidBody';
import type { MatchRule } from './MatchRule';

const LEG_PARTS = ['footL', 'footR', 'lowerLegL', 'lowerLegR'] as const;

/**
 * Whoever plays a free ball first has it. From then on the feet of all others leave it alone, and they have to win it
 * with a tackle or knock it away with a slide. Without this, two players who stand close would take it off each other with every step.
 */
export class PossessionRule implements MatchRule {
  private owner: FootballCharacter | null = null;
  /** How often everybody had played the ball up to the last tick. */
  private readonly contacts = new WeakMap<FootballCharacter, number>();

  constructor(
    private readonly tuning: PossessionTuning,
    private readonly ball: RigidBody,
  ) {}

  /** `null` while the ball belongs to nobody. */
  get ownerId(): string | null {
    return this.owner?.id ?? null;
  }

  apply(players: readonly FootballCharacter[]): void {
    const player = this.findPlayerOfBall(players);
    if (player) this.owner = player.hasJustSentBallAway ? null : player;
    if (this.owner && !this.keepsBall(this.owner, players)) this.owner = null;
    players.forEach((other) => other.leaveBall(this.owner !== null && this.owner !== other));
  }

  /** Whoever has just touched, struck or won the ball. A tackle beats the touch that it has interrupted. */
  private findPlayerOfBall(players: readonly FootballCharacter[]): FootballCharacter | undefined {
    const touching = players.filter((player) => player.ballContacts > (this.contacts.get(player) ?? 0));
    players.forEach((player) => this.contacts.set(player, player.ballContacts));
    return touching.find(({ hasJustWonBall }) => hasJustWonBall) ?? touching.at(-1);
  }

  /** Somebody who falls, slides or lets the ball roll too far away has lost it. */
  private keepsBall(owner: FootballCharacter, players: readonly FootballCharacter[]): boolean {
    if (!players.includes(owner) || !owner.isControllable) return false;
    if (players.some((other) => other !== owner && this.hasKnockedAway(other))) return false;
    return distance(owner.position, horizontal(this.ball.position())) < this.tuning.range;
  }

  private hasKnockedAway({ isSliding, ragdoll }: FootballCharacter): boolean {
    const ball = this.ball.position();
    return isSliding && LEG_PARTS.some((name) => distance(ragdoll.part(name).position(), ball) < this.tuning.slideReach);
  }
}
