/** Everybody who wants to hear about something. */
export class Listeners<Listener extends object> {
  private readonly all = new Set<Listener>();

  get isEmpty(): boolean {
    return this.all.size === 0;
  }

  /** Returns how to stop listening. */
  add(listener: Listener): () => void {
    this.all.add(listener);
    return () => void this.all.delete(listener);
  }

  /** Who stops listening in the meantime hears nothing any more. */
  tell(say: (listener: Listener) => void): void {
    for (const listener of [...this.all]) if (this.all.has(listener)) say(listener);
  }
}
