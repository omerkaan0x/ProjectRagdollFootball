import { createFriendInvitation } from '../../presentation/ui/friends/createFriendInvitation';
import { cleanName } from '../../room/playerName';
import type { DesktopBridge } from '../../shared/DesktopBridge';
import type { OnlinePlatform } from './OnlinePlatform';

/** `WebSocket` has numbers for the reasons why a line ends. This is the one for "no reason known". */
const NO_REASON = 1005;

/** Friends are found and reached through Steam. */
export const createDesktopPlatform = (desktop: DesktopBridge): OnlinePlatform => ({
  openTransport: (_url, { onMessage, onClose }) => desktop.openLine(onMessage, () => onClose(NO_REASON)),
  serverUrl: '',
  texts: {
    title: 'Arkadaşlarının odaları',
    empty: 'Şu an oda kuran arkadaşın yok. Sen kur, onları davet et.',
    unreachable: "Steam'e ulaşılamıyor. Steam'i aç ve giriş yap, oyun kendiliğinden bağlanır.",
  },
  suggestName: async () => cleanName(await desktop.ownName()),
  createInvitation: (container) => createFriendInvitation(container, desktop),
  onInvitation: (listener) => desktop.onInvitation(listener),
});
