import type { Vec3 } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import type { BalanceMonitor } from '../BalanceMonitor';
import type { BodySensors } from '../BodySensors';
import type { Heading } from '../Heading';
import type { MotionLayer } from '../motion/MotionLayer';
import type { StrikeController } from '../strike/StrikeController';

export type CharacterStateName = 'balanced' | 'jumping' | 'sliding' | 'fallen' | 'gettingUp' | 'acrobatic' | 'emoting';

export interface StateContext {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly balance: BalanceMonitor;
  readonly heading: Heading;
  readonly strikes: StrikeController;
}

/** How strongly the body is held up in the current state. All values are 0 to 1. */
export interface BodyStrength {
  readonly muscles: number;
  readonly upright: number;
  readonly support: number;
}

export interface CharacterState {
  readonly name: CharacterStateName;
  readonly layers: readonly MotionLayer[];
  /** Whether the player can walk, turn and shoot. */
  readonly isControllable: boolean;
  /** Whether a strike that has begun goes on although the player cannot control the body. */
  readonly finishesStrike?: boolean;
  readonly standProgress: number;
  /** Set while the move itself decides how fast the body goes, instead of the player. */
  readonly ownVelocity?: Vec3;
  /** `command` is the one that has led to this state. */
  enter(context: StateContext, previous: CharacterStateName, command: PlayerCommand): void;
  /** Undoes what must not outlast the state. */
  exit?(): void;
  /** Returns the state for the next tick; its own name means no change. */
  update(context: StateContext, command: PlayerCommand, dt: number): CharacterStateName;
  strength(context: StateContext): BodyStrength;
}
