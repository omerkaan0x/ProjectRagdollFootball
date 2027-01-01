import type { Team } from '../../../simulation/Team';
import { createButton } from '../createButton';
import { createElement } from '../createElement';
import { createPlayerList, type PlayerEntry } from './PlayerRow';
import { TEAM_NAMES } from './roomTexts';

export interface TeamColumnActions {
  readonly join: () => void;
  readonly kick: (playerId: string) => void;
}

/** One team in the menu: its players and the button to join it. */
export class TeamColumn {
  private readonly count = createElement('span', 'room-count');
  private readonly list;
  private readonly button: HTMLButtonElement;
  readonly element: HTMLElement;

  constructor(
    private readonly team: Team,
    { join, kick }: TeamColumnActions,
  ) {
    this.list = createPlayerList(kick);
    this.button = createButton('room-button', '', join);
    const heading = createElement('h2', 'room-team-name', TEAM_NAMES[team], this.count);
    this.element = createElement('section', `room-team is-${team}`, heading, this.list.element, this.button);
  }

  /** `entries`: everybody in the room. `places`: how many fit into the team. */
  update(entries: readonly PlayerEntry[], places: number): void {
    const players = entries.filter(({ member }) => member.team === this.team);
    const isOwn = players.some((player) => player.isOwn);
    const isFull = players.length >= places;
    this.count.textContent = `${players.length}/${places}`;
    this.list.update(players);
    this.button.disabled = isOwn || isFull;
    this.button.textContent = isOwn ? 'Bu takımdasın' : isFull ? 'Dolu' : 'Katıl';
  }
}
