import { placesIn } from '../../../room/RoomSettings';
import type { RoomSummary } from '../../../room/RoomSummary';
import { createElement } from '../createElement';
import { rulesText } from '../settings/settingsTexts';
import { phaseText } from './lobbyTexts';

/** What a player wants to know about a room before joining it. */
export class RoomCard {
  private readonly name = createElement('span', 'room-name');
  private readonly players = createElement('span', 'lobby-players');
  private readonly rules = createElement('span', 'lobby-detail');
  private readonly phase = createElement('span', 'lobby-detail');
  readonly element = createElement('div', 'lobby-card', this.name, this.players, this.rules, this.phase);

  update({ settings, players, phase }: RoomSummary): void {
    this.name.textContent = settings.name;
    this.players.textContent = `${players}/${placesIn(settings)}`;
    this.rules.textContent = rulesText(settings);
    this.phase.textContent = phaseText(phase);
    this.phase.classList.toggle('is-playing', phase === 'playing');
  }
}
