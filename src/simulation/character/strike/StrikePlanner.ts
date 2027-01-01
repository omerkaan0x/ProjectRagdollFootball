import type { KickTuning } from '../../../config/KickTuning';
import {
  ZERO,
  add,
  clampLength,
  horizontal,
  length,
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
import type { StrikeMoment, StrikeStance, StrikeTechnique } from './StrikeTechnique';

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
  readonly aimYaw: number;
  readonly stance: StrikeStance;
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

/** The own body as an obstacle for the ball: metres around the pelvis, and from there up to the top of the head. */
const BODY_RADIUS = 0.34;
const BODY_TOP = 1;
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
    for (const technique of this.techniquesFor(wish.kind, wish.stance.footing)) {
      const facing = technique.facing(wish.aimYaw);
      for (let after = technique.timing.minWindup; after <= this.tuning.patience; after += this.dt) {
        const unchanged = wish.forecast.moment(after, facing);
        for (const step of stepsTo(technique, unchanged, wish.stance)) {
          const moment = { ...unchanged, ball: sub(unchanged.ball, step) };
          const fit = technique.fit(moment, wish.stance);
          if (!fit) continue;
          const isCurrent = technique === current?.technique && fit.side === current.side;
          const cost = WAIT_COST * after + STEP_COST * length(step) - (isCurrent ? LOYALTY : 0);
          const change = scale(rotate(rotationY(moment.heading), step), 1 / after);
          if (fit.comfort - cost <= bestValue || comesThroughBody(wish.forecast, after, change)) continue;
          bestValue = fit.comfort - cost;
          const course = technique.stepsToBall ? add(wish.forecast.velocity, change) : null;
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
  return spots.map((spot) => clampLength(horizontal(sub(ball, spot)), range));
};

/** Whether the ball would bounce off the player's own back or chest on its way. */
const comesThroughBody = (forecast: StrikeForecast, contactAfter: number, change: Vec3): boolean => {
  for (let before = APPROACH_TO; before <= APPROACH_FROM; before += APPROACH_STEP) {
    const after = contactAfter - before;
    if (after < 0) return false;
    const ball = sub(forecast.ballOffset(after), scale(change, after));
    if (length(horizontal(ball)) < BODY_RADIUS && ball.y < forecast.pelvisHeightAfter(after) + BODY_TOP) return true;
  }
  return false;
};
