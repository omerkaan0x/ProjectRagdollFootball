import type { Transform, Vec3 } from '../shared/math';
import type { CharacterStateName } from './character/states/CharacterState';
import type { Score, Team } from './Team';

export interface CharacterSnapshot {
  readonly id: string;
  readonly team: Team;
  readonly state: CharacterStateName;
  readonly balance: number;
  /** 0 to 1 while charging a shot. */
  readonly shotPower: number;
  readonly heading: number;
  /** 0 to 1: how far the current stride has got, which tells what foot is on the ground. */
  readonly stride: number;
  /** World transforms in the order of `PART_NAMES`. */
  readonly parts: readonly Transform[];
}

export interface BallSnapshot extends Transform {
  readonly velocity: Vec3;
  /** Angular velocity. */
  readonly spin: Vec3;
}

/** Everything a renderer or a network client needs to show one tick. Plain, serialisable data. */
export interface SimulationSnapshot {
  readonly tick: number;
  readonly characters: readonly CharacterSnapshot[];
  readonly ball: BallSnapshot;
  /** The id of the player who has the ball, or `null` while it belongs to nobody. */
  readonly owner: string | null;
  readonly score: Score;
  /** The team that just scored, until the ball is back in play. */
  readonly celebrating: Team | null;
  /** How often everybody has been put back to their places after a goal. Nobody has walked there when this changes. */
  readonly kickOffs: number;
}
