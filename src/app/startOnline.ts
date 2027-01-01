import { createGameConfig } from '../config/GameConfig';
import { createNetworkTuning } from '../config/NetworkTuning';
import { createPlaybackTuning } from '../config/PlaybackTuning';
import { createPredictionTuning } from '../config/PredictionTuning';
import { createRoomTuning } from '../config/RoomTuning';
import { KeyboardMouseInput } from '../input/KeyboardMouseInput';
import { watchHeldKey } from '../input/watchHeldKey';
import { SnapshotCodec } from '../network/codec/SnapshotCodec';
import { MatchConnection } from '../network/MatchConnection';
import { createNetworkConditions } from '../network/transport/NetworkConditions';
import { openWebSocket } from '../network/transport/openWebSocket';
import { TrafficMeter } from '../network/transport/TrafficMeter';
import { withLag } from '../network/transport/withLag';
import { createMatchPrediction } from '../prediction/createMatchPrediction';
import { PlaybackClock } from '../presentation/playback/PlaybackClock';
import { SnapshotBuffer } from '../presentation/playback/SnapshotBuffer';
import { Notice } from '../presentation/ui/Notice';
import { askName } from '../presentation/ui/room/askName';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import { createLobbyScreen } from './createLobbyScreen';
import { createRoomScreen } from './createRoomScreen';
import { GameLoop } from './GameLoop';
import { GameScreen } from './GameScreen';
import { NetworkMonitor } from './NetworkMonitor';
import { OnlineView } from './OnlineView';
import { rememberName, rememberedName } from './playerNameStore';
import { RoomAddress } from './RoomAddress';
import { rememberRoomKey } from './roomKeyStore';

const UNREACHABLE = 'Sunucuya ulaşılamıyor, yeniden deneniyor. Sunucuyu "npm run server" başlatır.';

/** Multiplayer mode: the server runs the match, the browser sends input and only predicts the own player. */
export const startOnline = async (container: HTMLElement): Promise<void> => {
  const config = createGameConfig();
  const network = createNetworkTuning();
  const tickTime = 1 / config.physics.tickRate;
  const predictionTuning = createPredictionTuning();
  // The game loads while the player is typing.
  const [name, screen, prediction] = await Promise.all([
    askName(container, rememberedName()),
    GameScreen.create(container, config, [['Tab', 'Oyuncular ve ping']]),
    createMatchPrediction(config, predictionTuning),
  ]);
  rememberName(name);
  const notice = new Notice(container);
  const input = new KeyboardMouseInput(screen.canvas, { KeyH: () => screen.toggleControls() });
  const clock = new PlaybackClock(createPlaybackTuning());
  const view = new OnlineView(new SnapshotBuffer(tickTime, clock), prediction);
  const conditions = createNetworkConditions();
  const traffic = new TrafficMeter();
  const monitor = import.meta.env.DEV ? new NetworkMonitor({ clock, traffic, prediction }, conditions, predictionTuning) : null;

  const tuning = createRoomTuning();
  const address = new RoomAddress(window);
  const server = (): MatchConnection => connection;
  const lobby = createLobbyScreen(container, { playerName: name, tuning, address, server });
  const room = createRoomScreen(container, {
    screen,
    view,
    input,
    tuning,
    invitation: () => address.invitation,
    onLeave: () => lobby.forget(),
    server,
  });
  watchHeldKey('Tab', () => room.isPlaying, (isHeld) => room.holdTable(isHeld));

  notice.show('Sunucuya bağlanılıyor…');
  const openTransport = traffic.attachTo(withLag(openWebSocket, conditions));
  const codec = new SnapshotCodec(footballerSkeleton);
  const connection = new MatchConnection(matchUrl(network.path), openTransport, codec, network, {
    onRooms: (rooms) => {
      notice.show('');
      room.leave();
      lobby.update(rooms);
    },
    onRefuse: (reason) => {
      room.leave();
      lobby.refuse(reason);
    },
    onEnter: (code, key) => {
      if (key) rememberRoomKey(code, key);
      lobby.enter(code);
    },
    onJoin: (playerId) => {
      room.join(playerId);
      connection.introduce(name);
    },
    onRoom: (state) => room.update(state),
    onSnapshot: (snapshot, acknowledged) => view.receive(snapshot, acknowledged, seconds()),
    onDisconnect: () => {
      room.leave();
      lobby.hide();
      notice.show(UNREACHABLE);
    },
    onPong: monitor?.reportPing,
  });
  connection.open();
  setInterval(() => connection.ping(), network.pingInterval * 1000);
  monitor?.start();

  new GameLoop(tickTime, {
    tick: () => {
      const { sequence, command } = view.tick(input.sample(screen.aimYaw), seconds());
      if (room.isPlaying) connection.send(sequence, command);
    },
    render: (alpha, frameTime) => {
      screen.askForMouse(input.isMouseMissing);
      screen.render(view.show(seconds(), alpha), input.consumeLook(), frameTime);
    },
  }).start();
};

const seconds = (): number => performance.now() / 1000;

/** The match has the same address as the page; the web server passes it on. */
const matchUrl = (path: string): string =>
  `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;
