import type { KeyPose, TimedPose } from '../../../../shared/keyPoses';

/**
 * Degrees: `shoulders` turn to the left over hips that stay as they are, `bow` leans forward, `heel` lifts the back foot.
 * Metres: `dip` lowers the body. The fists are measured from the middle between the shoulders as the opponent sees it:
 * X to the left of the boxer, Y up, Z towards the opponent. `Flare`: 0 = the elbow hangs down, 1 = it is out to the side.
 */
export type BoxingPart =
  | 'shoulders'
  | 'bow'
  | 'heel'
  | 'dip'
  | 'leftX'
  | 'leftY'
  | 'leftZ'
  | 'leftFlare'
  | 'rightX'
  | 'rightY'
  | 'rightZ'
  | 'rightFlare';
export type BoxingPose = KeyPose<BoxingPart>;

/**
 * Left shoulder in front, a fist on each side of the chin. The fists go out straight from their own shoulder, so that
 * the camera behind the player sees them next to the head instead of losing them behind it.
 */
const GUARD: BoxingPose = {
  shoulders: -14, bow: 7, heel: 16, dip: 0,
  leftX: 0.14, leftY: 0.1, leftZ: 0.33, leftFlare: 0.4,
  rightX: -0.14, rightY: 0.09, rightZ: 0.26, rightFlare: 0.4,
};
const JAB: BoxingPose = { ...GUARD, shoulders: -26, bow: 9, leftX: 0.2, leftY: 0.13, leftZ: 0.8 };
const CROSS_LOADED: BoxingPose = { ...GUARD, shoulders: -18, leftZ: 0.5, rightZ: 0.2 };
const CROSS: BoxingPose = {
  ...GUARD, shoulders: 26, bow: 13, heel: 46, dip: 0.03,
  leftZ: 0.22, rightX: -0.2, rightY: 0.13, rightZ: 0.8,
};
const HOOK_LOADED: BoxingPose = {
  ...GUARD, shoulders: 10, bow: 9, heel: 30, dip: 0.05,
  leftX: 0.4, leftY: 0, leftZ: 0.2, leftFlare: 0.8, rightZ: 0.34,
};
const HOOK: BoxingPose = {
  ...GUARD, shoulders: -26, leftX: -0.06, leftY: 0.05, leftZ: 0.46, leftFlare: 1,
};
const DUCK: BoxingPose = { ...GUARD, shoulders: -16, bow: 24, heel: 26, dip: 0.24, leftY: 0.15, rightY: 0.15 };

/** Seconds of one round at normal speed. */
export const COMBO_TIME = 2.4;

/** Jab, jab, cross, hook, duck, and back to the guard. */
export const COMBO: readonly TimedPose<BoxingPart>[] = [
  { at: 0, pose: GUARD },
  { at: 0.24, pose: GUARD },
  { at: 0.36, pose: JAB },
  { at: 0.55, pose: GUARD },
  { at: 0.68, pose: JAB },
  { at: 0.82, pose: CROSS_LOADED },
  { at: 0.95, pose: CROSS },
  { at: 1.12, pose: HOOK_LOADED },
  { at: 1.27, pose: HOOK },
  { at: 1.48, pose: GUARD },
  { at: 1.7, pose: DUCK },
  { at: 2, pose: GUARD },
];
