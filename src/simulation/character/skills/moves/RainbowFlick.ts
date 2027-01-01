import type { RainbowTuning } from '../../../../config/SkillTuning';
import { clamp, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { heelSpot, signOf, soleSpot } from '../../strike/boot';
import type { Skill, SkillTouch } from '../Skill';

const SOLE_REACH = 0.09;
const HEEL_REACH = 0.14;
/** Where the heel meets the ball, in metres behind the player and aside from the middle. */
const BEHIND = 0.42;
const ASIDE = 0.13;

/** One sole drags the ball back and the heel of the other foot flicks it up, so that it flies over the player's head. */
export class RainbowFlick implements Skill {
  readonly name = 'rainbow';

  constructor(private readonly tuning: RainbowTuning) {}

  get duration(): number {
    return this.tuning.duration;
  }

  start(side: Side): Vec3 {
    return vec3(signOf(side) * 0.08, 0, 0.56);
  }

  touches(side: Side): readonly [SkillTouch, ...SkillTouch[]] {
    const { dragTouch, heelTouch, airTime } = this.tuning;
    const sign = signOf(side);
    const other = side === 'left' ? 'right' : 'left';
    return [
      {
        at: dragTouch,
        early: 0.06,
        side,
        spot: soleSpot(side, SOLE_REACH),
        to: vec3(-sign * ASIDE, 0, -BEHIND),
        after: heelTouch - dragTouch,
        isLofted: false,
      },
      {
        at: heelTouch,
        // Any earlier and the ball would fly into the player's own back.
        early: 0.01,
        side: other,
        spot: heelSpot(other, HEEL_REACH),
        to: vec3(0, 0.5, 0.75),
        after: airTime,
        isLofted: true,
      },
    ];
  }

  /** Slower while the ball goes back, then a push forward to get out of its way. */
  pace(entrySpeed: number, seconds: number): number {
    const { minPace, maxPace, burst, heelTouch, duration } = this.tuning;
    const push = smoothstep(heelTouch - 0.04, heelTouch + 0.04, seconds) * (1 - smoothstep(duration - 0.1, duration, seconds));
    return clamp(entrySpeed, minPace, maxPace) + burst * push;
  }

  turn(): number {
    return 0;
  }
}
