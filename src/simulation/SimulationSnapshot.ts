import type { Transform, Vec3 } from '../shared/math';
import type { CharacterStateName } from './character/states/CharacterState';
import type { Team } from './Team';

export interface CharacterSnapshot {
  readonly id: string;
  readonly team: Team;
  readonly state: CharacterStateName;
  readonly balance: number;
  /** 0 to 1 while charging a shot. */
  readonly shotPower: number;
  readonly heading: number;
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
  readonly score: Readonly<Record<Team, number>>;
  /** The team that just scored, until the ball is back in play. */
  readonly celebrating: Team | null;
}
