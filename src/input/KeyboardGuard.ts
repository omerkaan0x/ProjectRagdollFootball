/** The part of the Keyboard Lock API that the game needs. Not every browser has it. */
interface KeyboardLock {
  lock(codes: readonly string[]): Promise<void>;
}

/** Together with Ctrl these close the tab or open another one, and no page in a window can prevent that. */
const RESERVED_KEYS = ['KeyW', 'KeyT', 'KeyN'];

/**
 * Keeps the browser from reacting to keys that are pressed while Ctrl is held. Ctrl + W only reaches a page in full
 * screen, so the game goes there the first time Ctrl is used. Whoever leaves it again is asked before the tab closes.
 */
export class KeyboardGuard {
  private hasFullScreen = false;

  constructor(private readonly isHolding: () => boolean) {
    const refuse = (event: Event): void => {
      if (this.isHolding()) event.preventDefault();
    };
    addEventListener('beforeunload', refuse);
    // Ctrl and the wheel together would zoom the page.
    addEventListener('wheel', refuse, { passive: false });
  }

  /** Has to be called while a key is going down, because browsers allow full screen only then. */
  claimKeys(): void {
    const { keyboard } = navigator as Navigator & { readonly keyboard?: KeyboardLock };
    if (this.hasFullScreen || !keyboard) return;
    this.hasFullScreen = true;
    void this.enterFullScreen(keyboard);
  }

  private async enterFullScreen(keyboard: KeyboardLock): Promise<void> {
    try {
      await document.documentElement.requestFullscreen();
      await keyboard.lock(RESERVED_KEYS);
    } catch {
      // Refused: the next press tries again.
      this.hasFullScreen = false;
    }
  }
}
