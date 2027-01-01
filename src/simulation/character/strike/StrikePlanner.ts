import type { KickTuning } from '../../../config/KickTuning';
import {
  UNIT_Z,
  ZERO,
  add,
  clampLength,
  horizontal,
  length,
  normalize,
  rotate,
  rotationY,
  scale,
  sub,
  type Vec3,
} from '../../../shared/math';
import { SIDES, type Side } from '../../ragdoll/SkeletonDefinition';
import type { Footing } from '../jump/JumpController';
import type { StrikeKind } from './Strike';
import type { StrikeForecast } from './StrikeForecast';
import type { PreparedStance, StrikeMoment, StrikeStance, StrikeTechnique } from './StrikeTechnique';

export interface StrikePlan {
  readonly technique: StrikeTechnique;
  readonly side: Side;
  /** When and where the ball is met, after running to it. */
  readonly moment: StrikeMoment;
  /** World velocity that brings the player to the ball in time, or `null` when any will do. */
  readonly course: Vec3 | null;
}

/** What the player wants and what they can do about it. */
export interface StrikeWish {
  readonly kind: StrikeKind;
  /** Where the player will aim after some seconds. */
  readonly aimAfter: (seconds: number) => number;
  readonly stance: PreparedStance;
  readonly forecast: StrikeForecast;
}

/** Comfort that a second of waiting has to bring. Players want the ball to leave when they let go. */
const WAIT_COST = 0.6;
/** Comfort that another plan has to gain, so that the player does not change their mind all the time. */
const LOYALTY = 0.15;
/** Comfort lost by every metre that the player has to run aside. */
const STEP_COST = 0.25;
/** m/s and m/s² with which a player can get closer to the ball. */
const STEP_SPEED = 3;
const STEP_ACCELERATION = 9;

/** m/s from which nobody takes another step to strike a ball in passing, and the longest such step in metres. */
const PASSING_SPEED = 2.5;
const PASSING_STEP = 0.5;

/** The own body as an obstacle for the ball: metres around the pelvis, and from there up to the top of the head. */
const BODY_RADIUS = 0.34;
const BODY_TOP = 1;
/** Between the feet there is more room than at the hips: the same for a ball that is not higher than this. */
const FEET_RADIUS = 0.2;
const FEET_TOP = 0.3;
/** Seconds before the contact in which the ball must not have come through the body, and how closely to look. */
const APPROACH_FROM = 0.4;
const APPROACH_TO = 0.06;
const APPROACH_STEP = 0.04;

/** Looks ahead and picks the technique, the foot and the moment that suit the ball best. */
export class StrikePlanner {
  constructor(
    private readonly techniques: readonly StrikeTechnique[],
    private readonly tuning: KickTuning,
    private readonly dt: number,
  ) {}

  /** `null` when the ball does not come within reach in time. */
  plan(wish: StrikeWish, current: StrikePlan | null): StrikePlan | null {
    let best: StrikePlan | null = null;
    let bestValue = -Infinity;
    const ball = wish.forecast.ballOffset(0);
    for (const technique of this.techniquesFor(wish.kind, wish.stance.footing)) {
      for (let after = technique.timing.minWindup; after <= this.tuning.patience; after += this.dt) {
        const unchanged = wish.forecast.moment(after, technique.facing(wish.aimAfter(after), ball));
        for (const step of stepsTo(technique, unchanged, wish.stance)) {
          const moment = { ...unchanged, ball: sub(unchanged.ball, step) };
          const fit = technique.fit(moment, wish.stance);
          if (!fit) continue;
          const isCurrent = technique === current?.technique && fit.side === current.side;
          const cost = WAIT_COST * after + STEP_COST * length(step) - (isCurrent ? LOYALTY : 0);
          const change = scale(rotate(rotationY(moment.heading), step), 1 / after);
          if (fit.comfort - cost <= bestValue || comesThroughBody(wish.forecast, after, change)) continue;
          bestValue = fit.comfort - cost;
          const staysOnCourse = !technique.stepsToBall || (technique.strikesInPassing && step === ZERO);
          const course = staysOnCourse ? null : add(wish.forecast.velocity, change);
          best = { technique, side: fit.side, moment, course };
        }
      }
    }
    return best;
  }

  /** What the player does when there is no ball to play: the first technique that serves the wish. */
  fallback(kind: StrikeKind, footing: Footing): StrikeTechnique {
    return this.techniquesFor(kind, footing)[0]!;
  }

  private techniquesFor(kind: StrikeKind, footing: Footing): readonly StrikeTechnique[] {
    return this.techniques.filter((technique) => technique.launch(kind) && technique.isPossible(footing));
  }
}

/** The ways in which the player can run aside until the ball arrives. In the heading space of that moment. */
const stepsTo = (technique: StrikeTechnique, { ball, after }: StrikeMoment, stance: StrikeStance): readonly Vec3[] => {
  if (!technique.stepsToBall || stance.footing !== 'grounded') return [ZERO];
  const range = Math.min(STEP_SPEED * after, (STEP_ACCELERATION * after ** 2) / 2);
  const spots = SIDES.flatMap((side) => technique.sweetSpots(side));
  if (!technique.strikesInPassing) return spots.map((spot) => clampLength(horizontal(sub(ball, spot)), range));
  if (stance.speed > PASSING_SPEED) return [ZERO];
  return [ZERO, clampLength(straightStep(ball, length(horizontal(spots[0]!))), Math.min(range, PASSING_STEP))];
};

/** To the ball or back from it until it is `gap` metres away. It stays on its side, so that the foot stays the same. */
const straightStep = (ball: Vec3, gap: number): Vec3 => {
  const toBall = horizontal(ball);
  const way = length(toBall) < FEET_RADIUS ? UNIT_Z : normalize(toBall);
  return sub(toBall, scale(way, gap));
};

/** Whether the ball would bounce off the player's own back or chest on its way. One that is at the feet already cannot. */
const comesThroughBody = (forecast: StrikeForecast, contactAfter: number, change: Vec3): boolean => {
  if (isInBody(forecast.ballOffset(0), forecast.pelvisHeightAfter(0))) return false;
  for (let before = APPROACH_TO; before <= APPROACH_FROM; before += APPROACH_STEP) {
    const after = contactAfter - before;
    if (after < 0) return false;
    const ball = sub(forecast.ballOffset(after), scale(change, after));
    if (isInBody(ball, forecast.pelvisHeightAfter(after))) return true;
  }
  return false;
};

const isInBody = (ball: Vec3, pelvisHeight: number): boolean =>
  length(horizontal(ball)) < (ball.y < FEET_TOP ? FEET_RADIUS : BODY_RADIUS) && ball.y < pelvisHeight + BODY_TOP;
