import type { RoomMember } from '../../../room/RoomState';
import { createConfirmButton } from '../createConfirmButton';
import { createElement } from '../createElement';
import { KeyedList, type ListRow } from '../KeyedList';

export interface PlayerEntry {
  readonly member: RoomMember;
  readonly isOwn: boolean;
  /** Whether the one who looks at the list may throw this player out. */
  readonly canKick: boolean;
  /** What the list tells about the player besides the name. */
  readonly mark: string;
  readonly isGood?: boolean;
}

/** One player in any of the lists. */
export class PlayerRow implements ListRow<PlayerEntry> {
  private readonly name = createElement('span', 'room-name');
  private readonly mark = createElement('span', 'room-mark');
  private readonly kickButton: HTMLButtonElement;
  readonly element: HTMLElement;

  constructor(onKick: () => void) {
    this.kickButton = createConfirmButton('room-button is-kick', { text: 'At', question: 'Emin misin?' }, onKick);
    this.element = createElement('li', 'room-row', this.name, this.mark, this.kickButton);
  }

  update({ member, isOwn, canKick, mark, isGood = false }: PlayerEntry): void {
    this.name.textContent = member.name;
    this.mark.textContent = mark;
    this.mark.classList.toggle('is-ready', isGood);
    this.element.classList.toggle('is-own', isOwn);
    this.kickButton.hidden = !canKick;
    this.kickButton.title = `${member.name} adlı oyuncuyu odadan çıkar`;
  }
}

export const createPlayerList = (onKick: (playerId: string) => void): KeyedList<PlayerEntry> =>
  new KeyedList('room-list', ({ member }) => member.id, ({ member }) => new PlayerRow(() => onKick(member.id)));
