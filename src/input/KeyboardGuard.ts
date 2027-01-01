/** The part of the Keyboard Lock API that the game needs. Not every browser has it. */
interface KeyboardLock {
  lock(codes: readonly string[]): Promise<void>;
}

/** Together with Ctrl these close the tab or open another one, and no page in a tab can prevent that. */
const RESERVED_KEYS = ['KeyW', 'KeyT', 'KeyN'];

/** What the page looks like when it has been installed and has a window without tabs. */
const APP_WINDOW = '(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)';

/**
 * Keeps the browser from reacting to keys that are pressed while Ctrl is held. Ctrl + W only reaches a page that is in
 * full screen or has a window of its own, so in a tab the game is played in full screen. Where that is not possible, the
 * browser at least asks before the tab closes.
 */
export class KeyboardGuard {
  private isEntering = false;

  constructor(private readonly isHolding: () => boolean) {
    const refuse = (event: Event): void => {
      if (this.isHolding()) event.preventDefault();
    };
    addEventListener('beforeunload', refuse);
    // Ctrl and the wheel together would zoom the page.
    addEventListener('wheel', refuse, { passive: false });
  }

  /**
   * Has to be called during a click or while a key is going down, because browsers allow full screen only then. Ctrl
   * alone does not count for them, so it would be too late to wait for it.
   */
  claimKeys(): void {
    const { keyboard } = navigator as Navigator & { readonly keyboard?: KeyboardLock };
    if (!keyboard || this.isEntering || document.fullscreenElement || matchMedia(APP_WINDOW).matches) return;
    void this.enterFullScreen(keyboard);
  }

  private async enterFullScreen(keyboard: KeyboardLock): Promise<void> {
    this.isEntering = true;
    try {
      await document.documentElement.requestFullscreen();
      await keyboard.lock(RESERVED_KEYS);
    } catch {
      // Refused: the next press tries again.
    }
    this.isEntering = false;
  }
}
