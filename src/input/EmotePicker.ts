import { EMOTE_NAMES, type EmoteName } from '../simulation/character/emotes/Emote';

/** What the open menu shows. */
export interface EmoteChoice {
  /** The emote that the mouse points at. */
  readonly selected: EmoteName | null;
}

export const EMOTE_KEY = 'KeyB';

/** The emotes lie around the middle like the hours of a clock, the first one at twelve. */
const SLOT_ANGLE = (Math.PI * 2) / EMOTE_NAMES.length;
/** Pixels that the mouse has to move from the middle to point at an emote, and how far its movement counts at all. */
const DEAD_ZONE = 24;
const REACH = 70;

/**
 * The menu of emotes, without what it looks like. Hold the key, point with the mouse and let go; or tap the key and then
 * press a number or click.
 */
export class EmotePicker {
  private isOpen = false;
  private x = 0;
  private y = 0;
  private picked: EmoteName | null = null;

  /** `null` while the menu is closed. */
  get choice(): EmoteChoice | null {
    return this.isOpen ? { selected: this.selected } : null;
  }

  /** Returns whether the key was meant for the menu. */
  press(code: string): boolean {
    if (code === EMOTE_KEY) {
      if (this.isOpen) this.confirm();
      else this.open();
      return true;
    }
    const numbered = this.isOpen ? EMOTE_NAMES.find((_name, index) => code === `Digit${index + 1}` || code === `Numpad${index + 1}`) : undefined;
    if (numbered) this.pick(numbered);
    return numbered !== undefined;
  }

  /** After a mere tap nothing is selected yet, so the menu stays open. */
  release(code: string): void {
    if (code === EMOTE_KEY && this.selected) this.confirm();
  }

  /** Movement of the mouse in pixels, +y is down. Only matters while the menu is open. */
  point(dx: number, dy: number): void {
    const [x, y] = [this.x + dx, this.y + dy];
    const shorten = Math.min(1, REACH / (Math.hypot(x, y) || 1));
    this.x = x * shorten;
    this.y = y * shorten;
  }

  /** Takes what is selected. Without a selection the menu just closes. */
  confirm(): void {
    this.pick(this.selected);
  }

  close(): void {
    this.isOpen = false;
  }

  /** The emote that has been picked since the last call. */
  take(): EmoteName | null {
    const { picked } = this;
    this.picked = null;
    return picked;
  }

  private get selected(): EmoteName | null {
    if (!this.isOpen || Math.hypot(this.x, this.y) < DEAD_ZONE) return null;
    const clockwise = Math.atan2(this.x, -this.y);
    return EMOTE_NAMES.at(Math.round(clockwise / SLOT_ANGLE) % EMOTE_NAMES.length)!;
  }

  private open(): void {
    this.isOpen = true;
    this.x = this.y = 0;
  }

  private pick(emote: EmoteName | null): void {
    this.picked = emote ?? this.picked;
    this.close();
  }
}
