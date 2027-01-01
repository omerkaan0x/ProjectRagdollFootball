import type { JumpTuning } from '../../../../config/JumpTuning';
import type { KickTuning } from '../../../../config/KickTuning';
import { degrees, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { StrikeKind } from '../Strike';
import type {
  StrikeFit,
  StrikeLaunch,
  StrikeMoment,
  StrikeStance,
  StrikeTechnique,
  StrikingSpot,
} from '../StrikeTechnique';

/** Metres from the pelvis up to the forehead. */
const FOREHEAD = 0.77;
/** How much lower and higher than the forehead the ball may come without a jump. */
const DUCK = 0.35;
const STRETCH = 0.2;
const MAX_TURN_LEFT = degrees(70);
const MAX_SIDE = 0.4;
/** Metres in front of the pelvis where the forehead has the most force. */
const BEST_DEPTH = 0.26;

/** With the forehead: standing for a ball at head height, with a jump for a higher one. */
export class Header implements StrikeTechnique {
  readonly name = 'header';
  readonly drawsLegBack = false;
  readonly stepsToBall = true;
  readonly timing = { windup: 0.28, minWindup: 0.12, followThrough: 0.1, lateContact: 0.08, recover: 0.25 };

  constructor(
    private readonly tuning: KickTuning,
    private readonly jump: JumpTuning,
    private readonly gravity: number,
  ) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'header' ? { aimed: this.tuning.header } : null;
  }

  isPossible(): boolean {
    return true;
  }

  fit(moment: StrikeMoment, stance: StrikeStance): StrikeFit | null {
    const { ball, turnLeft, after } = moment;
    const gap = this.gapAboveHead(moment);
    if (gap < -DUCK || ball.z < -0.1 || ball.z > 0.75 || Math.abs(ball.x) > MAX_SIDE) return null;
    if (Math.abs(turnLeft) > MAX_TURN_LEFT) return null;
    const lead = this.jumpLead(moment, stance);
    if (lead === null && gap > STRETCH) return null;
    if (lead !== null && lead > after) return null;
    const strain = 0.4 * smoothstep(0.1, 0.5, Math.abs(ball.z - BEST_DEPTH)) + 0.3 * smoothstep(0.2, MAX_SIDE, Math.abs(ball.x));
    return { side: 'right', comfort: (lead === null ? 0.95 - 0.5 * Math.abs(gap) : 0.75) - strain };
  }

  spot(): StrikingSpot {
    return { part: 'head', offset: vec3(0, 0.2, 0.1), reach: 0.2 };
  }

  sweetSpots(): readonly [Vec3, ...Vec3[]] {
    return [vec3(0, 1.62, 0.3)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }

  jumpLead(moment: StrikeMoment, { footing }: StrikeStance): number | null {
    const gap = this.gapAboveHead(moment);
    if (footing !== 'grounded' || gap <= STRETCH) return null;
    const { crouchTime, pushTime, height } = this.jump;
    const launchSpeed = Math.sqrt(2 * this.gravity * height);
    // The push already lifts the body while the feet are still down, and the neck reaches the rest.
    const flight = Math.max(0, gap - STRETCH / 2 - (launchSpeed * pushTime) / 2);
    const speedLeft = launchSpeed ** 2 - 2 * this.gravity * flight;
    if (speedLeft < 0) return null;
    return crouchTime + pushTime + Math.max(0, (launchSpeed - Math.sqrt(speedLeft)) / this.gravity);
  }

  private gapAboveHead({ ball, pelvisHeight }: StrikeMoment): number {
    return ball.y - pelvisHeight - FOREHEAD;
  }
}
