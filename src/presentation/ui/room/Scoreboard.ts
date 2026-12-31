import type { RoomMember } from '../../../room/RoomState';
import { TEAMS } from '../../../simulation/Team';
import { createElement } from '../createElement';
import { TEAM_NAMES, pingText } from './roomTexts';
import './room.css';

/** The players of both teams with their pings, over the running match. */
export class Scoreboard {
  private readonly element = createElement('div', 'room-panel room-teams scoreboard');

  constructor(container: HTMLElement) {
    this.isVisible = false;
    container.append(this.element);
  }

  set isVisible(isVisible: boolean) {
    this.element.hidden = !isVisible;
  }

  update(members: readonly RoomMember[], ownId: string): void {
    const teams = TEAMS.map((team) =>
      createElement(
        'section',
        `room-team is-${team}`,
        createElement('h2', 'room-team-name', TEAM_NAMES[team]),
        createElement(
          'ul',
          'room-list',
          ...members.filter((member) => member.team === team).map((member) => rowOf(member, member.id === ownId)),
        ),
      ),
    );
    this.element.replaceChildren(...teams);
  }
}

const rowOf = ({ name, ping }: RoomMember, isOwn: boolean): HTMLElement =>
  createElement(
    'li',
    isOwn ? 'room-row is-own' : 'room-row',
    createElement('span', 'room-name', name),
    createElement('span', 'room-mark', pingText(ping)),
  );
