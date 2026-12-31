import { clampLength, rotate, rotationY, vec3, type Vec3 } from '../shared/math';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { InputSource } from './InputSource';
import { MouseCapture } from './MouseCapture';

export interface LookDelta {
  readonly yaw: number;
  readonly pitch: number;
}

const MOUSE_SENSITIVITY = 0.0025;
const KEY_TURN_SPEED = 2.4;
const GAME_KEYS = new Set(['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class KeyboardMouseInput implements InputSource {
  private readonly held = new Set<string>();
  /** Presses since the last tick, so that a quick tap between two ticks is not lost. */
  private readonly pressed = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private readonly mouse: MouseCapture;
  private isPaused = false;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly onReset: () => void = () => undefined,
  ) {
    this.mouse = new MouseCapture(canvas);
    addEventListener('keydown', (event) => this.handleKeyDown(event));
    addEventListener('keyup', ({ code }) => this.held.delete(code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('mouseup', () => this.held.delete('Mouse'));
    addEventListener('mousemove', (event) => this.handleMouseMove(event));
    canvas.addEventListener('mousedown', (event) => this.handleMouseDown(event));
  }

  /** Keys and mouse belong to the page, for example while a menu is open. The player stands still. */
  pause(): void {
    this.isPaused = true;
    this.held.clear();
    this.pressed.clear();
    this.mouse.release();
  }

  resume(): void {
    this.isPaused = false;
  }

  sample(aimYaw: number): PlayerCommand {
    const command: PlayerCommand = {
      move: this.moveDirection(aimYaw),
      sprint: this.isActive('ShiftLeft', 'ShiftRight'),
      shoot: this.isActive('Mouse'),
      // A press, not a hold: keeping the key down must not bounce the player.
      jump: this.pressed.has('Space'),
      dive: this.pressed.has('KeyF'),
      aimYaw,
    };
    this.pressed.clear();
    return command;
  }

  /** Camera movement since the last call. */
  consumeLook(dt: number): LookDelta {
    const keyTurn = this.axis(['KeyQ'], ['KeyE']) * KEY_TURN_SPEED * dt;
    const look = { yaw: this.yaw + keyTurn, pitch: this.pitch };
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

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.isPaused || event.target instanceof HTMLInputElement) return;
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'KeyR') this.onReset();
    this.press(event.code);
  }

  private handleMouseDown({ button }: MouseEvent): void {
    if (!this.isPaused && button === 0 && this.mouse.handleClick()) this.press('Mouse');
  }

  private handleMouseMove({ movementX, movementY }: MouseEvent): void {
    if (!this.mouse.isActive) return;
    this.yaw -= movementX * MOUSE_SENSITIVITY;
    this.pitch += movementY * MOUSE_SENSITIVITY;
  }
}
