import { createButton } from './createButton';

/** Milliseconds for which the button waits for the second click. */
const PATIENCE = 3000;

/** For what cannot be taken back: asks with its own text and only acts on a second click. */
export const createConfirmButton = (
  className: string,
  { text, question }: { readonly text: string; readonly question: string },
  onConfirm: () => void,
): HTMLButtonElement => {
  let isAsking = false;
  let patience: ReturnType<typeof setTimeout> | undefined;
  const ask = (isNowAsking: boolean): void => {
    clearTimeout(patience);
    isAsking = isNowAsking;
    button.textContent = isAsking ? question : text;
    button.classList.toggle('is-asking', isAsking);
    if (isAsking) patience = setTimeout(() => ask(false), PATIENCE);
  };
  const button = createButton(className, text, () => {
    const isConfirmed = isAsking;
    ask(!isConfirmed);
    if (isConfirmed) onConfirm();
  });
  return button;
};
