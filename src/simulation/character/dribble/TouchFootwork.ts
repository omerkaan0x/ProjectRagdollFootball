import {
  UNIT_Z,
  add,
  degrees,
  horizontal,
  lerp,
  normalize,
  scale,
  smoothstep,
  sub,
  vec3,
  type Vec3,
} from '../../../shared/math';
import type { BootShape, LegMeasurements, Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget } from '../motion/MotionFrame';

/** The boot aims this far into the ball, so that the touch really happens. */
const PRESS = 0.05;
/** Clearance between the boot and the grass during a touch. */
const BOOT_CLEARANCE = 0.03;
/** A foot may cross this far to the other side of the body. */
const MAX_CROSSING = 0.22;
/** Speed change in m/s towards the player above which the sole goes on top of the ball. */
const SOLE_THRESHOLD = 1.2;
const MAX_BALL_HEIGHT = 0.4;
/** How far the pelvis may sink, in metres, for a ball that is far away. */
const MAX_LUNGE = 0.17;
/** A ball in front is trapped with the heel low and the toes up, which also reaches further. */
const TRAP_ANGLE = degrees(32);
/** Distance from the ankle to the ball of the foot. */
const FOREFOOT = 0.12;

/** Knows how a boot has to be placed to push the ball in a direction. Everything is in heading space. */
export class TouchFootwork {
  constructor(
    private readonly leg: LegMeasurements,
    private readonly boot: BootShape,
    private readonly ballRadius: number,
    /** Height of the pelvis while standing. */
    private readonly standingHeight: number,
  ) {}

  get maxLunge(): number {
    return MAX_LUNGE;
  }

  footAt(ball: Vec3, push: Vec3): FootTarget {
    return this.needsSole(ball, push) ? this.soleOnTop(ball) : this.bootBehind(ball, push);
  }

  canReach(side: Side, ball: Vec3, push: Vec3): boolean {
    if (ball.y > MAX_BALL_HEIGHT || ball.x * signOf(side) < -MAX_CROSSING) return false;
    return this.lungeFor(side, this.footAt(ball, push)) <= MAX_LUNGE;
  }

  /** Metres the standing pelvis has to sink so that the leg reaches the target. Infinity if it never does. */
  lungeFor(side: Side, { position }: FootTarget): number {
    const { hipOffset, upperLength, lowerLength } = this.leg;
    const legLength = upperLength + lowerLength + PRESS / 2;
    const across = Math.hypot(position.x - signOf(side) * hipOffset.x, position.z - hipOffset.z);
    if (across >= legLength) return Infinity;
    const hipHeight = position.y + Math.sqrt(legLength ** 2 - across ** 2);
    return Math.max(0, this.standingHeight + hipOffset.y - hipHeight);
  }

  /** Stopping the ball or pulling it back only looks right with the sole. */
  private needsSole(ball: Vec3, push: Vec3): boolean {
    const towardsPlayer = -(push.x * ball.x + push.z * ball.z) / Math.max(0.2, Math.hypot(ball.x, ball.z));
    return towardsPlayer > SOLE_THRESHOLD;
  }

  /** The sole touches the ball at `angle` from its top, on the player's side. */
  private soleOnTop(ball: Vec3): FootTarget {
    const inFront = smoothstep(0.1, 0.45, ball.z);
    const angle = TRAP_ANGLE * inFront;
    const contactOnSole = lerp(this.boot.offset.z, FOREFOOT, inFront);
    const above = this.ballRadius + this.leg.ankleHeight - PRESS;
    const back = Math.sin(angle) * above + Math.cos(angle) * contactOnSole;
    const up = Math.cos(angle) * above - Math.sin(angle) * contactOnSole;
    return { position: vec3(ball.x, ball.y + up, ball.z - back), pitch: -angle };
  }

  /** Toe, inside or outside of the boot, depending on the direction of the push. */
  private bootBehind(ball: Vec3, push: Vec3): FootTarget {
    const direction = normalize(horizontal(push), UNIT_Z);
    const { halfExtents, offset } = this.boot;
    const bootDepth = Math.abs(direction.x) * halfExtents.x + Math.abs(direction.z) * halfExtents.z;
    const bootCentre = sub(horizontal(ball), scale(direction, bootDepth + this.ballRadius - PRESS));
    const ankle = add(bootCentre, vec3(0, this.leg.ankleHeight + BOOT_CLEARANCE, -offset.z));
    return { position: ankle, pitch: 0 };
  }
}

const signOf = (side: Side): number => (side === 'left' ? 1 : -1);
