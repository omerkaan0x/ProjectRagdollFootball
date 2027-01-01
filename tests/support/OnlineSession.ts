import { OnlineView } from '../../src/app/OnlineView';
import { createGameConfig } from '../../src/config/GameConfig';
import { createPlaybackTuning } from '../../src/config/PlaybackTuning';
import { createStrikeClaimTuning } from '../../src/config/StrikeClaimTuning';
import { createPredictionTuning, type PredictionTuning } from '../../src/config/PredictionTuning';
import { decodeUpdate } from '../../src/network/codec/matchUpdate';
import { SnapshotCodec } from '../../src/network/codec/SnapshotCodec';
import { decodeServerMessage, encode } from '../../src/network/messages';
import { LagModel } from '../../src/network/transport/LagModel';
import { createNetworkConditions, type NetworkConditions } from '../../src/network/transport/NetworkConditions';
import { createMatchPrediction } from '../../src/prediction/createMatchPrediction';
import type { MatchPrediction } from '../../src/prediction/MatchPrediction';
import { PlaybackClock } from '../../src/presentation/playback/PlaybackClock';
import { SnapshotBuffer } from '../../src/presentation/playback/SnapshotBuffer';
import { LiveMatch } from '../../src/server/LiveMatch';
import { StrikeReferee } from '../../src/server/StrikeReferee';
import { createMatch } from '../../src/simulation/createMatch';
import type { MatchSimulation } from '../../src/simulation/MatchSimulation';
import { IDLE_COMMAND, type PlayerCommand } from '../../src/simulation/PlayerCommand';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import type { CharacterSnapshot, SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';
import { TEAMS } from '../../src/simulation/Team';

const TICK = 1 / 60;

export interface SessionOptions {
  readonly players?: number;
  readonly conditions?: Partial<NetworkConditions>;
  readonly tuning?: Partial<PredictionTuning>;
  readonly seed?: number;
}

/** Messages on their way, in simulated time. */
class Wire<Message> {
  private readonly travelling: { readonly at: number; readonly message: Message }[] = [];

  constructor(private readonly lag: LagModel) {}

  send(message: Message, now: number): void {
    this.travelling.push({ at: this.lag.arrivalOf(now), message });
  }

  arrived(now: number): Message[] {
    const count = this.travelling.findIndex(({ at }) => at > now);
    return this.travelling.splice(0, count < 0 ? this.travelling.length : count).map(({ message }) => message);
  }
}

export class OnlineClient {
  id = '';
  /** What is on the screen at the moment. */
  screen: SimulationSnapshot | null = null;
  private readonly codec = new SnapshotCodec(footballerSkeleton);

  constructor(
    readonly up: Wire<readonly [number, PlayerCommand]>,
    readonly down: Wire<string | Uint8Array>,
    private readonly view: OnlineView,
    readonly prediction: MatchPrediction,
  ) {}

  get player(): CharacterSnapshot {
    return this.screen!.characters.find(({ id }) => id === this.id)!;
  }

  frame(command: PlayerCommand, now: number): void {
    for (const data of this.down.arrived(now)) this.receive(data, now);
    const sent = this.view.tick(command, now);
    this.up.send([sent.sequence, sent.command], now);
    this.screen = this.view.show(now, 1);
  }

  private receive(data: string | Uint8Array, now: number): void {
    if (typeof data === 'string') {
      const message = decodeServerMessage(data);
      if (message.type === 'welcome') this.view.join((this.id = message.playerId));
      return;
    }
    const { snapshot, acknowledged } = decodeUpdate(data);
    this.view.receive(this.codec.decode(snapshot), acknowledged, now);
  }
}

/** A real match on a server and real clients with an imitated connection, faster than real time and repeatable. */
export class OnlineSession {
  private now = 0;

  private constructor(
    readonly match: MatchSimulation,
    private readonly live: LiveMatch,
    readonly clients: readonly OnlineClient[],
  ) {}

  static async create({ players = 1, conditions, tuning, seed = 1 }: SessionOptions = {}): Promise<OnlineSession> {
    const match = await createMatch(createGameConfig());
    const live = new LiveMatch(match, new SnapshotCodec(footballerSkeleton), 18, new StrikeReferee(createStrikeClaimTuning()));
    const network = { ...createNetworkConditions(), ...conditions };
    let state = seed * 7919 + 1;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const clients: OnlineClient[] = [];
    for (let i = 0; i < players; i++) {
      const config = createGameConfig();
      const prediction = await createMatchPrediction(config, { ...createPredictionTuning(), ...tuning });
      const clock = new PlaybackClock(createPlaybackTuning());
      const view = new OnlineView(new SnapshotBuffer(TICK, clock), prediction);
      const client = new OnlineClient(
        new Wire(new LagModel(network, random)),
        new Wire(new LagModel(network, random)),
        view,
        prediction,
      );
      clients.push(client);
    }
    clients.forEach((client, index) => {
      client.id = String(index + 1);
      client.down.send(encode({ type: 'welcome', playerId: client.id }), 0);
      live.enter(client.id, TEAMS[index % TEAMS.length]!);
    });
    return new OnlineSession(match, live, clients);
  }

  /** One command per client; clients without one stand still. */
  run(seconds: number, commands: readonly Partial<PlayerCommand>[] = [], onFrame?: () => void): void {
    for (let i = Math.round(seconds / TICK); i > 0; i--) {
      this.now += TICK;
      this.clients.forEach((client, index) => client.frame({ ...IDLE_COMMAND, ...commands[index] }, this.now));
      for (const client of this.clients) {
        for (const [sequence, command] of client.up.arrived(this.now)) this.live.receive(client.id, sequence, command);
      }
      this.live.step();
      this.sendUpdates();
      onFrame?.();
    }
  }

  onServer(client: OnlineClient): CharacterSnapshot {
    return this.match.snapshot().characters.find(({ id }) => id === client.id)!;
  }

  private sendUpdates(): void {
    const updateFor = this.live.updates();
    this.clients.forEach(({ id, down }) => down.send(updateFor(id), this.now));
  }

  dispose(): void {
    this.match.dispose();
    this.clients.forEach(({ prediction }) => prediction.dispose());
  }
}
