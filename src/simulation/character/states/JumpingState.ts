import { vec3 } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import { PART_NAMES } from '../../ragdoll/SkeletonDefinition';
import type { JumpController } from '../jump/JumpController';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

/** From bending the knees until the landing is absorbed. In the air only momentum and gravity move the body. */
export class JumpingState implements CharacterState {
  readonly name = 'jumping';
  readonly isControllable = true;
  readonly standProgress = 1;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly jump: JumpController,
  ) {}

  enter(): void {
    this.jump.start();
  }

  exit(): void {
    this.jump.stop();
  }

  update({ balance, sensors, ragdoll, strikes }: StateContext, _command: PlayerCommand, dt: number): CharacterStateName {
    balance.update(sensors.blow, sensors.chestUp, dt);
    this.jump.update({ isNearGround: sensors.airTime === 0, verticalSpeed: sensors.velocity.y }, dt);
    if (balance.balance <= 0 || balance.isTilted || this.jump.isStuckInAir) return 'fallen';
    if (strikes.isLeaping) return 'acrobatic';
    this.push(ragdoll);
    return this.jump.phase === 'finished' ? 'balanced' : 'jumping';
  }

  strength({ balance }: StateContext): BodyStrength {
    const { steadiness } = balance;
    return { muscles: steadiness, upright: steadiness, support: this.jump.isTouchingGround ? steadiness : 0 };
  }

  /** Lifts every part equally, so that the joints are not strained. */
  private push(ragdoll: Ragdoll): void {
    const acceleration = this.jump.pushAcceleration;
    if (acceleration === 0) return;
    PART_NAMES.map((name) => ragdoll.part(name)).forEach((part) =>
      part.addForce(vec3(0, part.mass * acceleration, 0)),
    );
  }
}
