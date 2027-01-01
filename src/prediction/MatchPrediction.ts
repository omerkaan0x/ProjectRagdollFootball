import type { PredictionTuning } from '../config/PredictionTuning';
import { blendCharacters, blendTransforms, lerpTransforms } from '../simulation/blendSnapshots';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
import type { Transform } from '../shared/math';
import { BallPrediction } from './BallPrediction';
import { Foresight } from './Foresight';
import { PlayerPrediction } from './PlayerPrediction';
import type { PredictedWorld } from './PredictedWorld';
import { PredictionHistory } from './PredictionHistory';

/** A command with the number under which it has to be sent, and with what it has led to on the screen. */
export interface PredictedCommand {
  readonly sequence: number;
  readonly command: PlayerCommand;
}

/** What the prediction looks like after one step. */
interface Picture {
  readonly player: CharacterSnapshot | null;
  readonly ball: Transform;
}

/**
 * Lets the own player react without waiting for the server. Every command is carried out here at once and
 * again on the server; when the server's answer arrives, differences are made up gently.
 */
export class MatchPrediction {
  private readonly player: PlayerPrediction;
  private readonly ball: BallPrediction;
  private readonly history = new PredictionHistory();
  private readonly foresight: Foresight;
  private playerId: string | null = null;
  private sequence = 0;
  private lastTick = 0;
  /** The kick-off since which the prediction runs, or `null` before the first message. */
  private kickOffs: number | null = null;
  private previous: Picture;
  private current: Picture;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
  ) {
    this.player = new PlayerPrediction(tuning, world);
    this.foresight = new Foresight(world.dt);
    this.ball = new BallPrediction(tuning, world, this.player, this.foresight);
    this.previous = this.current = this.takePicture();
  }

  /** Metres between the prediction and the server that are still to be made up. */
  get error(): number {
    return this.player.error;
  }

  /** Starts again for another player, or stops when there is none. */
  follow(playerId: string | null): void {
    this.playerId = playerId;
    this.kickOffs = null;
    this.history.clear();
    this.foresight.clear();
    this.player.follow();
    this.ball.reset();
  }

  /** Carries out a command. `view` is what the screen shows of the server's version. */
  tick(command: PlayerCommand, view: SimulationSnapshot | null): PredictedCommand {
    const { dt } = this.world;
    this.sequence++;
    if (view && this.isOutdated(view)) this.startAfresh(view.kickOffs);
    if (!this.tuning.enabled) this.player.follow();
    this.player.correct(dt, this.ball.isAtFeet);
    this.world.player?.leaveBall(this.ball.isOfOther);
    this.world.step(command, view?.characters.filter(({ id }) => id !== this.playerId) ?? []);
    this.record();
    this.ball.advance(this.sequence, view, dt);
    this.player.advance(dt);
    this.previous = this.current;
    this.current = this.takePicture();
    return { sequence: this.sequence, command: { ...command, hasHitBall: this.hasHitBall } };
  }

  /** Compares a new state of the server with what was predicted for the same command. */
  compare(snapshot: SimulationSnapshot, acknowledged: number): void {
    const elapsed = (snapshot.tick - this.lastTick) * this.world.dt;
    this.lastTick = snapshot.tick;
    this.kickOffs ??= snapshot.kickOffs;
    // The screen gets to the kick-off a little later. Until then there is nothing to compare.
    if (this.isOutdated(snapshot)) return;
    this.foresight.learn(snapshot);
    const server = snapshot.characters.find(({ id }) => id === this.playerId);
    if (!server || !this.tuning.enabled) return;
    const record = this.history.recall(acknowledged);
    this.ball.compare(snapshot, record, elapsed);
    this.player.compare(server, record, elapsed);
  }

  /** Puts the prediction into the picture. `alpha` is the share of the next tick that has passed. */
  show(view: SimulationSnapshot, alpha: number): SimulationSnapshot {
    if (this.isOutdated(view)) return view;
    const { previous, current } = this;
    const ball = blendTransforms(previous.ball, current.ball, alpha);
    return {
      ...view,
      ball: { ...view.ball, ...lerpTransforms(view.ball, ball, this.ball.visibility) },
      characters: view.characters.map((character) => {
        if (character.id !== this.playerId || !current.player || this.player.visibility === 0) return character;
        const player = previous.player ? blendCharacters(previous.player, current.player, alpha) : current.player;
        // Only the server knows about hits, so the balance is always its own.
        return { ...blendCharacters(character, player, this.player.visibility), balance: character.balance };
      }),
    };
  }

  dispose(): void {
    this.world.dispose();
  }

  /** Whether everybody has been put back to their places since the prediction began. */
  private isOutdated({ kickOffs }: SimulationSnapshot): boolean {
    return this.kickOffs !== null && this.kickOffs !== kickOffs;
  }

  private startAfresh(kickOffs: number): void {
    this.kickOffs = kickOffs;
    this.history.clear();
    this.foresight.clear();
    this.player.reset();
    this.ball.reset();
  }

  /** Only what the player has really seen counts. */
  private get hasHitBall(): boolean {
    return this.player.isPredicting && this.ball.visibility > 0 && (this.world.player?.hasJustStruckBall ?? false);
  }

  private record(): void {
    const { player, ball } = this.world;
    if (!player) return;
    this.history.add({
      sequence: this.sequence,
      player: this.player.track.record(player.ragdoll.part('pelvis').position()),
      stride: this.player.stride.record(player.stride),
      isControllable: player.isControllable,
      ball: this.ball.position.record(ball.position),
      ballVelocity: this.ball.velocity.record(ball.velocity),
      ballSpin: this.ball.spin.record(ball.spin),
    });
  }

  private takePicture(): Picture {
    return { player: this.world.player?.snapshot() ?? null, ball: this.ball.picture };
  }
}
