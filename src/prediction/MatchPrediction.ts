import type { PredictionTuning } from '../config/PredictionTuning';
import { horizontal, slerp, sub, type Quat, type Vec3 } from '../shared/math';
import { blendCharacters, shiftCharacter } from '../simulation/blendSnapshots';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { CharacterSnapshot, SimulationSnapshot } from '../simulation/SimulationSnapshot';
import { BallPrediction } from './BallPrediction';
import { BallReader } from './BallReader';
import { CommandSchedule } from './CommandSchedule';
import type { Foresight } from './Foresight';
import type { Runner } from './OtherBody';
import { PlayerPrediction } from './PlayerPrediction';
import { PredictedBall } from './PredictedBall';
import type { PredictedWorld } from './PredictedWorld';
import { Whereabouts } from './Whereabouts';

/** A command with the number under which it has to be sent, and with what it has led to on the screen. */
export interface PredictedCommand {
  readonly sequence: number;
  readonly command: PlayerCommand;
}

/** What turns and bends, after one step. The places are known to those who move them. */
interface Look {
  readonly player: CharacterSnapshot | null;
  readonly ball: Quat;
}

/**
 * Lets the own player react without waiting for the server. Every command is carried out here at once and
 * again on the server; when the server's answer arrives, differences are made up gently.
 * That puts the own player ahead of what the server tells. So that everything on the screen belongs to the same
 * moment, the ball and the other players are shown where they are by now as well, and only their poses are older.
 */
export class MatchPrediction {
  private readonly player: PlayerPrediction;
  private readonly ball: BallPrediction;
  private readonly whereabouts: Whereabouts;
  private readonly schedule: CommandSchedule;
  private playerId: string | null = null;
  private sequence = 0;
  /** The kick-off since which the prediction runs, or `null` before the first message. */
  private kickOffs: number | null = null;
  /** Whether the server has told anything since that kick-off. */
  private isInformed = false;
  private previous: Look;
  private current: Look;

  constructor(
    private readonly tuning: PredictionTuning,
    private readonly world: PredictedWorld,
    private readonly foresight: Foresight,
  ) {
    this.player = new PlayerPrediction(tuning, world);
    const ball = new PredictedBall(tuning.glideTime, world);
    this.ball = new BallPrediction(tuning, world, ball, this.player, new BallReader(tuning, foresight));
    this.whereabouts = new Whereabouts(tuning.otherGlideTime);
    this.schedule = new CommandSchedule(world.dt);
    this.previous = this.current = this.takeLook();
  }

  /** Metres between the prediction and the server that are still to be made up. */
  get error(): number {
    return this.player.error;
  }

  /** Starts again for another player, or stops when there is none. */
  follow(playerId: string | null): void {
    this.playerId = playerId;
    this.schedule.reset();
    this.startAfresh(null);
  }

  /** Carries out a command. `view` is what the screen shows of the server's version. */
  tick(command: PlayerCommand, view: SimulationSnapshot | null): PredictedCommand {
    const { dt } = this.world;
    this.sequence++;
    if (view && this.isOutdated(view)) this.startAfresh(view.kickOffs);
    if (!this.tuning.enabled) this.player.follow();
    this.whereabouts.advance(this.foresight.motionsIn(this.schedule.secondsUntil(this.sequence)), dt);
    this.ball.goAlong(this.player.correct(dt));
    this.world.player?.leaveBall(this.ball.isOfOther);
    this.world.step(command, this.others);
    this.player.advance(this.sequence, this.whereabouts.motionOf(this.playerId), dt);
    this.ball.advance(this.sequence, dt);
    this.previous = this.current;
    this.current = this.takeLook();
    return { sequence: this.sequence, command: { ...command, hasHitBall: this.hasHitBall } };
  }

  /** Compares a new state of the server with what was predicted for the same command. */
  compare(snapshot: SimulationSnapshot, acknowledged: number): void {
    this.schedule.learn(snapshot.tick, acknowledged);
    this.kickOffs ??= snapshot.kickOffs;
    // The screen gets to the kick-off a little later. Until then there is nothing to compare.
    if (this.isOutdated(snapshot)) return;
    this.foresight.learn(snapshot);
    this.isInformed = true;
    const server = snapshot.characters.find(({ id }) => id === this.playerId);
    if (!server || !this.tuning.enabled) return;
    const { elapsed } = this.schedule;
    const answered = this.schedule.answered && Math.min(this.schedule.answered, this.sequence);
    this.ball.compare(snapshot, answered, elapsed);
    this.player.compare(server, this.whereabouts.motionOf(server.id), answered, elapsed);
  }

  /** Puts the present into the picture. `alpha` is the share of the next tick that has passed. */
  show(view: SimulationSnapshot, alpha: number): SimulationSnapshot {
    if (!this.tuning.enabled || !this.isInformed || this.playerId === null || this.isOutdated(view)) return view;
    const position = this.ball.picture.at(alpha) ?? view.ball.position;
    const rotation = slerp(this.previous.ball, this.current.ball, alpha);
    return {
      ...view,
      ball: { ...view.ball, position, rotation },
      characters: view.characters.map((character) =>
        character.id === this.playerId
          ? this.showPlayer(character, alpha)
          : putAt(character, this.whereabouts.placeOf(character.id, alpha)),
      ),
    };
  }

  dispose(): void {
    this.world.dispose();
  }

  /** Whether everybody has been put back to their places since the prediction began. */
  private isOutdated({ kickOffs }: SimulationSnapshot): boolean {
    return this.kickOffs !== null && this.kickOffs !== kickOffs;
  }

  private startAfresh(kickOffs: number | null): void {
    this.kickOffs = kickOffs;
    this.isInformed = false;
    this.foresight.clear();
    this.player.reset();
    this.ball.reset();
    this.whereabouts.reset();
  }

  /** Everybody else, with the newest pose that is known, at the place where they are by now. */
  private get others(): readonly Runner[] {
    return this.foresight.newest.flatMap((character) => {
      const motion = character.id === this.playerId ? null : this.whereabouts.motionOf(character.id);
      return motion ? [{ ...putAt(character, motion.position), velocity: motion.velocity }] : [];
    });
  }

  /** Only what the player has really seen counts. */
  private get hasHitBall(): boolean {
    return this.player.isPredicting && (this.world.player?.hasJustStruckBall ?? false);
  }

  /** The place and the pose change separately: a player who has been knocked over lies down at once wherever they are. */
  private showPlayer(server: CharacterSnapshot, alpha: number): CharacterSnapshot {
    const place = this.player.picture.at(alpha);
    const { share } = this.player.look;
    const now = this.current.player;
    const before = this.previous.player ?? now;
    const there = putAt(server, place);
    if (!before || !now || share === 0) return there;
    const here = blendCharacters(putAt(before, place), putAt(now, place), alpha);
    // Only the server knows about hits, so the balance is always its own.
    return { ...blendCharacters(there, here, share), balance: server.balance };
  }

  private takeLook(): Look {
    return { player: this.world.player?.snapshot() ?? null, ball: this.world.ball.rotation };
  }
}

const placeOf = ({ parts }: CharacterSnapshot): Vec3 => horizontal(parts[0]!.position);

/** The same pose at another place, if there is one. */
const putAt = (character: CharacterSnapshot, place: Vec3 | null): CharacterSnapshot =>
  place ? shiftCharacter(character, sub(place, placeOf(character))) : character;
