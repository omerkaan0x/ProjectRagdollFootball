import { IDLE_COMMAND, type PlayerCommand } from '../simulation/PlayerCommand';

interface NumberedCommand {
  readonly sequence: number;
  readonly command: PlayerCommand;
}

type ButtonName = Exclude<keyof PlayerCommand, 'move' | 'sprint' | 'defend' | 'emote' | 'aimYaw'>;

/** What a press starts only once, however long the key stays down. */
const NO_PRESS = {
  tackle: false,
  jump: false,
  slide: false,
  roulette: false,
  rainbow: false,
  dive: false,
  emote: null,
  hasHitBall: false,
};

/** More than half a second of input. Only a client that sends too fast gets this far. */
const MAX_WAITING = 40;
/** Ticks after which a needlessly long queue is shortened. */
const REVIEW_TICKS = 30;
/** Commands that may always be waiting, as a reserve against the next late message. */
const RESERVE = 1;

/**
 * Turns commands that arrive at uneven times into exactly one per tick, in the order in which the player
 * gave them. The client predicts the same steps, so both sides stay together.
 */
export class CommandQueue {
  private readonly waiting: NumberedCommand[] = [];
  private held: PlayerCommand = IDLE_COMMAND;
  private lastSequence = 0;
  /** Ticks that had to be guessed because their commands were late. */
  private guessed = 0;
  private fewestWaiting = Infinity;
  private ticksUntilReview = REVIEW_TICKS;

  constructor(private readonly maxTicksWithoutInput: number) {}

  /** The newest command that has been carried out. */
  get acknowledged(): number {
    return this.lastSequence;
  }

  push(sequence: number, command: PlayerCommand): void {
    this.waiting.push({ sequence, command });
    if (this.waiting.length > MAX_WAITING) this.take(this.waiting.length - MAX_WAITING);
  }

  next(): PlayerCommand {
    if (this.waiting.length === 0) return this.guess();
    const command = this.take(1 + this.skipLate() + this.skipSurplus());
    this.fewestWaiting = Math.min(this.fewestWaiting, this.waiting.length);
    return command;
  }

  /** Until the next command arrives the player goes on, but does not repeat single presses. */
  private guess(): PlayerCommand {
    this.fewestWaiting = 0;
    if (++this.guessed > this.maxTicksWithoutInput) return { ...IDLE_COMMAND, aimYaw: this.held.aimYaw };
    return this.held;
  }

  /**
   * Late commands belong to ticks that have already passed, so they are skipped. One is kept each time: the
   * queue becomes a little longer and the next late command does less harm.
   */
  private skipLate(): number {
    const skipped = Math.min(Math.max(0, this.guessed - 1), this.waiting.length - 1);
    this.guessed = this.waiting.length - 1 - skipped > RESERVE ? this.guessed - skipped : 0;
    return skipped;
  }

  /**
   * A queue that was never short of commands for a while only adds delay. Half of the surplus goes each time:
   * that is quick after a long interruption and still no jump for the player.
   */
  private skipSurplus(): number {
    if (--this.ticksUntilReview > 0) return 0;
    const surplus = Math.min(this.fewestWaiting, this.waiting.length - 1) - RESERVE;
    this.ticksUntilReview = REVIEW_TICKS;
    this.fewestWaiting = Infinity;
    return Math.max(0, Math.ceil(surplus / 2));
  }

  /** Merges the oldest commands into one, so that no short press gets lost. */
  private take(count: number): PlayerCommand {
    const taken = this.waiting.splice(0, count);
    const { sequence, command } = taken.at(-1)!;
    this.lastSequence = sequence;
    this.held = { ...command, ...NO_PRESS };
    const isPressed = (key: ButtonName): boolean => taken.some((entry) => entry.command[key]);
    return {
      ...command,
      shoot: isPressed('shoot'),
      lob: isPressed('lob'),
      head: isPressed('head'),
      juggle: isPressed('juggle'),
      tackle: isPressed('tackle'),
      jump: isPressed('jump'),
      slide: isPressed('slide'),
      roulette: isPressed('roulette'),
      rainbow: isPressed('rainbow'),
      dive: isPressed('dive'),
      emote: taken.findLast((entry) => entry.command.emote)?.command.emote ?? null,
      hasHitBall: isPressed('hasHitBall'),
    };
  }
}
