import { UNIT_Z, add, dot, rotate, rotationY, scale, sub, type Vec3 } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyGrip } from '../slide/BodyGrip';
import type { SlideController } from '../slide/SlideController';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

/** Share of the normal friction. The speed comes from `SlideController`, so the grass must not brake as well. */
const SLIDING_GRIP = 0.05;
/** Seconds ahead for which the place of the feet decides which leg to stretch. */
const STEP_PREVIEW = 0.08;

/** Feet first over the grass. The direction is fixed at the start; afterwards the player has to get up. */
export class SlidingState implements CharacterState {
  readonly name = 'sliding';
  readonly isControllable = false;
  readonly standProgress = 0;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly slide: SlideController,
    private readonly grip: BodyGrip,
  ) {}

  get ownVelocity(): Vec3 {
    return this.slide.velocity;
  }

  /** Stretches the leg that is on its way forward: the other one carries the body and would be late. */
  enter({ heading, sensors, ragdoll }: StateContext): void {
    const forward = rotate(rotationY(heading.yaw), UNIT_Z);
    const [left, right] = (['footL', 'footR'] as const).map((name) => {
      const foot = ragdoll.part(name);
      return add(foot.position(), scale(foot.linearVelocity(), STEP_PREVIEW));
    }) as [Vec3, Vec3];
    const leftAhead = dot(sub(left, right), forward);
    this.slide.start(forward, sensors.velocity, sensors.blow.runUp, leftAhead > 0 ? 'left' : 'right');
  }

  update(_context: StateContext, _command: PlayerCommand, dt: number): CharacterStateName {
    this.slide.advance(dt);
    // Again on every tick, because dribbling may have just given a boot its grip back.
    this.grip.set(SLIDING_GRIP);
    return this.slide.isFinished ? 'gettingUp' : 'sliding';
  }

  exit(): void {
    this.grip.set(1);
  }

  strength(): BodyStrength {
    return { muscles: 1, upright: 1, support: 1 };
  }
}
