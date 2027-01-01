import { openWebSocket } from '../../network/transport/openWebSocket';
import { createLinkInvitation } from '../../presentation/ui/room/createLinkInvitation';
import type { OnlinePlatform } from './OnlinePlatform';

/** The match has the same address as the page; the web server passes it on to the match server, at `path`. */
export const createWebPlatform = (path: string): OnlinePlatform => ({
  openTransport: openWebSocket,
  serverUrl: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`,
  texts: {
    title: 'Odalar',
    empty: 'Şu an açık oda yok.',
    unreachable: 'Sunucuya ulaşılamıyor, yeniden deneniyor. Sunucuyu "npm run server" başlatır.',
  },
  suggestName: async () => '',
  createInvitation: (_container, address) => createLinkInvitation(() => address.invitation),
  // Invitations are links, and a link opens the page anew.
  onInvitation: () => undefined,
});
