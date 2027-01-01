import { createButton } from '../createButton';
import type { Invitation } from './Invitation';

const TEXT = 'Davet linkini kopyala';
/** Milliseconds for which the button says that it has worked. */
const CONFIRMATION_TIME = 2000;

/** Puts the link to the room on the clipboard, ready to be sent to friends. */
export const createLinkInvitation = (linkOfRoom: () => string): Invitation => {
  let confirmation: ReturnType<typeof setTimeout> | undefined;
  const confirm = (): void => {
    clearTimeout(confirmation);
    button.textContent = 'Kopyalandı';
    confirmation = setTimeout(() => (button.textContent = TEXT), CONFIRMATION_TIME);
  };
  const button = createButton('room-button', TEXT, () => {
    const link = linkOfRoom();
    // Some browsers keep the clipboard to themselves. Then the player copies the link by hand.
    copy(link).then(confirm, () => prompt('Bu linki arkadaşına gönder:', link));
  });
  return { element: button, close: () => undefined };
};

/** Pages without encryption have no clipboard at all. */
const copy = async (text: string): Promise<void> => navigator.clipboard.writeText(text);
