import type { Vec3 } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import type { BalanceMonitor } from '../BalanceMonitor';
import type { BodySensors } from '../BodySensors';
import type { Heading } from '../Heading';
import type { MotionLayer } from '../motion/MotionLayer';

export type CharacterStateName = 'balanced' | 'jumping' | 'sliding' | 'fallen' | 'gettingUp';

export interface StateContext {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly balance: BalanceMonitor;
  readonly heading: Heading;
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
  readonly standProgress: number;
  /** Set while the move itself decides how fast the body goes, instead of the player. */
  readonly ownVelocity?: Vec3;
  enter(context: StateContext): void;
  /** Undoes what must not outlast the state. */
  exit?(): void;
  /** Returns the state for the next tick; its own name means no change. */
  update(context: StateContext, command: PlayerCommand, dt: number): CharacterStateName;
  strength(context: StateContext): BodyStrength;
}
