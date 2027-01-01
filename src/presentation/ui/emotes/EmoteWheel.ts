import { EMOTE_NAMES, type EmoteName } from '../../../simulation/character/emotes/Emote';
import { createElement } from '../createElement';
import { EMOTE_LOOKS } from './emoteLooks';
import './emotes.css';

/** The emotes around the middle of the screen, each with the number that picks it. */
export class EmoteWheel {
  private readonly root: HTMLElement;
  private readonly slots: ReadonlyMap<EmoteName, HTMLElement>;

  constructor(container: HTMLElement) {
    this.slots = new Map(EMOTE_NAMES.map((name, index) => [name, createSlot(name, index)]));
    const hint = createElement('div', 'emote-hint', 'Fareyle seç ya da 1-4');
    this.root = createElement('div', 'emote-wheel', hint, ...this.slots.values());
    this.root.hidden = true;
    container.append(this.root);
  }

  show(selected: EmoteName | null): void {
    this.root.hidden = false;
    this.slots.forEach((slot, name) => slot.classList.toggle('is-selected', name === selected));
  }

  hide(): void {
    this.root.hidden = true;
  }
}

const createSlot = (name: EmoteName, index: number): HTMLElement => {
  const { label, figure, head } = EMOTE_LOOKS[name];
  const slot = createElement('div', 'emote-slot');
  slot.style.setProperty('--turn', `${index / EMOTE_NAMES.length}turn`);
  slot.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${figure}"/><circle cx="${head[0]}" cy="${head[1]}" r="5.5"/></svg>`;
  slot.append(createElement('span', 'emote-label', label), createElement('span', 'emote-number', String(index + 1)));
  return slot;
};
