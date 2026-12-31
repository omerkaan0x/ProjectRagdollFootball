import type { PitchTuning } from '../../config/PitchTuning';
import type { Vec3 } from '../../shared/math';
import type { Team } from '../Team';

export class GoalDetector {
  constructor(
    private readonly pitch: PitchTuning,
    private readonly ballRadius: number,
  ) {}

  /** The scoring team once the whole ball is over the line and inside the frame. */
  detect(ball: Vec3): Team | null {
    const { length, goal } = this.pitch;
    const overLine = Math.abs(ball.z) - length / 2 - this.ballRadius;
    const isInside =
      overLine > 0 && overLine < goal.depth && Math.abs(ball.x) < goal.width / 2 && ball.y < goal.height;
    if (!isInside) return null;
    return ball.z > 0 ? 'home' : 'away';
  }
}
