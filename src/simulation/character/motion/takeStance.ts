import { ZERO, vec3 } from '../../../shared/math';
import { poseBody } from '../../ragdoll/assembleBody';
import { footballerSkeleton } from '../../ragdoll/footballerSkeleton';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import { NO_BALL_POSE } from '../BallHandler';
import type { MotionContext, MotionLayer } from './MotionLayer';
import type { PoseComposer } from './PoseComposer';

/** Lets a new body stand there as if it had been waiting. It is made with spread arms, and everybody would see them drop. */
export const takeStance = (ragdoll: Ragdoll, composer: PoseComposer, stance: MotionLayer, yaw: number, height: number): void => {
  const body = ragdoll.part('pelvis');
  const { x, z } = body.position();
  const pelvis = { position: vec3(x, height, z), rotation: body.rotation() };
  const atRest: MotionContext = {
    time: 0,
    gaitPhase: 0,
    quickness: 1,
    pelvisHeight: height,
    velocity: ZERO,
    acceleration: ZERO,
    ...NO_BALL_POSE,
    standProgress: 1,
    balance: 1,
  };
  poseBody(ragdoll, footballerSkeleton, pelvis, composer.compose([stance], atRest, pelvis, yaw).joints);
};
