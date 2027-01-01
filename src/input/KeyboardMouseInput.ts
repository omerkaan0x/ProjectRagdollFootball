import { clampLength, rotate, rotationY, vec3, type Vec3 } from '../shared/math';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import { EMOTE_KEY, EmotePicker, type EmoteChoice } from './EmotePicker';
import type { InputSource } from './InputSource';
import { KeyboardGuard } from './KeyboardGuard';
import { MouseCapture } from './MouseCapture';

export interface LookDelta {
  readonly yaw: number;
  readonly pitch: number;
}

const MOUSE_SENSITIVITY = 0.0025;
const GAME_KEYS = new Set(['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** Keys that only mean something else to the browser while Ctrl is held. */
const ACTION_KEYS = new Set(['KeyF', 'KeyQ', 'KeyV', 'KeyE', 'KeyC', 'KeyR', 'KeyG', EMOTE_KEY]);
const DEFEND_KEYS = ['ControlLeft', 'ControlRight'];
const PLAY_KEYS = new Set([...GAME_KEYS, ...ACTION_KEYS, ...DEFEND_KEYS]);

/** Names for `MouseEvent.button`. */
const MOUSE_BUTTONS: Readonly<Record<number, string>> = { 0: 'MouseLeft', 2: 'MouseRight' };

export class KeyboardMouseInput implements InputSource {
  private readonly held = new Set<string>();
  /** Presses since the last tick, so that a quick tap between two ticks is not lost. */
  private readonly pressed = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private readonly mouse: MouseCapture;
  private readonly emotes = new EmotePicker();
  private readonly guard = new KeyboardGuard(() => DEFEND_KEYS.some((code) => this.held.has(code)));
  private isPaused = false;

  constructor(
    canvas: HTMLCanvasElement,
    /** What other keys do, by key code. They have nothing to do with the player. */
    private readonly shortcuts: Readonly<Record<string, () => void>> = {},
  ) {
    this.mouse = new MouseCapture(canvas);
    addEventListener('keydown', (event) => this.handleKeyDown(event));
    addEventListener('keyup', ({ code }) => this.handleKeyUp(code));
    addEventListener('blur', () => this.letGo());
    addEventListener('mouseup', ({ button }) => this.held.delete(MOUSE_BUTTONS[button] ?? ''));
    addEventListener('mousemove', (event) => this.handleMouseMove(event));
    canvas.addEventListener('mousedown', (event) => this.handleMouseDown(event));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Whether the player has to do something before the mouse turns the camera. */
  get isMouseMissing(): boolean {
    return !this.isPaused && !this.mouse.isUsable;
  }

  /** The menu of emotes, or `null` while it is closed. */
  get emoteChoice(): EmoteChoice | null {
    return this.emotes.choice;
  }

  /** Keys and mouse belong to the page, for example while a menu is open. The player stands still. */
  pause(): void {
    this.isPaused = true;
    this.letGo();
    this.pressed.clear();
    this.emotes.take();
    this.mouse.release();
  }

  resume(): void {
    this.isPaused = false;
  }

  sample(aimYaw: number): PlayerCommand {
    const command: PlayerCommand = {
      move: this.moveDirection(aimYaw),
      sprint: this.isActive('ShiftLeft', 'ShiftRight'),
      shoot: this.isActive('MouseLeft'),
      lob: this.isActive('MouseRight'),
      head: this.isActive('KeyF'),
      juggle: this.isActive('KeyQ'),
      defend: this.isActive(...DEFEND_KEYS),
      // A press, not a hold: keeping the key down must not bounce the player.
      jump: this.pressed.has('Space'),
      tackle: this.pressed.has('KeyV'),
      slide: this.pressed.has('KeyE'),
      roulette: this.pressed.has('KeyC'),
      rainbow: this.pressed.has('KeyR'),
      dive: this.pressed.has('KeyG'),
      emote: this.emotes.take(),
      aimYaw,
    };
    this.pressed.clear();
    return command;
  }

  /** Camera movement since the last call. */
  consumeLook(): LookDelta {
    const look = { yaw: this.yaw, pitch: this.pitch };
    this.yaw = this.pitch = 0;
    return look;
  }

  private moveDirection(aimYaw: number): Vec3 {
    // +X is to the left when looking along +Z.
    const sideways = this.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    const forward = this.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    return rotate(rotationY(aimYaw), clampLength(vec3(sideways, 0, forward), 1));
  }

  private axis(positive: readonly string[], negative: readonly string[]): number {
    return Number(this.isActive(...positive)) - Number(this.isActive(...negative));
  }

  private isActive(...codes: readonly string[]): boolean {
    return codes.some((code) => this.held.has(code) || this.pressed.has(code));
  }

  private press(code: string): void {
    this.held.add(code);
    this.pressed.add(code);
  }

  private letGo(): void {
    this.held.clear();
    this.emotes.close();
  }

  private handleKeyUp(code: string): void {
    this.held.delete(code);
    this.emotes.release(code);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.isPaused || event.target instanceof HTMLInputElement) return;
    if (GAME_KEYS.has(event.code) || (event.ctrlKey && this.hasAction(event.code))) event.preventDefault();
    if (event.repeat) return;
    if (PLAY_KEYS.has(event.code)) {
      // The mouse comes first: going to full screen uses up the permission that a key press gives.
      this.mouse.handleKey();
      this.guard.claimKeys();
    }
    if (this.emotes.press(event.code)) return;
    this.shortcuts[event.code]?.();
    this.press(event.code);
  }

  private hasAction(code: string): boolean {
    return ACTION_KEYS.has(code) || code in this.shortcuts;
  }

  private handleMouseDown({ button }: MouseEvent): void {
    const code = MOUSE_BUTTONS[button];
    if (this.isPaused || !code) return;
    const isForGame = this.mouse.handleClick();
    this.guard.claimKeys();
    if (!isForGame) return;
    if (this.emotes.choice) this.emotes.confirm();
    else this.press(code);
  }

  private handleMouseMove({ movementX, movementY }: MouseEvent): void {
    if (this.isPaused || !this.mouse.isUsable) return;
    // While the menu is open, the mouse points at an emote instead of turning the camera.
    if (this.emotes.choice) return this.emotes.point(movementX, movementY);
    this.yaw -= movementX * MOUSE_SENSITIVITY;
    this.pitch += movementY * MOUSE_SENSITIVITY;
  }
}
