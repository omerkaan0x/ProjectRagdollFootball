import type { LocomotionTuning } from '../../../config/LocomotionTuning';
import type { FallTuning } from '../../../config/RagdollTuning';
import { UNIT_Z, add, rotate, rotationY, scale, vec3 } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import { PART_NAMES } from '../../ragdoll/SkeletonDefinition';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

export class BalancedState implements CharacterState {
  readonly name = 'balanced';
  readonly isControllable = true;
  readonly standProgress = 1;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly fallTuning: FallTuning,
    private readonly locomotionTuning: LocomotionTuning,
  ) {}

  /** Keeps the balance as it is: landing after a hit in the air must not heal the player. */
  enter(): void {}

  update(context: StateContext, command: PlayerCommand, dt: number): CharacterStateName {
    const { balance, sensors } = context;
    balance.update(sensors.blow, sensors.chestUp, dt);
    if (command.dive) {
      this.dive(context);
      return 'fallen';
    }
    if (balance.balance <= 0 || balance.isTilted) return 'fallen';
    if (context.strikes.isLeaping) return 'acrobatic';
    if (this.isAirborne(context)) return 'balanced';
    if (command.slide) return 'sliding';
    if (command.emote) return 'emoting';
    return command.jump || context.strikes.wantsJump ? 'jumping' : 'balanced';
  }

  strength(context: StateContext): BodyStrength {
    const { steadiness } = context.balance;
    return { muscles: steadiness, upright: steadiness, support: this.isAirborne(context) ? 0 : steadiness };
  }

  private isAirborne({ sensors }: StateContext): boolean {
    return sensors.airTime > this.locomotionTuning.coyoteTime;
  }

  private dive({ ragdoll, heading }: StateContext): void {
    const { diveSpeed, diveLift } = this.fallTuning;
    const forward = rotate(rotationY(heading.yaw), UNIT_Z);
    const boost = add(scale(forward, diveSpeed), vec3(0, diveLift, 0));
    PART_NAMES.map((name) => ragdoll.part(name)).forEach((part) => part.addImpulse(scale(boost, part.mass)));
  }
}
