import { TAU, degrees, lerp, rotationX, smoothstep } from '../../../../shared/math';
import type { Backflip } from '../../emotes/moves/Backflip';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { EmoteMotion } from './EmoteMotion';

const CROUCH_DEPTH = 0.22;
const LANDING_DEPTH = 0.16;
/** How far the body already leans back when the feet leave the ground. */
const TAKE_OFF_LEAN = degrees(12);

/** Swings the arms, pulls the knees to the chest while turning over, and catches the landing with the legs. */
export class BackflipMotion implements EmoteMotion {
  constructor(private readonly flip: Backflip) {}

  apply(frame: MotionFrame, time: number): void {
    const turn = this.flip.turn(time);
    if (turn === 0) this.crouch(frame, this.flip.crouch(time));
    else if (this.flip.isInAir(time)) this.turnOver(frame, turn);
    else this.land(frame, this.flip.recovery(time));
  }

  private crouch(frame: MotionFrame, progress: number): void {
    const down = smoothstep(0, 0.6, progress) * (1 - smoothstep(0.72, 1, progress));
    const up = smoothstep(0.65, 1, progress);
    frame.pelvisHeight -= CROUCH_DEPTH * down;
    frame.leanForward = degrees(24) * down - TAKE_OFF_LEAN * up;
    frame.joints.head = rotationX(degrees(-14) * down);
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, {
        lower: degrees(lerp(72, 45, up)),
        swing: degrees(lerp(-45 * smoothstep(0, 0.5, progress), 95, up)),
        bend: degrees(20),
      });
    }
  }

  private turnOver(frame: MotionFrame, turn: number): void {
    const tuck = smoothstep(0.02, 0.28, turn) * (1 - smoothstep(0.66, 0.95, turn));
    frame.leanForward = -lerp(TAKE_OFF_LEAN, TAU, turn);
    frame.feet.left = frame.feet.right = null;
    for (const suffix of ['L', 'R'] as const) {
      frame.joints[`upperLeg${suffix}`] = rotationX(degrees(lerp(-14, -105, tuck)));
      frame.joints[`lowerLeg${suffix}`] = rotationX(degrees(lerp(22, 118, tuck)));
      frame.joints[`foot${suffix}`] = rotationX(degrees(lerp(0, 25, tuck)));
    }
    frame.joints.spine = rotationX(degrees(16) * tuck);
    frame.joints.chest = rotationX(degrees(16) * tuck);
    // The head looks for the ground first.
    frame.joints.head = rotationX(degrees(lerp(-20, 12, tuck)));
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, {
        lower: degrees(lerp(50, 70, tuck)),
        swing: degrees(lerp(70, 48, tuck)),
        bend: degrees(lerp(20, 60, tuck)),
      });
    }
  }

  private land(frame: MotionFrame, recovery: number): void {
    const absorb = 1 - smoothstep(0.15, 1, recovery);
    frame.pelvisHeight -= LANDING_DEPTH * absorb;
    frame.leanForward = degrees(16) * absorb;
    frame.joints.head = rotationX(degrees(-12) * absorb);
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, { lower: degrees(lerp(72, 30, absorb)), swing: degrees(35) * absorb, bend: degrees(25) });
    }
  }
}
