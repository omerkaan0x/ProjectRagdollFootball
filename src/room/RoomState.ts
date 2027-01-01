import type { MatchRules } from '../config/RoomTuning';
import { TEAMS, type Score, type Team } from '../simulation/Team';
import { placesIn, type RoomSettings } from './RoomSettings';

/** In the lobby everybody picks a team; when all are ready, the host can start the match. */
export type RoomPhase = 'lobby' | 'playing';

export interface RoomMember {
  readonly id: string;
  readonly name: string;
  readonly team: Team | null;
  /** The host does not have to say so: they start the match. */
  readonly isReady: boolean;
  /** Milliseconds, or `null` as long as it has not been measured. */
  readonly ping: number | null;
}

/** What everybody in the room knows about it. Plain, serialisable data. */
export interface RoomState {
  readonly phase: RoomPhase;
  readonly members: readonly RoomMember[];
  /** The member who has opened the room, or whoever has been there for the longest time while they are away. */
  readonly hostId: string | null;
  readonly settings: RoomSettings;
  /** Seconds until the running match is over, or `null` if it has no time limit. */
  readonly timeLeft: number | null;
  /** How the last match ended, until the next one starts. */
  readonly lastScore: Score | null;
}

/** Who is ready while a match is running takes part in it. */
export const isOnPitch = ({ phase }: Pick<RoomState, 'phase'>, { isReady }: RoomMember): boolean =>
  phase === 'playing' && isReady;

/** Why the host cannot start a match yet: a team without players, somebody without a team or somebody who is not ready. */
export type StartObstacle = 'emptyTeam' | 'undecided' | 'notReady';

export const startObstacle = ({ members, hostId }: Pick<RoomState, 'members' | 'hostId'>): StartObstacle | null => {
  if (!TEAMS.every((team) => members.some((member) => member.team === team))) return 'emptyTeam';
  if (members.some(({ team }) => team === null)) return 'undecided';
  return members.every(({ id, isReady }) => isReady || id === hostId) ? null : 'notReady';
};

/** Whether everybody who is there already can stay under these rules. */
export const hasRoomFor = (rules: Pick<MatchRules, 'playersPerTeam'>, members: readonly RoomMember[]): boolean =>
  members.length <= placesIn(rules) &&
  TEAMS.every((team) => members.filter((member) => member.team === team).length <= rules.playersPerTeam);
