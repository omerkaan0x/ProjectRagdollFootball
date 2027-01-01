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
import type { OnlinePlatform } from './platform/OnlinePlatform';
import { rememberName, rememberedName } from './playerNameStore';
import { RoomAddress } from './RoomAddress';
import { rememberRoomKey } from './roomKeyStore';

/** Multiplayer mode: the server runs the match, the browser sends input and only predicts the own player. */
export const startOnline = async (container: HTMLElement, platform: OnlinePlatform): Promise<void> => {
  const config = createGameConfig();
  const network = createNetworkTuning();
  const tickTime = 1 / config.physics.tickRate;
  const predictionTuning = createPredictionTuning();
  const suggestion = rememberedName() || (await platform.suggestName());
  // The game loads while the player is typing.
  const [name, screen, prediction] = await Promise.all([
    askName(container, suggestion),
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
  const lobby = createLobbyScreen(container, { playerName: name, tuning, texts: platform.texts, address, server });
  const room = createRoomScreen(container, {
    screen,
    view,
    input,
    tuning,
    invitation: platform.createInvitation(container, address),
    onLeave: () => lobby.forget(),
    server,
  });
  watchHeldKey('Tab', () => room.isPlaying, (isHeld) => room.holdTable(isHeld));

  platform.onInvitation((code) => lobby.propose(code));

  notice.show('Sunucuya bağlanılıyor…');
  const openTransport = traffic.attachTo(withLag(platform.openTransport, conditions));
  const codec = new SnapshotCodec(footballerSkeleton);
  const connection = new MatchConnection(platform.serverUrl, openTransport, codec, network, {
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
      notice.show(platform.texts.unreachable);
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
      screen.showEmotes(input.emoteChoice);
      screen.render(view.show(seconds(), alpha), input.consumeLook(), frameTime);
    },
  }).start();
};

const seconds = (): number => performance.now() / 1000;
