import { createGameConfig } from '../../config/GameConfig';
import { createLobbyTuning } from '../../config/LobbyTuning';
import { createNetworkTuning } from '../../config/NetworkTuning';
import { createPeerTuning } from '../../config/PeerTuning';
import type { ClientMessage } from '../../network/messages';
import { parseClientMessage } from '../../network/parseClientMessage';
import type { Seat } from '../../server/lobby/RunningRoom';
import { openLobby } from '../../server/openLobby';
import { shortenWakeInterval } from '../../server/wakeInterval';
import type { LobbyId, Platform } from '../platform/Platform';
import { PeerLobby } from '../rooms/PeerLobby';
import type { Answers, Question, ToService, ToWindow } from './protocol';

/** A platform that has to be closed at the end. */
export interface OpenPlatform extends Platform {
  close(): void;
}

export interface ServiceSetup {
  /** `null` while the platform is not running. It is asked again until it is there. */
  readonly openPlatform: (onClosed: () => void) => OpenPlatform | null;
  /** The room with which the game was started. */
  readonly firstLobby: LobbyId | null;
  /** See `RoomAdvert`. */
  readonly build: string;
  readonly roomWorker: URL;
}

export interface Service {
  receive(message: ToService): void;
  /** Says goodbye to everybody. */
  end(): void;
}

interface Session {
  readonly platform: OpenPlatform;
  readonly lobby: PeerLobby;
}

/** Everything behind the window: connects the page with friends, and runs the matches of this player's own rooms. */
export const startService = (
  { openPlatform, firstLobby, build, roomWorker }: ServiceSetup,
  tell: (message: ToWindow) => void,
): Service => {
  const settings = {
    game: createGameConfig(),
    network: createNetworkTuning(),
    // Every room has a lobby of its own, which ends with it.
    lobby: { ...createLobbyTuning(), maxRooms: 1 },
  };
  // For guests as well: it also decides how soon their messages are noticed.
  const wakeInterval = shortenWakeInterval();
  const seats = new Map<number, Seat<ClientMessage>>();
  let session: Session | null = null;

  const endSession = (): void => {
    for (const [visit, seat] of seats) {
      // Says goodbye to the others, which is only possible as long as the platform is there.
      seat.leave();
      tell({ type: 'hangUp', visit });
    }
    seats.clear();
    session?.platform.close();
    session = null;
  };
  const openSession = (): Session | null => {
    if (session) return session;
    const platform = openPlatform(endSession);
    if (!platform) return null;
    platform.friends.listen({
      onInvited: () => tell({ type: 'invited' }),
      onFollow: () => tell({ type: 'followed' }),
    });
    const openHost = () => openLobby(settings, { roomWorker, wakeInterval });
    const lobby = new PeerLobby(
      { platform, openHost, build, tuning: createPeerTuning() },
      {
        onInvitation: (code) => tell({ type: 'invitation', code }),
        onPageMissing: () => tell({ type: 'pageMissing' }),
      },
    );
    return (session = { platform, lobby });
  };

  const enter = (visit: number): void => {
    const lobby = openSession()?.lobby;
    if (lobby) seats.set(visit, lobby.enter({ send: (data) => tell({ type: 'data', visit, data }) }));
    else tell({ type: 'hangUp', visit });
  };
  const answers: { readonly [Name in Question]: (friend: string) => Answers[Name] } = {
    ownName: () => openSession()?.platform.friends.ownName ?? '',
    friends: () => session?.platform.friends.online ?? [],
    // Only to those who are in the list.
    invite: (id) => (session?.platform.friends.online.some((friend) => friend.id === id) && session.lobby.invite(id)) ?? false,
  };

  // Not only for online matches: this way the player can accept an invitation while practising.
  const lobby = openSession()?.lobby;
  if (firstLobby) lobby?.follow(firstLobby);

  return {
    receive: (message) => {
      switch (message.type) {
        case 'enter':
          return enter(message.visit);
        case 'message': {
          const parsed = parseClientMessage(message.text);
          return parsed ? seats.get(message.visit)?.receive(parsed) : undefined;
        }
        case 'leave':
          seats.get(message.visit)?.leave();
          return void seats.delete(message.visit);
        case 'ask':
          return tell({ type: 'answer', call: message.call, answer: answers[message.question](message.friend) });
      }
    },
    end: endSession,
  };
};
