import { createGameConfig } from '../config/GameConfig';
import { createNetworkTuning } from '../config/NetworkTuning';
import { createPlaybackTuning } from '../config/PlaybackTuning';
import { createPredictionTuning } from '../config/PredictionTuning';
import { KeyboardMouseInput } from '../input/KeyboardMouseInput';
import { SnapshotCodec } from '../network/codec/SnapshotCodec';
import { MatchConnection, type DisconnectReason } from '../network/MatchConnection';
import { createNetworkConditions } from '../network/transport/NetworkConditions';
import { openWebSocket } from '../network/transport/openWebSocket';
import { TrafficMeter } from '../network/transport/TrafficMeter';
import { withLag } from '../network/transport/withLag';
import { createMatchPrediction } from '../prediction/createMatchPrediction';
import { PlaybackClock } from '../presentation/playback/PlaybackClock';
import { SnapshotBuffer } from '../presentation/playback/SnapshotBuffer';
import { Notice } from '../presentation/ui/Notice';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import { GameLoop } from './GameLoop';
import { GameScreen } from './GameScreen';
import { NetworkMonitor } from './NetworkMonitor';
import { OnlineView } from './OnlineView';

const DISCONNECT_TEXTS: Readonly<Record<DisconnectReason, string>> = {
  full: 'Maç dolu. Yer açılınca katılacaksın.',
  unreachable: 'Sunucuya ulaşılamıyor, yeniden deneniyor. Sunucuyu "npm run server" başlatır.',
};

/** Multiplayer mode: the server runs the match, the browser sends input and only predicts the own player. */
export const startOnline = async (container: HTMLElement): Promise<void> => {
  const config = createGameConfig();
  const network = createNetworkTuning();
  const tickTime = 1 / config.physics.tickRate;
  const predictionTuning = createPredictionTuning();
  const [screen, prediction] = await Promise.all([
    GameScreen.create(container, config),
    createMatchPrediction(config, predictionTuning),
  ]);
  const notice = new Notice(container);
  const input = new KeyboardMouseInput(screen.canvas);
  const clock = new PlaybackClock(createPlaybackTuning(), network.ticksPerSnapshot * tickTime);
  const view = new OnlineView(new SnapshotBuffer(tickTime, clock), prediction);
  const conditions = createNetworkConditions();
  const traffic = new TrafficMeter();
  const monitor = import.meta.env.DEV ? new NetworkMonitor({ clock, traffic, prediction }, conditions, predictionTuning) : null;

  notice.show('Maça bağlanılıyor…');
  const openTransport = traffic.attachTo(withLag(openWebSocket, conditions));
  const codec = new SnapshotCodec(footballerSkeleton);
  const connection = new MatchConnection(matchUrl(network.path), openTransport, codec, network.retryDelay, {
    onJoin: (playerId) => {
      view.join(playerId);
      screen.follow(playerId);
    },
    onSnapshot: (snapshot, acknowledged) => {
      view.receive(snapshot, acknowledged, seconds());
      notice.show(snapshot.characters.length < 2 ? 'Rakip bekleniyor' : '');
    },
    onDisconnect: (reason) => {
      view.leave();
      notice.show(DISCONNECT_TEXTS[reason]);
    },
    onPong: monitor?.reportPing,
  });
  connection.open();
  monitor?.watch(connection);

  new GameLoop(tickTime, {
    tick: () => {
      const command = input.sample(screen.aimYaw);
      connection.send(view.tick(command, seconds()), command);
    },
    render: (alpha, frameTime) =>
      screen.render(view.show(seconds(), alpha), input.consumeLook(frameTime), frameTime),
  }).start();
};

const seconds = (): number => performance.now() / 1000;

/** The match has the same address as the page; the web server passes it on. */
const matchUrl = (path: string): string =>
  `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;
