import { ZERO, add, clampLength, horizontal, length, rotate, rotationY, scale, sub, type Vec3 } from '../../../shared/math';
import type { PlayerCommand } from '../../PlayerCommand';
import type { BodySensors } from '../BodySensors';
import type { EmoteName } from '../emotes/Emote';
import type { EmoteController } from '../emotes/EmoteController';
import { launch } from '../launch';
import type { MotionLayer } from '../motion/MotionLayer';
import type { BodyGrip } from '../slide/BodyGrip';
import type { BodyStrength, CharacterState, CharacterStateName, StateContext } from './CharacterState';

/** m/s below which the body has come to a stop, and the dance has found its spot. */
const RESTING_SPEED = 0.5;
/** Share of the way back to the spot that is made up per second, and the speed limit for it. */
const RETURN_RATE = 6;
const RETURN_SPEED = 0.8;

/**
 * Dances or shows off. The player keeps facing where they did, cannot do anything else meanwhile, and whatever they do
 * ends it.
 */
export class EmotingState implements CharacterState {
  readonly name = 'emoting';
  readonly isControllable = false;
  readonly standProgress = 1;
  private course: Vec3 = ZERO;
  private spot: Vec3 | null = null;
  /** Keys that were down already when the emote began do not end it. They have to be let go first. */
  private isWatchingKeys = false;
  /** The player has had enough, but may still have to come down first. */
  private isStopping = false;
  private next: EmoteName | null = null;

  constructor(
    readonly layers: readonly MotionLayer[],
    private readonly emotes: EmoteController,
    private readonly grip: BodyGrip,
  ) {}

  get ownVelocity(): Vec3 {
    return this.course;
  }

  enter(_context: StateContext, _previous: CharacterStateName, { emote }: PlayerCommand): void {
    if (emote) this.start(emote);
  }

  exit(): void {
    this.emotes.stop();
    this.grip.set(1);
  }

  update({ balance, sensors, heading, ragdoll }: StateContext, command: PlayerCommand, dt: number): CharacterStateName {
    balance.update(sensors.blow, sensors.chestUp, dt);
    if (balance.balance <= 0) return 'fallen';
    const emote = this.emotes.current;
    if (!emote) return 'balanced';

    const before = this.emotes.time;
    this.listen(command);
    if (before >= emote.duration || (this.isStopping && emote.canStop(before))) {
      if (emote.endsLying) return 'gettingUp';
      if (!this.next) return 'balanced';
      this.start(this.next);
      return 'emoting';
    }

    this.emotes.advance(dt);
    const { time } = this.emotes;
    const toWorld = rotationY(heading.yaw);
    this.course = rotate(toWorld, emote.velocity(time));
    if (emote.staysOnSpot) this.course = add(this.course, this.wayBack(sensors));
    // Again on every tick, because dribbling may have just given a boot its grip back.
    this.grip.set(emote.grip);
    const leap = emote.leap(before, time);
    if (leap) launch(ragdoll, { velocity: rotate(toWorld, leap.velocity), spin: rotate(toWorld, leap.spin) });
    return 'emoting';
  }

  /** In the air only momentum moves the body, but the player still turns it. */
  strength({ balance }: StateContext): BodyStrength {
    const { steadiness } = balance;
    const isInAir = this.emotes.current?.isInAir(this.emotes.time) ?? false;
    return { muscles: steadiness, upright: steadiness, support: isInAir ? 0 : steadiness };
  }

  private start(emote: EmoteName): void {
    this.emotes.start(emote);
    this.isWatchingKeys = this.isStopping = false;
    this.next = null;
    this.course = ZERO;
    this.spot = null;
  }

  /** Kicking legs push the body a little with every move. Without this, a long dance would wander off. */
  private wayBack({ pelvis, velocity }: BodySensors): Vec3 {
    const place = horizontal(pelvis.position);
    if (!this.spot && length(horizontal(velocity)) < RESTING_SPEED) this.spot = place;
    return this.spot ? clampLength(scale(sub(this.spot, place), RETURN_RATE), RETURN_SPEED) : ZERO;
  }

  /** Even a short press counts, also when the player can only react to it after landing. */
  private listen(command: PlayerCommand): void {
    if (command.emote) {
      this.next = command.emote;
      this.isStopping = true;
    } else if (!wantsToPlay(command)) {
      this.isWatchingKeys = true;
    } else if (this.isWatchingKeys) {
      this.next = null;
      this.isStopping = true;
    }
  }
}

const wantsToPlay = (command: PlayerCommand): boolean =>
  length(command.move) > 0.1 ||
  command.shoot ||
  command.lob ||
  command.head ||
  command.juggle ||
  command.defend ||
  command.tackle ||
  command.jump ||
  command.slide ||
  command.roulette ||
  command.rainbow ||
  command.dive;
