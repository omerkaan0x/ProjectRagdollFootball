import type { FallTuning } from '../../../config/RagdollTuning';
import {
  UNIT_Y,
  UNIT_Z,
  ZERO,
  dampFactor,
  horizontal,
  length,
  lerp,
  rotate,
  scale,
  smoothstep,
  type Vec3,
} from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import { yawOf } from '../Heading';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

/** m/s up to which a body counts as lying still, and from which its momentum fully helps to get up. */
const RESTING_SPEED = 1;
const ROLLING_SPEED = 2.5;
/** How alert somebody is who went to the ground on purpose and has come to rest: without momentum, but in control. */
const DELIBERATE_ALERTNESS = 0.6;
const DELIBERATE_STATES: readonly CharacterStateName[] = ['sliding', 'emoting'];
/** Share of the time in which an alert player only sits up. */
const SIT_UP_SHARE = 0.2;
/** Share of the momentum that is lost per second. */
const MOMENTUM_LOSS = 0.9;

export class GettingUpState implements CharacterState {
  readonly name = 'gettingUp';
  readonly isControllable = false;
  private elapsed = 0;
  /** What is left of the speed with which the player came in. */
  private momentum = ZERO;
  private duration = 1;
  /** 0 = has been lying limp, 1 = comes out of a move and never lost control of the body. */
  private alertness = 0;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly tuning: FallTuning,
  ) {}

  get standProgress(): number {
    return Math.min(1, this.elapsed / this.duration);
  }

  get ownVelocity(): Vec3 {
    return this.momentum;
  }

  enter({ heading, balance, sensors }: StateContext, previous: CharacterStateName): void {
    this.elapsed = 0;
    balance.reset();

    const rolling = smoothstep(RESTING_SPEED, ROLLING_SPEED, length(horizontal(sensors.velocity)));
    this.alertness = DELIBERATE_STATES.includes(previous) ? Math.max(DELIBERATE_ALERTNESS, rolling) : rolling;
    this.momentum = scale(horizontal(sensors.velocity), this.alertness);
    this.duration = lerp(this.tuning.getUpTime, this.tuning.rollUpTime, this.alertness);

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
    this.momentum = scale(this.momentum, 1 - dampFactor(MOMENTUM_LOSS, dt));
    balance.update(sensors.blow, sensors.chestUp, dt);
    if (balance.balance <= 0) return 'fallen';
    if (this.standProgress < 1) return 'gettingUp';
    balance.reset();
    return 'balanced';
  }

  strength(): BodyStrength {
    const { limpStrength } = this.tuning;
    const progress = this.standProgress;
    return {
      muscles: lerp(Math.max(limpStrength, this.alertness), 1, smoothstep(0, 0.4, progress)),
      upright: lerp(this.alertness, 1, smoothstep(0, 0.55, progress)),
      // The upper body comes up first. Lifting the hips at the same time would leave it hanging behind.
      support: smoothstep(SIT_UP_SHARE * this.alertness, 0.45, progress),
    };
  }
}
