import type { MatchRules, RoomTuning } from '../../../config/RoomTuning';
import { MAX_ROOM_NAME_LENGTH, cleanRoomName } from '../../../room/roomName';
import type { RoomSettings } from '../../../room/RoomSettings';
import { createButton } from '../createButton';
import { createElement } from '../createElement';
import { ChoiceGroup } from './ChoiceGroup';
import { goalsText, matchTimeText, teamSizeText } from './settingsTexts';
import '../room/room.css';
import './settings.css';

export interface SettingsRequest {
  readonly title: string;
  /** What the button says that accepts the settings. */
  readonly action: string;
  /** Where the player starts from. */
  readonly settings: RoomSettings;
  /** Whether these rules suit the players who are there already. */
  readonly isPossible: (rules: MatchRules) => boolean;
  readonly onConfirm: (settings: RoomSettings) => void;
}

/** The menu in which the host sets up the room and its matches. Lies over everything else. */
export class SettingsDialog {
  private overlay: HTMLElement | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly tuning: RoomTuning,
  ) {}

  open(request: SettingsRequest): void {
    this.close();
    const { choices } = this.tuning;
    const { settings } = request;
    const name = createNameInput(settings.name);
    const playersPerTeam = new ChoiceGroup(
      'Takımlar',
      choices.playersPerTeam.map((value) => ({
        value,
        text: teamSizeText(value),
        isPossible: request.isPossible({ ...settings, playersPerTeam: value }),
      })),
      settings.playersPerTeam,
    );
    const goalsToWin = new ChoiceGroup('Kazanmak için', withTexts(choices.goalsToWin, goalsText), settings.goalsToWin);
    const matchTime = new ChoiceGroup('Maç süresi', withTexts(choices.matchTime, matchTimeText), settings.matchTime);

    const form = createElement(
      'form',
      'room-panel settings',
      createElement('h1', 'room-title', request.title),
      createSection('Oda ayarları', createElement('label', 'settings-field', createElement('span', 'settings-label', 'Oda adı'), name), playersPerTeam.element),
      createSection('Maç ayarları', goalsToWin.element, matchTime.element),
      createElement(
        'div',
        'room-footer',
        createButton('room-button', 'Vazgeç', () => this.close()),
        createElement('button', 'room-button is-main', request.action),
      ),
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const cleanName = cleanRoomName(name.value);
      if (!cleanName) {
        name.value = '';
        name.reportValidity();
        return;
      }
      this.close();
      request.onConfirm({
        name: cleanName,
        playersPerTeam: playersPerTeam.value,
        goalsToWin: goalsToWin.value,
        matchTime: matchTime.value,
      });
    });
    this.overlay = createElement('div', 'room-overlay is-dialog', form);
    this.overlay.addEventListener('keydown', ({ key }) => key === 'Escape' && this.close());
    this.container.append(this.overlay);
    name.focus();
  }

  close(): void {
    this.overlay?.remove();
    this.overlay = null;
  }
}

const withTexts = <Value>(values: readonly Value[], textOf: (value: Value) => string) =>
  values.map((value) => ({ value, text: textOf(value), isPossible: true }));

const createNameInput = (value: string): HTMLInputElement => {
  const input = createElement('input', 'room-input');
  return Object.assign(input, { value, maxLength: MAX_ROOM_NAME_LENGTH, required: true, autocomplete: 'off' });
};

const createSection = (title: string, ...fields: readonly HTMLElement[]): HTMLElement =>
  createElement('section', 'settings-section', createElement('h2', 'settings-title', title), ...fields);
