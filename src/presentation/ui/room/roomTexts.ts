import { startObstacle, type RoomMember, type RoomState } from '../../../room/RoomState';
import type { Team } from '../../../simulation/Team';

export const TEAM_NAMES: Readonly<Record<Team, string>> = { home: 'Kırmızı takım', away: 'Sarı takım' };

export const titleOf = ({ phase, lastScore }: Pick<RoomState, 'phase' | 'lastScore'>): string => {
  if (phase === 'playing') return 'Maç sürüyor';
  if (!lastScore) return 'Takımını seç';
  const { home, away } = lastScore;
  const score = `${Math.max(home, away)} – ${Math.min(home, away)}`;
  return home === away ? `Berabere: ${score}` : `${TEAM_NAMES[home > away ? 'home' : 'away']} kazandı: ${score}`;
};

/** What the player can do next, or whom everybody is waiting for. */
export const statusOf = (room: RoomState, own: RoomMember): string => {
  const { phase, members, hostId } = room;
  const isHost = own.id === hostId;
  if (!own.team) return phase === 'playing' ? 'Maça girmek için takım seç.' : 'Oynamak için bir takıma katıl.';
  if (phase === 'playing') return 'İstediğin zaman maça girebilirsin.';
  switch (startObstacle(room)) {
    case 'emptyTeam':
      return 'İki takımda da en az bir oyuncu olmalı.';
    case 'undecided':
      return `Takım seçmesi bekleniyor: ${namesOf(members.filter(({ team }) => !team))}`;
    case 'notReady':
      return own.isReady || isHost
        ? `Hazır vermesi bekleniyor: ${namesOf(members.filter(({ id, isReady }) => !isReady && id !== hostId))}`
        : "Hazır olunca Hazırım'a bas.";
    case null:
      return isHost ? 'Herkes hazır. Maçı başlatabilirsin.' : `Herkes hazır. Maçı ${namesOf(members.filter(({ id }) => id === hostId))} başlatacak.`;
  }
};

/** What the menu shows next to the name of a player. */
export const readinessOf = ({ hostId, phase }: RoomState, { id, isReady }: RoomMember): { mark: string; isGood: boolean } => {
  if (phase === 'playing') return { mark: isReady ? 'Oynuyor' : 'Bekliyor', isGood: isReady };
  if (id === hostId) return { mark: 'Oda sahibi', isGood: false };
  return { mark: isReady ? 'Hazır' : 'Bekliyor', isGood: isReady };
};

export const pingText = (ping: number | null): string => (ping === null ? '–' : `${ping} ms`);

/** "4:05" */
export const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const namesOf = (members: readonly RoomMember[]): string => members.map(({ name }) => name).join(', ');
