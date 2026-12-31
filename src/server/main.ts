import { createGameConfig } from '../config/GameConfig';
import { createNetworkTuning } from '../config/NetworkTuning';
import { createRoomTuning } from '../config/RoomTuning';
import { startMatchServer } from './startMatchServer';

/** Only this computer can connect. The web server passes players on. */
const HOST = '127.0.0.1';

const settings = { game: createGameConfig(), network: createNetworkTuning(), rules: createRoomTuning() };
const { port } = await startMatchServer(settings, HOST);
console.log(`Maç sunucusu hazır: ${HOST}:${port}`);
