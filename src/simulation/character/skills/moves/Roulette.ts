import type { RouletteTuning } from '../../../../config/SkillTuning';
import { TAU, clamp, degrees, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { signOf, soleSpot } from '../../strike/boot';
import type { Skill, SkillTouch } from '../Skill';

const SOLE_REACH = 0.09;
/** Metres between the player and the ball while it passes. */
const PASSING_WIDTH = 0.38;
/** Radians turned at the second touch, when the ball is in reach of the other foot. */
const HALF_TURN = degrees(205);

/**
 * The Marseille turn: one sole stops the ball, the body spins around it with the back to the opponent and the other
 * sole takes the ball along.
 */
export class Roulette implements Skill {
  readonly name = 'roulette';

  constructor(private readonly tuning: RouletteTuning) {}

  get duration(): number {
    return this.tuning.duration;
  }

  start(side: Side): Vec3 {
    return vec3(signOf(side) * 0.1, 0, 0.6);
  }

  touches(side: Side): readonly [SkillTouch, ...SkillTouch[]] {
    const { firstTouch, secondTouch, duration } = this.tuning;
    const sign = signOf(side);
    const other = side === 'left' ? 'right' : 'left';
    return [
      {
        at: firstTouch,
        early: 0.06,
        side,
        spot: soleSpot(side, SOLE_REACH),
        to: vec3(sign * PASSING_WIDTH, 0, 0),
        after: secondTouch - firstTouch,
        isLofted: false,
      },
      {
        at: secondTouch,
        early: 0.04,
        side: other,
        spot: soleSpot(other, SOLE_REACH),
        to: vec3(sign * 0.08, 0, 0.75),
        after: duration - secondTouch,
        isLofted: false,
      },
    ];
  }

  pace(entrySpeed: number): number {
    return clamp(entrySpeed, this.tuning.minPace, this.tuning.maxPace);
  }

  /**
   * Away from the first foot, so that the ball passes on its side. The body almost stops with the back to the opponent,
   * because the second foot needs a moment to find the ball.
   */
  turn(side: Side, seconds: number): number {
    const { turnFrom, secondTouch, turnTo } = this.tuning;
    const away = smoothstep(turnFrom, secondTouch - 0.02, seconds);
    const back = smoothstep(secondTouch, turnTo, seconds);
    return -signOf(side) * (HALF_TURN * away + (TAU - HALF_TURN) * back);
  }
}
