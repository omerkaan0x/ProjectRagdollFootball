import type { RoomMember } from '../../../room/RoomState';
import type { Team } from '../../../simulation/Team';
import { createElement } from '../createElement';
import { TEAM_NAMES } from './roomTexts';

/** One team in the menu: its players and the button to join it. */
export class TeamColumn {
  private readonly count = createElement('span', 'room-count');
  private readonly list = createElement('ul', 'room-list');
  private readonly button = createElement('button', 'room-button');
  readonly element: HTMLElement;

  constructor(
    private readonly team: Team,
    private readonly places: number,
    onJoin: () => void,
  ) {
    this.button.type = 'button';
    this.button.addEventListener('click', onJoin);
    const heading = createElement('h2', 'room-team-name', TEAM_NAMES[team], this.count);
    this.element = createElement('section', `room-team is-${team}`, heading, this.list, this.button);
  }

  update(members: readonly RoomMember[], own: RoomMember): void {
    const players = members.filter(({ team }) => team === this.team);
    const isOwn = own.team === this.team;
    const isFull = players.length >= this.places;
    this.count.textContent = `${players.length}/${this.places}`;
    this.list.replaceChildren(...players.map((player) => rowOf(player, player.id === own.id)));
    this.button.disabled = isOwn || isFull;
    this.button.textContent = isOwn ? 'Bu takımdasın' : isFull ? 'Dolu' : 'Katıl';
  }
}

const rowOf = ({ name, isReady }: RoomMember, isOwn: boolean): HTMLElement =>
  createElement(
    'li',
    isOwn ? 'room-row is-own' : 'room-row',
    createElement('span', 'room-name', name),
    createElement('span', isReady ? 'room-mark is-ready' : 'room-mark', isReady ? 'Hazır' : 'Bekliyor'),
  );
