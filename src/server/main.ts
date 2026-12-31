import { createGameConfig } from '../config/GameConfig';
import { createNetworkTuning } from '../config/NetworkTuning';
import { startMatchServer } from './startMatchServer';

/** Only this computer can connect. The web server passes players on. */
const HOST = '127.0.0.1';

const { port } = await startMatchServer(createGameConfig(), createNetworkTuning(), HOST);
console.log(`Maç sunucusu hazır: ${HOST}:${port}`);
