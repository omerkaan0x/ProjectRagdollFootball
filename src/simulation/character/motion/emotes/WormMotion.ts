import type { WormTuning } from '../../../../config/EmoteTuning';
import { clamp, degrees, rotationX, smoothstep, vec3 } from '../../../../shared/math';
import { SIDES } from '../../../ragdoll/SkeletonDefinition';
import type { Worm } from '../../emotes/moves/Worm';
import { signOf } from '../../strike/boot';
import { reachWithArm } from '../armReach';
import { glide, loop, type KeyPose } from '../../../../shared/keyPoses';
import type { MotionFrame } from '../MotionFrame';
import type { EmoteMotion } from './EmoteMotion';

/**
 * Metres: `height` of the hips, and where the palms are: `ahead` of the shoulders and `palm` above the ground.
 * Degrees for the parts: 0 = lies flat, 90 = upright, below 0 = the end towards the head is the lower one. `foot` is
 * the angle of the ankle, above 0 = stretched.
 */
type WormPart = 'height' | 'chest' | 'hips' | 'thigh' | 'shin' | 'foot' | 'ahead' | 'palm';
type WormPose = KeyPose<WormPart>;

const pose = (
  height: number,
  [chest, hips, thigh, shin, foot]: readonly [number, number, number, number, number],
  [ahead, palm]: readonly [number, number],
): WormPose => ({ height, chest, hips, thigh, shin, foot, ahead, palm });

const STANDING = pose(0.9, [90, 90, 90, 90, 0], [0.05, 0.75]);
const SQUAT = pose(0.56, [6, 34, 140, 35, -25], [0.12, 0.02]);
/** The knees stay bent while the legs leave the ground, or they would push the body up again. */
const KICK_UP = pose(0.58, [-24, -6, 62, -30, 30], [0.14, 0.02]);

/** One wave in equal steps of time, as in films of good dancers. */
const WAVE: readonly WormPose[] = [
  // The body stands on the hands. The hips are at the top and the legs go over them.
  pose(0.6, [-46, -44, -30, -32, 45], [0.24, 0.02]),
  pose(0.66, [-42, -26, 16, 6, 35], [0.14, 0.02]),
  // The legs whip down to the ground, which throws the chest up and the arms to the front.
  pose(0.52, [-12, -2, 52, 40, 0], [0.1, 0.02]),
  pose(0.3, [38, 20, 38, 26, 0], [0.16, 0.02]),
  pose(0.15, [58, 27, 12, 6, 15], [0.36, 0.2]),
  // The belly rolls down from the hips to the chest, and the feet come up.
  pose(0.13, [36, 14, -2, -24, 40], [0.54, 0.36]),
  pose(0.14, [10, 0, -14, -76, 45], [0.54, 0.12]),
  pose(0.18, [-2, -13, -34, -98, 45], [0.5, 0.03]),
  // The chest stays down while the legs rise and pull the hips up after them.
  pose(0.25, [-8, -27, -54, -98, 45], [0.46, 0.02]),
  pose(0.35, [-14, -41, -72, -90, 45], [0.42, 0.02]),
  pose(0.46, [-24, -51, -75, -79, 45], [0.36, 0.02]),
  pose(0.54, [-38, -54, -57, -58, 45], [0.3, 0.02]),
];
const TIMED_WAVE = WAVE.map((key, index) => ({ at: index / WAVE.length, pose: key }));

/** Shares of the time for getting down in which the hands reach the grass and the feet leave it. */
const HANDS_DOWN = 0.5;
const FEET_OFF = 0.74;

/** Metres from the hips to the waist, on to the chest and on to the shoulders. */
const SPINE = { hips: 0.105, waist: 0.145, chest: 0.23 };
/** Metres by which the hands are further apart than the shoulders, on the ground and when they reach to the front. */
const HANDS_APART = 0.06;
const ARMS_SPREAD = 0.3;
/** Degrees by which the face looks up from the chest: on the grass, and with the chest up. */
const LOOK_UP = { low: 38, high: 10 };

/** A wave runs through the body again and again, on one spot. */
export class WormMotion implements EmoteMotion {
  constructor(
    private readonly tuning: WormTuning,
    private readonly worm: Worm,
  ) {}

  apply(frame: MotionFrame, time: number): void {
    const now = this.poseAt(time);
    const { chest, hips } = now;
    const waist = (chest + hips) / 2;
    frame.pelvisHeight = now.height;
    frame.leanForward = degrees(90 - hips);
    frame.joints.spine = rotationX(degrees(hips - waist));
    frame.joints.chest = rotationX(degrees(waist - chest));
    const isDown = smoothstep(0, HANDS_DOWN * this.tuning.dropTime, time);
    const lookUp = LOOK_UP.low + (LOOK_UP.high - LOOK_UP.low) * clamp(chest / 50, 0, 1);
    frame.joints.head = rotationX(-degrees(lookUp) * isDown);
    this.poseLegs(frame, now, time);
    this.poseArms(frame, now);
  }

  private poseAt(time: number): WormPose {
    const { dropTime, waveTime } = this.tuning;
    if (time >= dropTime) return loop(TIMED_WAVE, 1, this.worm.wave(time));
    const getDown = [
      { at: 0, pose: STANDING },
      { at: dropTime * HANDS_DOWN, pose: SQUAT },
      { at: dropTime * FEET_OFF, pose: KICK_UP },
      { at: dropTime, pose: WAVE[0]! },
      // Is never reached here. It only gives the legs their speed.
      { at: dropTime + waveTime / WAVE.length, pose: WAVE[1]! },
    ];
    return glide(getDown, time);
  }

  private poseLegs(frame: MotionFrame, { hips, thigh, shin, foot }: WormPose, time: number): void {
    // From standing on the ground to following the body.
    const share = 1 - smoothstep(0, 0.15, time);
    for (const side of SIDES) {
      const suffix = side === 'left' ? 'L' : 'R';
      const sole = frame.feet[side];
      frame.feet[side] = sole && share > 0 ? { ...sole, share } : null;
      frame.joints[`upperLeg${suffix}`] = rotationX(degrees(hips - thigh));
      // Knees only bend one way.
      frame.joints[`lowerLeg${suffix}`] = rotationX(degrees(Math.max(2, thigh - shin)));
      frame.joints[`foot${suffix}`] = rotationX(degrees(foot));
    }
  }

  private poseArms(frame: MotionFrame, { height, hips, chest, ahead, palm }: WormPose): void {
    const rise = (slope: number, metres: number): number => Math.sin(degrees(slope)) * metres;
    const shoulder = height + rise(hips, SPINE.hips) + rise((hips + chest) / 2, SPINE.waist) + rise(chest, SPINE.chest);
    const up = palm - shoulder;
    const [sin, cos] = [Math.sin(degrees(chest)), Math.cos(degrees(chest))];
    const towardsHead = ahead * cos + up * sin;
    const apart = HANDS_APART + (ARMS_SPREAD - HANDS_APART) * smoothstep(0.1, 0.5, towardsHead);
    for (const side of SIDES) {
      const sign = signOf(side);
      reachWithArm(frame, side, vec3(sign * apart, towardsHead, ahead * sin - up * cos), vec3(sign, -0.6, -0.5));
    }
  }
}
