import type { MatchRules } from '../config/RoomTuning';
import { TEAMS } from '../simulation/Team';

/** What the host of a room decides. Plain, serialisable data. */
export interface RoomSettings extends MatchRules {
  readonly name: string;
}

export const placesIn = ({ playersPerTeam }: Pick<MatchRules, 'playersPerTeam'>): number => playersPerTeam * TEAMS.length;
