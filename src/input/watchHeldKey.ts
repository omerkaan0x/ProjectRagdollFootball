/**
 * Reports when a key goes down and when it is let go, also when the window loses the focus in between.
 * While `isWanted` says no, the key keeps its usual meaning in the browser.
 */
export const watchHeldKey = (code: string, isWanted: () => boolean, onChange: (isHeld: boolean) => void): void => {
  addEventListener('keydown', (event) => {
    if (event.code !== code || !isWanted()) return;
    event.preventDefault();
    if (!event.repeat) onChange(true);
  });
  addEventListener('keyup', (event) => {
    if (event.code === code) onChange(false);
  });
  addEventListener('blur', () => onChange(false));
};
