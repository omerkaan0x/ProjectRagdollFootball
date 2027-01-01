import type { LegMeasurements, Side } from '../../ragdoll/SkeletonDefinition';
import { slerp, type Transform } from '../../../shared/math';
import { LegIkSolver } from './LegIkSolver';
import { createMotionFrame, type MotionFrame } from './MotionFrame';
import type { MotionContext, MotionLayer } from './MotionLayer';

/** Runs the motion layers in order and converts foot targets to joint rotations. */
export class PoseComposer {
  private readonly legs: LegIkSolver;

  constructor(
    leg: LegMeasurements,
    private readonly pelvisHeight: number,
  ) {
    this.legs = new LegIkSolver(leg);
  }

  compose(layers: readonly MotionLayer[], context: MotionContext, pelvis: Transform, heading: number): MotionFrame {
    const frame = createMotionFrame(this.pelvisHeight);
    layers.forEach((layer) => layer.apply(frame, context));
    this.solveLeg(frame, 'left', pelvis, heading);
    this.solveLeg(frame, 'right', pelvis, heading);
    return frame;
  }

  private solveLeg(frame: MotionFrame, side: Side, pelvis: Transform, heading: number): void {
    const target = frame.feet[side];
    if (!target) return;
    const { hip, knee, ankle } = this.legs.solve(side, target, pelvis, heading);
    const suffix = side === 'left' ? 'L' : 'R';
    const { joints } = frame;
    const share = target.share ?? 1;
    joints[`upperLeg${suffix}`] = slerp(joints[`upperLeg${suffix}`], hip, share);
    joints[`lowerLeg${suffix}`] = slerp(joints[`lowerLeg${suffix}`], knee, share);
    joints[`foot${suffix}`] = slerp(joints[`foot${suffix}`], ankle, share);
  }
}
