import { hasPlace, type RoomSummary } from '../../../room/RoomSummary';
import { createButton } from '../createButton';
import { createElement } from '../createElement';
import { RoomCard } from './RoomCard';
import '../room/room.css';
import './lobby.css';

export interface JoinMenuActions {
  readonly join: () => void;
  readonly showAllRooms: () => void;
}

/** Asks whoever comes with a link whether they want to join its room. */
export class JoinMenu {
  private readonly card = new RoomCard();
  private readonly status = createElement('p', 'room-status');
  private readonly joinButton: HTMLButtonElement;
  private readonly overlay: HTMLElement;

  constructor(container: HTMLElement, { join, showAllRooms }: JoinMenuActions) {
    this.joinButton = createButton('room-button is-main', '', join);
    this.status.setAttribute('role', 'status');
    const panel = createElement(
      'div',
      'room-panel is-small',
      createElement('h1', 'room-title', 'Odaya katıl'),
      this.card.element,
      this.status,
      createElement('div', 'room-footer', createButton('room-button', 'Diğer odalar', showAllRooms), this.joinButton),
    );
    this.overlay = createElement('div', 'room-overlay', panel);
    this.isVisible = false;
    this.say('');
    container.append(this.overlay);
  }

  set isVisible(isVisible: boolean) {
    this.overlay.hidden = !isVisible;
  }

  /** An empty text takes the last message away. */
  say(text: string): void {
    this.status.textContent = text;
    this.status.hidden = !text;
  }

  update(room: RoomSummary): void {
    const isFree = hasPlace(room);
    this.card.update(room);
    this.joinButton.disabled = !isFree;
    this.joinButton.textContent = isFree ? 'Katıl' : 'Dolu';
  }
}
