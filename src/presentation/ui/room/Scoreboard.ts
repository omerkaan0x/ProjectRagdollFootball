import type { RoomMember, RoomState } from '../../../room/RoomState';
import { TEAMS } from '../../../simulation/Team';
import { createElement } from '../createElement';
import { createPlayerList } from './PlayerRow';
import { TEAM_NAMES, pingText } from './roomTexts';
import './room.css';

/** The players of both teams with their pings, over the running match. The host can throw players out here as well. */
export class Scoreboard {
  private readonly lists;
  private readonly element: HTMLElement;

  constructor(container: HTMLElement, onKick: (playerId: string) => void) {
    this.lists = TEAMS.map((team) => ({ team, list: createPlayerList(onKick) }));
    const columns = this.lists.map(({ team, list }) =>
      createElement('section', `room-team is-${team}`, createElement('h2', 'room-team-name', TEAM_NAMES[team]), list.element),
    );
    this.element = createElement('div', 'room-panel room-teams scoreboard', ...columns);
    this.isVisible = false;
    container.append(this.element);
  }

  set isVisible(isVisible: boolean) {
    this.element.hidden = !isVisible;
  }

  update({ members, hostId }: RoomState, own: RoomMember): void {
    const entries = members.map((member) => {
      const isOwn = member.id === own.id;
      return { member, isOwn, canKick: own.id === hostId && !isOwn, mark: pingText(member.ping) };
    });
    for (const { team, list } of this.lists) list.update(entries.filter(({ member }) => member.team === team));
  }
}
