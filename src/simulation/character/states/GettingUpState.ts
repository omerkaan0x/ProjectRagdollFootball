import type { FallTuning } from '../../../config/RagdollTuning';
import { UNIT_Y, UNIT_Z, horizontal, length, rotate, scale, smoothstep } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import { yawOf } from '../Heading';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

export class GettingUpState implements CharacterState {
  readonly name = 'gettingUp';
  readonly isControllable = false;
  private elapsed = 0;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly tuning: FallTuning,
  ) {}

  get standProgress(): number {
    return Math.min(1, this.elapsed / this.tuning.getUpTime);
  }

  enter({ heading, balance, sensors }: StateContext): void {
    this.elapsed = 0;
    balance.reset();

    // Face the way that needs the least turning: towards the head when lying on the belly, towards the
    // feet when lying on the back.
    const { rotation } = sensors.pelvis;
    const front = rotate(rotation, UNIT_Z);
    const towardsHead = horizontal(rotate(rotation, UNIT_Y));
    const isUpright = length(towardsHead) < 0.5;
    heading.set(yawOf(isUpright ? front : scale(towardsHead, front.y < 0 ? 1 : -1)));
  }

  update({ balance, sensors }: StateContext, _command: PlayerCommand, dt: number): CharacterStateName {
    this.elapsed += dt;
    balance.update(sensors.impact, sensors.chestUp, dt);
    if (balance.balance <= 0) return 'fallen';
    if (this.standProgress < 1) return 'gettingUp';
    balance.reset();
    return 'balanced';
  }

  strength(): BodyStrength {
    const { limpStrength } = this.tuning;
    const progress = this.standProgress;
    return {
      muscles: limpStrength + (1 - limpStrength) * smoothstep(0, 0.4, progress),
      upright: smoothstep(0, 0.55, progress),
      support: smoothstep(0, 0.45, progress),
    };
  }
}
