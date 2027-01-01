import type { RoomSummary } from '../../../room/RoomSummary';
import { createButton } from '../createButton';
import { createElement } from '../createElement';
import { KeyedList } from '../KeyedList';
import { RoomRow } from './RoomRow';
import '../room/room.css';
import './lobby.css';

export interface LobbyMenuActions {
  readonly join: (code: string) => void;
  /** The player wants a room of their own. */
  readonly create: () => void;
}

export interface LobbyTexts {
  readonly title: string;
  /** While there are no rooms. */
  readonly empty: string;
}

/** Shown to players without a room: all rooms to choose from. */
export class LobbyMenu {
  private readonly list: KeyedList<RoomSummary>;
  private readonly hint = createElement('p', 'lobby-hint');
  private readonly status = createElement('p', 'room-status lobby-status');
  private readonly overlay: HTMLElement;

  constructor(container: HTMLElement, { title, empty }: LobbyTexts, { join, create }: LobbyMenuActions) {
    this.hint.textContent = empty;
    this.list = new KeyedList('lobby-list', ({ code }) => code, ({ code }) => new RoomRow(() => join(code)));
    this.status.setAttribute('role', 'status');
    const panel = createElement(
      'div',
      'room-panel lobby',
      createElement('div', 'room-head', createElement('h1', 'room-title', title), createButton('room-button', 'Oda kur', create)),
      this.status,
      createElement('div', 'lobby-rooms', this.hint, this.list.element),
    );
    this.overlay = createElement('div', 'room-overlay', panel);
    this.isVisible = false;
    container.append(this.overlay);
  }

  set isVisible(isVisible: boolean) {
    this.overlay.hidden = !isVisible;
  }

  update(rooms: readonly RoomSummary[]): void {
    this.hint.hidden = rooms.length > 0;
    this.list.update(rooms);
  }

  /** An empty text takes the last message away. */
  say(text: string): void {
    this.status.textContent = text;
  }
}
