import { createGameConfig } from '../config/GameConfig';
import { createLobbyTuning } from '../config/LobbyTuning';
import { createNetworkTuning } from '../config/NetworkTuning';
import { startMatchServer } from './startMatchServer';

/** Only this computer can connect. The web server passes players on. */
const HOST = '127.0.0.1';

const settings = { game: createGameConfig(), network: createNetworkTuning(), lobby: createLobbyTuning() };
// The build puts both entry points next to each other.
const { port } = await startMatchServer(settings, { host: HOST, roomWorker: new URL('./roomWorker.js', import.meta.url) });
console.log(`Maç sunucusu hazır: ${HOST}:${port}`);
