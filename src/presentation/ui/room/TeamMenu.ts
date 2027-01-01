import { startObstacle, type RoomMember, type RoomState } from '../../../room/RoomState';
import { TEAMS, type Team } from '../../../simulation/Team';
import { createButton } from '../createButton';
import { createElement } from '../createElement';
import { rulesText } from '../settings/settingsTexts';
import type { Invitation } from './Invitation';
import { createPlayerList, type PlayerEntry } from './PlayerRow';
import { TeamColumn } from './TeamColumn';
import { readinessOf, statusOf, titleOf } from './roomTexts';
import './room.css';

export interface TeamMenuActions {
  readonly chooseTeam: (team: Team) => void;
  readonly setReady: (isReady: boolean) => void;
  /** Brings others into the room. */
  readonly invitation: Invitation;
  readonly leave: () => void;
  /** This and the next two: only offered to the host. */
  readonly startMatch: () => void;
  readonly kick: (playerId: string) => void;
  readonly editSettings: () => void;
}

/** Shown before and between matches. The buttons stay in place while the lists change, so that no click is lost. */
export class TeamMenu {
  private readonly name = createElement('span', 'room-name');
  private readonly title = createElement('h1', 'room-title');
  private readonly rules = createElement('p', 'room-rule');
  private readonly columns: readonly TeamColumn[];
  private readonly undecided;
  private readonly undecidedSection: HTMLElement;
  private readonly status = createElement('p', 'room-status');
  private readonly settingsButton: HTMLButtonElement;
  private readonly readyButton: HTMLButtonElement;
  private readonly startButton: HTMLButtonElement;
  private readonly overlay: HTMLElement;
  private isReady = false;

  constructor(
    container: HTMLElement,
    private readonly actions: TeamMenuActions,
  ) {
    const { kick } = actions;
    this.columns = TEAMS.map((team) => new TeamColumn(team, { join: () => actions.chooseTeam(team), kick }));
    this.undecided = createPlayerList(kick);
    this.undecidedSection = createElement('section', 'room-undecided', createElement('h2', 'room-team-name', 'Takım seçmeyenler'), this.undecided.element);
    this.settingsButton = createButton('room-button', 'Ayarlar', actions.editSettings);
    this.readyButton = createButton('room-button is-main', '', () => actions.setReady(!this.isReady));
    this.startButton = createButton('room-button is-main', 'Maçı başlat', actions.startMatch);
    this.status.setAttribute('role', 'status');
    const panel = createElement(
      'div',
      'room-panel',
      createElement(
        'div',
        'room-head',
        this.name,
        actions.invitation.element,
        this.settingsButton,
        createButton('room-button', 'Odadan çık', actions.leave),
      ),
      this.title,
      this.rules,
      createElement('div', 'room-teams', ...this.columns.map(({ element }) => element)),
      this.undecidedSection,
      createElement('div', 'room-footer', this.status, this.readyButton, this.startButton),
    );
    this.overlay = createElement('div', 'room-overlay', panel);
    this.isVisible = false;
    container.append(this.overlay);
  }

  set isVisible(isVisible: boolean) {
    this.overlay.hidden = !isVisible;
    if (!isVisible) this.actions.invitation.close();
  }

  update(room: RoomState, own: RoomMember): void {
    const { settings, members, hostId, phase } = room;
    const isHost = own.id === hostId;
    const entries = members.map((member): PlayerEntry => {
      const isOwn = member.id === own.id;
      return { member, isOwn, canKick: isHost && !isOwn, ...readinessOf(room, member) };
    });
    const undecided = entries.filter(({ member }) => !member.team);
    this.name.textContent = settings.name;
    this.title.textContent = titleOf(room);
    this.rules.textContent = rulesText(settings);
    this.columns.forEach((column) => column.update(entries, settings.playersPerTeam));
    this.undecided.update(undecided);
    this.undecidedSection.hidden = undecided.length === 0;
    // Announced by screen readers, so it is only touched when it changes.
    const status = statusOf(room, own);
    if (this.status.textContent !== status) this.status.textContent = status;
    // The host starts the match, but gets into one that is running like everybody else.
    const canStart = isHost && phase === 'lobby';
    this.settingsButton.hidden = this.startButton.hidden = !canStart;
    this.startButton.disabled = startObstacle(room) !== null;
    this.readyButton.hidden = canStart;
    this.updateReadiness(own, phase === 'playing');
  }

  private updateReadiness({ team, isReady }: RoomMember, isPlaying: boolean): void {
    this.isReady = isReady;
    this.readyButton.disabled = !team;
    this.readyButton.textContent = isReady ? 'Vazgeç' : isPlaying ? 'Maça gir' : 'Hazırım';
    this.readyButton.classList.toggle('is-main', !isReady);
  }
}
