/** Changes from one look to another and back, always at the same pace. */
export class Fade {
  private current = 0;

  constructor(
    /** Seconds for the whole way. */
    private readonly time: number,
  ) {}

  /** 0 to 1. */
  get share(): number {
    return this.current;
  }

  reset(): void {
    this.current = 0;
  }

  advance(isWanted: boolean, dt: number): void {
    const change = dt / this.time;
    this.current = isWanted ? Math.min(1, this.current + change) : Math.max(0, this.current - change);
  }
}
