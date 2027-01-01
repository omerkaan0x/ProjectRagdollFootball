import type { MatchRules } from '../../../config/RoomTuning';

export const teamSizeText = (playersPerTeam: number): string => `${playersPerTeam}v${playersPerTeam}`;

export const goalsText = (goals: number): string => `${goals} gol`;

export const matchTimeText = (minutes: number | null): string => (minutes === null ? 'Süresiz' : `${minutes} dakika`);

/** All rules in one line. */
export const rulesText = ({ playersPerTeam, goalsToWin, matchTime }: MatchRules): string =>
  [teamSizeText(playersPerTeam), goalsText(goalsToWin), matchTimeText(matchTime)].join(' · ');
