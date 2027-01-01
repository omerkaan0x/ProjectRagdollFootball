import { hasPlace, type RoomSummary } from '../../../room/RoomSummary';
import { createButton } from '../createButton';
import type { ListRow } from '../KeyedList';
import { createElement } from '../createElement';
import { RoomCard } from './RoomCard';

/** One room in the list, with the button to join it. */
export class RoomRow implements ListRow<RoomSummary> {
  private readonly card = new RoomCard();
  private readonly button: HTMLButtonElement;
  readonly element: HTMLElement;

  constructor(onJoin: () => void) {
    this.button = createButton('room-button is-main', '', onJoin);
    this.element = createElement('li', 'lobby-row', this.card.element, this.button);
  }

  update(room: RoomSummary): void {
    const isFree = hasPlace(room);
    this.card.update(room);
    this.button.disabled = !isFree;
    this.button.textContent = isFree ? 'Katıl' : 'Dolu';
  }
}
