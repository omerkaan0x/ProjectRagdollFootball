import { TEAMS, type Score, type Team } from '../simulation/Team';

/** In the lobby everybody picks a team; the match starts when all are ready. */
export type RoomPhase = 'lobby' | 'playing';

export interface RoomMember {
  readonly id: string;
  readonly name: string;
  readonly team: Team | null;
  readonly isReady: boolean;
  /** Milliseconds, or `null` as long as it has not been measured. */
  readonly ping: number | null;
}

/** What everybody in the room knows about it. Plain, serialisable data. */
export interface RoomState {
  readonly phase: RoomPhase;
  readonly members: readonly RoomMember[];
  /** How the last match ended, until the next one starts. */
  readonly lastScore: Score | null;
}

/** Who is ready while a match is running takes part in it. */
export const isOnPitch = ({ phase }: Pick<RoomState, 'phase'>, { isReady }: RoomMember): boolean =>
  phase === 'playing' && isReady;

/** Why a match cannot start yet: a team without players, somebody without a team or somebody who is not ready. */
export type StartObstacle = 'emptyTeam' | 'undecided' | 'notReady';

export const startObstacle = (members: readonly RoomMember[]): StartObstacle | null => {
  if (!TEAMS.every((team) => members.some((member) => member.team === team))) return 'emptyTeam';
  if (members.some(({ team }) => team === null)) return 'undecided';
  return members.every(({ isReady }) => isReady) ? null : 'notReady';
};
