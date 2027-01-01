import { lerp, smoothstep, vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import type { FootTarget, MotionFrame } from '../MotionFrame';

/** Metres by which the foot rises above its goal on the way. */
const CLEARANCE = 0.05;

/** Lifts a foot before it moves over the ball, so that it comes down on top instead of kicking the ball away. */
export const stepOntoBall = (frame: MotionFrame, side: Side, sole: FootTarget, weight: number): void => {
  if (weight <= 0) return;
  const from = frame.feet[side] ?? sole;
  const across = smoothstep(0.3, 1, weight);
  const up = smoothstep(0, 0.65, weight);
  frame.feet[side] = {
    position: vec3(
      lerp(from.position.x, sole.position.x, across),
      lerp(from.position.y, sole.position.y, up) + CLEARANCE * Math.sin(Math.PI * weight),
      lerp(from.position.z, sole.position.z, across),
    ),
    pitch: lerp(from.pitch, sole.pitch, across),
  };
};
