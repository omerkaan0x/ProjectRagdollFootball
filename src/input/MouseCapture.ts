/** Locks the mouse to the game so that moving it turns the camera. */
export class MouseCapture {
  private isRefused = false;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  get isActive(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /**
   * Returns whether the click is meant for the game; the first one only captures the mouse.
   * Some embedded browsers always refuse the capture and every browser refuses right after Esc. A refusal
   * therefore lets clicks through, and each click tries again.
   */
  handleClick(): boolean {
    if (this.isActive) return true;
    void this.request();
    return this.isRefused;
  }

  /** Gives the mouse back to the page. */
  release(): void {
    if (this.isActive) document.exitPointerLock();
  }

  private async request(): Promise<void> {
    try {
      await this.canvas.requestPointerLock();
      this.isRefused = false;
    } catch {
      this.isRefused = true;
    }
  }
}
