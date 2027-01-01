import type { PredictionTuning } from '../config/PredictionTuning';
import { ZERO, clampLength, dampFactor, horizontal, length, scale, sub, vec3, type Vec3 } from '../shared/math';
import type { CharacterSnapshot } from '../simulation/SimulationSnapshot';
import type { PredictedWorld } from './PredictedWorld';
import type { PredictionRecord } from './PredictionHistory';
import { StrideSync } from './StrideSync';
import { Tracked } from './Tracked';

/**
 * - `following`: the server's version is shown, for example after a tackle.
 * - `settling`: a new prediction is running, but not visible yet.
 * - `predicting`: the own player reacts at once.
 */
type Phase = 'following' | 'settling' | 'predicting';

/** Keeps the predicted player close to the one on the server. */
export class PlayerPrediction {
  readonly track = new Tracked();
  readonly stride = new StrideSync();
  private phase: Phase = 'following';
  private weight = 0;
  private settledFor = 0;
  private disagreement = 0;
  private missing: Vec3 = ZERO;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
  ) {}

  /** 0 = show the server's version, 1 = show the prediction. */
  get visibility(): number {
    return this.weight;
  }

  get isPredicting(): boolean {
    return this.phase === 'predicting';
  }

  /** Metres between prediction and server that are still to be made up. */
  get error(): number {
    return length(this.missing);
  }

  /** Gives up the prediction and shows the server's version. */
  follow(): void {
    this.phase = 'following';
    this.missing = ZERO;
  }

  /** Gives up the prediction without a transition, because the player has been put somewhere else. */
  reset(): void {
    this.follow();
    this.weight = 0;
    this.world.leave();
  }

  /** Moves the player a little towards where the server says, before the next step. */
  correct(dt: number, withBall: boolean): void {
    const { correctionTime, maxCorrectionSpeed, maxStrideCorrection, tolerance } = this.tuning;
    if (this.phase === 'following') return;
    const isHidden = this.phase === 'settling' && this.weight === 0;
    this.world.player?.shiftStride(this.stride.catchUp(isHidden ? Infinity : maxStrideCorrection * dt));
    if (length(this.missing) < tolerance) return;
    const share = isHidden ? 1 : dampFactor(1 / correctionTime, dt);
    const limit = isHidden ? Infinity : maxCorrectionSpeed * dt;
    const step = clampLength(scale(this.missing, share), limit);
    this.missing = sub(this.missing, step);
    this.track.correct(step);
    this.world.shiftPlayer(step, withBall);
  }

  /** Advances the time after a step. */
  advance(dt: number): void {
    const change = dt / this.tuning.fadeTime;
    this.weight = this.isPredicting ? Math.min(1, this.weight + change) : Math.max(0, this.weight - change);
    if (this.phase === 'following' && this.weight === 0) this.world.leave();
    if (this.phase === 'settling') this.settledFor += dt;
  }

  /** Compares with the server. `record` is the prediction for the same moment, if there was one. */
  compare(server: CharacterSnapshot, record: PredictionRecord | null, elapsed: number): void {
    const isStanding = server.state === 'balanced' || server.state === 'jumping';
    if (this.phase === 'following') {
      if (isStanding && this.weight === 0) this.start(server);
      return;
    }
    if (!record) return;
    this.missing = horizontal(sub(server.parts[0]!.position, this.track.read(record.player)));
    this.stride.compare(server.stride, record.stride);
    this.disagreement = record.isControllable === isStanding ? 0 : this.disagreement + elapsed;
    if (this.disagreement > this.tuning.maxDisagreement) this.follow();
    else if (this.isPredicting && length(this.missing) > this.tuning.maxError) this.follow();
    else if (this.phase === 'settling' && this.settledFor > this.tuning.settleTime) this.phase = 'predicting';
  }

  private start({ id, team, heading, parts }: CharacterSnapshot): void {
    const { x, z } = parts[0]!.position;
    this.world.enter({ id, team, position: vec3(x, 0, z), yaw: heading });
    this.phase = 'settling';
    this.settledFor = 0;
    this.disagreement = 0;
    this.missing = ZERO;
  }
}
