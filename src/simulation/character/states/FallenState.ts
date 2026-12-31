import type { FallTuning } from '../../../config/RagdollTuning';
import { length } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

export class FallenState implements CharacterState {
  readonly name = 'fallen';
  readonly isControllable = false;
  readonly standProgress = 0;
  private elapsed = 0;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly tuning: FallTuning,
  ) {}

  enter(): void {
    this.elapsed = 0;
  }

  update({ sensors }: StateContext, _command: PlayerCommand, dt: number): CharacterStateName {
    this.elapsed += dt;
    const isAtRest = length(sensors.velocity) < this.tuning.restSpeed;
    const isReady = isAtRest && this.elapsed >= this.tuning.minDownTime;
    return isReady || this.elapsed >= this.tuning.maxDownTime ? 'gettingUp' : 'fallen';
  }

  strength(): BodyStrength {
    return { muscles: this.tuning.limpStrength, upright: 0, support: 0 };
  }
}
