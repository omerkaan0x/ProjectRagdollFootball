import { startObstacle, type RoomMember, type RoomState } from '../../../room/RoomState';
import type { Team } from '../../../simulation/Team';

export const TEAM_NAMES: Readonly<Record<Team, string>> = { home: 'Kırmızı takım', away: 'Sarı takım' };

export const titleOf = ({ phase, lastScore }: RoomState): string => {
  if (phase === 'playing') return 'Maç sürüyor';
  if (!lastScore) return 'Takımını seç';
  const { home, away } = lastScore;
  return `${TEAM_NAMES[home > away ? 'home' : 'away']} kazandı: ${Math.max(home, away)} – ${Math.min(home, away)}`;
};

/** What the player can do next, or whom everybody is waiting for. */
export const statusOf = ({ phase, members }: RoomState, own: RoomMember): string => {
  if (!own.team) return phase === 'playing' ? 'Maça girmek için takım seç.' : 'Oynamak için bir takıma katıl.';
  if (phase === 'playing') return 'Hazır verince maça girersin.';
  switch (startObstacle(members)) {
    case 'emptyTeam':
      return 'İki takımda da en az bir oyuncu olmalı.';
    case 'undecided':
      return `Takım seçmesi bekleniyor: ${namesOf(members.filter(({ team }) => !team))}`;
    case 'notReady':
      return own.isReady
        ? `Hazır vermesi bekleniyor: ${namesOf(members.filter(({ isReady }) => !isReady))}`
        : 'Herkes hazır verince maç başlar.';
    case null:
      return 'Maç başlıyor…';
  }
};

export const pingText = (ping: number | null): string => (ping === null ? '–' : `${ping} ms`);

export const namesOf = (members: readonly RoomMember[]): string => members.map(({ name }) => name).join(', ');
