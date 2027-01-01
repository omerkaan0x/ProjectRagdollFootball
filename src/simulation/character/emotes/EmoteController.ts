import type { Emote, EmoteName } from './Emote';

/** What the pose needs to know. */
export interface EmoteAct {
  readonly name: EmoteName;
  /** Seconds since the emote has begun. */
  readonly time: number;
}

/** Keeps the time of the current emote. It does not touch the body; `EmotingState` does. */
export class EmoteController {
  private emote: Emote | null = null;
  private elapsed = 0;

  constructor(private readonly emotes: Readonly<Record<EmoteName, Emote>>) {}

  get current(): Emote | null {
    return this.emote;
  }

  get act(): EmoteAct | null {
    return this.emote && { name: this.emote.name, time: this.elapsed };
  }

  get time(): number {
    return this.elapsed;
  }

  start(name: EmoteName): void {
    this.emote = this.emotes[name];
    this.elapsed = 0;
  }

  advance(dt: number): void {
    this.elapsed += dt;
  }

  stop(): void {
    this.emote = null;
  }
}
