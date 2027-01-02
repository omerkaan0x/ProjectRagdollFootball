import type { PredictionTuning } from '../config/PredictionTuning';
import { ZERO, add, clampLength, dampFactor, horizontal, length, scale, sub, vec3, type Vec3 } from '../shared/math';
import type { CharacterSnapshot } from '../simulation/SimulationSnapshot';
import { Fade } from './Fade';
import { GlidingPlace } from './GlidingPlace';
import { History } from './History';
import type { Motion } from './Motion';
import type { PredictedWorld } from './PredictedWorld';
import { StrideSync } from './StrideSync';

/** Metres between a new prediction and the server from which on the two are the same. */
const SETTLED_ERROR = 0.3;

/**
 * - `following`: the server's version is shown, for example after a tackle.
 * - `settling`: a new prediction is running, but not visible yet.
 * - `predicting`: the own player reacts at once.
 */
type Phase = 'following' | 'settling' | 'predicting';

/** The predicted player after one command. */
interface PlayerState {
  /** Over the ground. */
  readonly place: Vec3;
  readonly stride: number;
  readonly isControllable: boolean;
}

/** How the player has been moved to where the server says. */
export interface Correction {
  /** Metres in this tick. */
  readonly step: Vec3;
  /** Whether that was the whole way, or a part of it that others will follow. */
  readonly isAtOnce: boolean;
}

/** Keeps the predicted player close to the one on the server. */
export class PlayerPrediction {
  readonly picture: GlidingPlace;
  /** 0 = the pose of the server's version, 1 = the predicted one. */
  readonly look: Fade;
  private readonly history = new History<PlayerState>();
  private readonly stride = new StrideSync();
  private phase: Phase = 'following';
  private settledFor = 0;
  private disagreement = 0;
  private missing: Vec3 = ZERO;
  /** The player after the last tick: as predicted here, and as expected from the last news of the server. */
  private predicted: Motion | null = null;
  private expected: Motion | null = null;
  private isShownAsPredicted = false;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
  ) {
    this.picture = new GlidingPlace(tuning.glideTime);
    this.look = new Fade(tuning.fadeTime);
  }

  get isPredicting(): boolean {
    return this.phase === 'predicting';
  }

  /** Metres between prediction and server that are still to be made up. */
  get error(): number {
    return length(this.missing);
  }

  /** The way that the player still has to be moved. */
  get remaining(): Vec3 {
    return this.missing;
  }

  /** Where the predicted player was after a command, or `null` if there was none. */
  placeAfter(sequence: number): Vec3 | null {
    return this.history.recall(sequence)?.place ?? null;
  }

  /** Gives up the prediction and shows the server's version. */
  follow(): void {
    this.phase = 'following';
    this.missing = ZERO;
  }

  /** Gives up the prediction without a transition, because the player has been put somewhere else. */
  reset(): void {
    this.follow();
    this.picture.reset();
    this.look.reset();
    this.predicted = this.expected = null;
    this.isShownAsPredicted = false;
    this.leave();
  }

  /** Moves the player a little towards where the server says, before the next step. */
  correct(dt: number): Correction {
    const { correctionTime, maxCorrectionSpeed, maxStrideCorrection, maxError, tolerance } = this.tuning;
    if (this.phase === 'following') return this.move(ZERO, false, dt);
    const isHidden = !this.isShownAsPredicted && this.look.share === 0;
    this.correctStride(isHidden ? Infinity : maxStrideCorrection * dt);
    if (length(this.missing) < tolerance) return this.move(ZERO, false, dt);
    if (isHidden || length(this.missing) > maxError) return this.move(this.missing, true, dt);
    const step = scale(this.missing, dampFactor(1 / correctionTime, dt));
    return this.move(clampLength(step, maxCorrectionSpeed * dt), false, dt);
  }

  /** Looks at what the step for command `sequence` did. `expected`: where the player is without the prediction. */
  advance(sequence: number, expected: Motion | null, dt: number): void {
    const { player } = this.world;
    const body = player?.ragdoll.part('pelvis');
    const predicted = body ? { position: horizontal(body.position()), velocity: horizontal(body.linearVelocity()) } : null;
    if (player && predicted) {
      const { stride, isControllable } = player;
      this.history.add(sequence, { place: predicted.position, stride, isControllable });
    }
    if (this.isPredicting !== this.isShownAsPredicted) this.changeVersion();
    this.predicted = predicted;
    this.expected = expected;
    const shown = (this.isShownAsPredicted ? predicted : null) ?? expected;
    if (shown) this.picture.advance(shown.position, dt);
    this.look.advance(this.isPredicting, dt);
    if (this.phase === 'following' && this.look.share === 0) this.leave();
    if (this.phase === 'settling') this.settledFor += dt;
  }

  /**
   * Compares with the server. `present`: where the player is by now as far as the server knows. `answered`: the
   * command that the state belongs to, or `null` if it is not known.
   */
  compare(server: CharacterSnapshot, present: Motion | null, answered: number | null, elapsed: number): void {
    const isStanding = server.state === 'balanced' || server.state === 'jumping';
    if (this.phase === 'following') {
      if (isStanding && present && this.look.share === 0) this.start(server, present);
      return;
    }
    const predicted = answered === null ? null : this.history.recall(answered);
    if (!predicted) return;
    this.missing = sub(horizontal(server.parts[0]!.position), predicted.place);
    this.stride.compare(server.stride, predicted.stride);
    this.disagreement = predicted.isControllable === isStanding ? 0 : this.disagreement + elapsed;
    if (this.disagreement > this.tuning.maxDisagreement) this.follow();
    else if (this.phase === 'settling' && this.isSettled) this.phase = 'predicting';
  }

  /** Whether the new prediction can be shown: the body runs properly and is where the server says. */
  private get isSettled(): boolean {
    return this.settledFor > this.tuning.settleTime && this.error < SETTLED_ERROR;
  }

  private move(step: Vec3, isAtOnce: boolean, dt: number): Correction {
    if (length(step) > 0) {
      this.missing = sub(this.missing, step);
      this.history.rewrite((state) => ({ ...state, place: add(state.place, step) }));
      this.world.player?.shift(step);
    }
    if (this.isShownAsPredicted) {
      if (isAtOnce) this.picture.compensate(step);
      this.picture.carry(isAtOnce ? ZERO : scale(step, 1 / dt));
    } else if (this.predicted) {
      this.predicted = { ...this.predicted, position: add(this.predicted.position, step) };
    }
    return { step, isAtOnce };
  }

  private correctStride(limit: number): void {
    const step = this.stride.catchUp(limit);
    if (step === 0) return;
    this.history.rewrite((state) => ({ ...state, stride: state.stride + step }));
    this.world.player?.shiftStride(step);
  }

  private leave(): void {
    this.history.clear();
    this.world.leave();
  }

  /** The picture glides from one version to the other. */
  private changeVersion(): void {
    const [from, to] = this.isShownAsPredicted ? [this.predicted, this.expected] : [this.expected, this.predicted];
    this.isShownAsPredicted = !this.isShownAsPredicted;
    if (from && to) this.picture.compensate(sub(to.position, from.position), sub(to.velocity, from.velocity));
  }

  private start({ id, team, heading }: CharacterSnapshot, { position, velocity }: Motion): void {
    this.history.clear();
    this.world.enter({ id, team, position: vec3(position.x, 0, position.z), yaw: heading }, velocity);
    this.phase = 'settling';
    this.settledFor = 0;
    this.disagreement = 0;
    this.missing = ZERO;
  }
}
