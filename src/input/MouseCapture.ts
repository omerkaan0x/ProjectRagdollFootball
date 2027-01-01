/** Milliseconds between two tries, and how many there are: browsers refuse for about a second after Esc. */
const RETRY_TIME = 250;
const MAX_TRIES = 8;

/**
 * Movement straight from the mouse. Otherwise browsers on Windows keep putting the hidden cursor back in the middle of
 * the window, and now and then that counts as a movement of the mouse: the camera jumps.
 */
const RAW_MOVEMENT: PointerLockOptions = { unadjustedMovement: true };

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Locks the mouse to the game so that moving it turns the camera. */
export class MouseCapture {
  private isRefused = false;
  private isAsking = false;
  private isWanted = false;
  private hasWorked = false;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  get isActive(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Whether moving the mouse turns the camera. Where the browser keeps the mouse, it does so without the lock. */
  get isUsable(): boolean {
    return this.isActive || this.isRefused;
  }

  /**
   * Returns whether the click is meant for the game; the first one only captures the mouse.
   * Some embedded browsers always refuse the capture. A refusal therefore lets clicks through.
   */
  handleClick(): boolean {
    if (this.isActive) return true;
    const isPlaying = this.isRefused;
    void this.ask();
    return isPlaying;
  }

  /**
   * Whoever plays on gets the mouse back, for example after Esc or after looking at another window. Has to be called
   * while a key is going down, because browsers only listen then.
   */
  handleKey(): void {
    const isHopeless = this.isRefused && !this.hasWorked;
    if (!this.isActive && !isHopeless) void this.ask();
  }

  /** Gives the mouse back to the page. */
  release(): void {
    this.isWanted = false;
    if (this.isActive) document.exitPointerLock();
  }

  private async ask(): Promise<void> {
    this.isWanted = true;
    if (this.isAsking) return;
    this.isAsking = true;
    for (let tries = 0; tries < MAX_TRIES && this.isWanted && !this.isActive; tries++) {
      // Some requests are never answered, for example while another window is in front.
      await Promise.race([this.request(), wait(RETRY_TIME)]);
      if (!this.isActive) await wait(RETRY_TIME);
    }
    this.isAsking = false;
  }

  private async request(): Promise<void> {
    try {
      await this.lock();
      this.isRefused = false;
      this.hasWorked = true;
      // A menu may have opened in the meantime.
      if (!this.isWanted) this.release();
    } catch {
      this.isRefused = true;
    }
  }

  private async lock(): Promise<void> {
    try {
      await this.canvas.requestPointerLock(RAW_MOVEMENT);
    } catch (error) {
      const isUnsupported = error instanceof DOMException && error.name === 'NotSupportedError';
      if (!isUnsupported) throw error;
      await this.canvas.requestPointerLock();
    }
  }
}
