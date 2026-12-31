import type { PitchTuning } from '../../config/PitchTuning';
import type { BalanceTuning } from '../../config/RagdollTuning';
import { distance, dot, normalize, sub, vec3, type Vec3 } from '../../shared/math';
import type { FootballCharacter } from '../character/FootballCharacter';
import type { MatchRule } from './MatchRule';

/** Metres between the middles of two players who press against each other, and from a player to the boards. */
const PLAYER_DISTANCE = 0.5;
const BOARD_DISTANCE = 0.35;
/** m/s towards somebody. Anything slower is standing close, not pushing. */
const PUSH_SPEED = 1.5;
/** Two pushes with a smaller cosine than this come from opposite sides. */
const OPPOSITE = -0.6;

/** Somebody who is stuck between two players, or between a player and the boards, goes down after a moment. */
export class SqueezeRule implements MatchRule {
  private readonly squeezedFor = new WeakMap<FootballCharacter, number>();

  constructor(
    private readonly tuning: BalanceTuning,
    private readonly pitch: PitchTuning,
  ) {}

  apply(players: readonly FootballCharacter[], dt: number): void {
    for (const player of players) {
      const pushes = player.isControllable ? [...this.pushesOf(players, player), ...this.boardsAt(player.position)] : [];
      const isSqueezed = pushes.some((push, index) => pushes.slice(index + 1).some((other) => dot(push, other) < OPPOSITE));
      const time = isSqueezed ? (this.squeezedFor.get(player) ?? 0) + dt : 0;
      this.squeezedFor.set(player, time);
      if (time > this.tuning.squeezeTime) player.shake(1);
    }
  }

  private pushesOf(players: readonly FootballCharacter[], player: FootballCharacter): Vec3[] {
    return players
      .filter((other) => other !== player && distance(other.position, player.position) < PLAYER_DISTANCE)
      .map((other) => ({ course: other.course, direction: normalize(sub(player.position, other.position)) }))
      .filter(({ course, direction }) => dot(course, direction) > PUSH_SPEED)
      .map(({ direction }) => direction);
  }

  /** The boards push back towards the pitch. */
  private boardsAt({ x, z }: Vec3): Vec3[] {
    const { width, length, margin } = this.pitch;
    const isAt = (position: number, size: number): boolean => size / 2 + margin - Math.abs(position) < BOARD_DISTANCE;
    return [
      ...(isAt(x, width) ? [vec3(-Math.sign(x), 0, 0)] : []),
      ...(isAt(z, length) ? [vec3(0, 0, -Math.sign(z))] : []),
    ];
  }
}
