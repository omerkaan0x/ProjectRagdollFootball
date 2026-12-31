import { MAX_NAME_LENGTH, cleanName } from '../../../room/playerName';
import { createElement } from '../createElement';
import './room.css';

/** Asks for the name of the player and waits for a usable answer. */
export const askName = (container: HTMLElement, suggestion: string): Promise<string> =>
  new Promise((resolve) => {
    const input = createElement('input', 'room-input');
    Object.assign(input, { value: suggestion, maxLength: MAX_NAME_LENGTH, required: true, autocomplete: 'nickname' });
    input.setAttribute('aria-label', 'Adın');
    const form = createElement(
      'form',
      'room-panel is-small',
      createElement('h1', 'room-title', 'Adın ne?'),
      input,
      createElement('button', 'room-button is-main', 'Devam'),
    );
    const overlay = createElement('div', 'room-overlay', form);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = cleanName(input.value);
      if (!name) {
        input.value = '';
        input.reportValidity();
        return;
      }
      overlay.remove();
      resolve(name);
    });
    container.append(overlay);
    input.select();
  });
