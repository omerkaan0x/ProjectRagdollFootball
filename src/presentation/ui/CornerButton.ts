import { createButton } from './createButton';
import './modeLink.css';

/** A button in the corner of the running match, below the link to the other game mode. */
export class CornerButton {
  private readonly element: HTMLButtonElement;

  constructor(container: HTMLElement, text: string, place: 'is-second' | 'is-third', onClick: () => void) {
    this.element = createButton(`mode-link ${place}`, text, onClick);
    this.isVisible = false;
    container.append(this.element);
  }

  set isVisible(isVisible: boolean) {
    this.element.hidden = !isVisible;
  }
}
