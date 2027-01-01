import type { AcrobaticsTuning } from '../../../config/AcrobaticsTuning';
import type { PlayerCommand } from '../../PlayerCommand';
import { launch } from '../launch';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

/** A strike for which the whole body flies. It ends on the ground, wherever that is. */
export class AcrobaticState implements CharacterState {
  readonly name = 'acrobatic';
  readonly isControllable = false;
  readonly finishesStrike = true;
  readonly standProgress = 0;
  private elapsed = 0;
  private landedFor = 0;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly tuning: AcrobaticsTuning,
  ) {}

  enter({ ragdoll, strikes }: StateContext): void {
    this.elapsed = this.landedFor = 0;
    launch(ragdoll, strikes.takeLeap());
  }

  update({ sensors }: StateContext, _command: PlayerCommand, dt: number): CharacterStateName {
    const { minFlightTime, maxFlightTime, landingHeight, restTime } = this.tuning;
    this.elapsed += dt;
    const isDown = this.elapsed > minFlightTime && sensors.pelvis.position.y < landingHeight;
    if (isDown || this.landedFor > 0) this.landedFor += dt;
    return this.landedFor > restTime || this.elapsed > maxFlightTime ? 'gettingUp' : 'acrobatic';
  }

  /** Nothing carries the body, but the muscles and the balance of the player still turn it. */
  strength(): BodyStrength {
    return this.landedFor > 0
      ? { muscles: this.tuning.landingStrength, upright: 0, support: 0 }
      : { muscles: 1, upright: 1, support: 0 };
  }
}
