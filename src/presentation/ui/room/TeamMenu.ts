import type { RoomTuning } from '../../../config/RoomTuning';
import type { RoomMember, RoomState } from '../../../room/RoomState';
import { TEAMS, type Team } from '../../../simulation/Team';
import { createElement } from '../createElement';
import { TeamColumn } from './TeamColumn';
import { namesOf, statusOf, titleOf } from './roomTexts';
import './room.css';

export interface TeamMenuActions {
  readonly chooseTeam: (team: Team) => void;
  readonly setReady: (isReady: boolean) => void;
}

/** Shown before and between matches. The buttons stay in place while the lists change, so that no click is lost. */
export class TeamMenu {
  private readonly title = createElement('h1', 'room-title');
  private readonly columns: readonly TeamColumn[];
  private readonly undecided = createElement('p', 'room-undecided');
  private readonly status = createElement('p', 'room-status');
  private readonly readyButton = createElement('button', 'room-button is-main');
  private readonly overlay: HTMLElement;
  private isReady = false;

  constructor(container: HTMLElement, { playersPerTeam, goalsToWin }: RoomTuning, actions: TeamMenuActions) {
    this.columns = TEAMS.map((team) => new TeamColumn(team, playersPerTeam, () => actions.chooseTeam(team)));
    this.readyButton.type = 'button';
    this.readyButton.addEventListener('click', () => actions.setReady(!this.isReady));
    this.status.setAttribute('role', 'status');
    const panel = createElement(
      'div',
      'room-panel',
      this.title,
      createElement('p', 'room-rule', `${goalsToWin} gole ilk ulaşan takım kazanır.`),
      createElement('div', 'room-teams', ...this.columns.map(({ element }) => element)),
      this.undecided,
      createElement('div', 'room-footer', this.status, this.readyButton),
    );
    this.overlay = createElement('div', 'room-overlay', panel);
    this.isVisible = false;
    container.append(this.overlay);
  }

  set isVisible(isVisible: boolean) {
    this.overlay.hidden = !isVisible;
  }

  update(room: RoomState, own: RoomMember): void {
    const undecided = room.members.filter(({ team }) => !team);
    this.isReady = own.isReady;
    this.title.textContent = titleOf(room);
    this.columns.forEach((column) => column.update(room.members, own));
    this.undecided.textContent = undecided.length > 0 ? `Takımsız: ${namesOf(undecided)}` : '';
    // Announced by screen readers, so it is only touched when it changes.
    const status = statusOf(room, own);
    if (this.status.textContent !== status) this.status.textContent = status;
    this.readyButton.disabled = !own.team;
    this.readyButton.textContent = own.isReady ? 'Vazgeç' : 'Hazırım';
    this.readyButton.classList.toggle('is-main', !own.isReady);
  }
}
