import type { CharacterStateName } from '../../simulation/character/states/CharacterState';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { SnapshotView } from '../SnapshotView';
import './hud.css';

const STATE_LABELS: Record<CharacterStateName, string> = {
  balanced: 'Ayakta',
  jumping: 'Havada',
  sliding: 'Kayıyor',
  fallen: 'Yerde',
  gettingUp: 'Kalkıyor',
  acrobatic: 'Röveşata',
  emoting: 'Emote',
};

export type ControlHint = readonly [key: string, action: string];

const CONTROLS: readonly ControlHint[] = [
  ['WASD', 'Hareket'],
  ['Shift', 'Koş'],
  ['Boşluk', 'Zıpla'],
  ['Sol tık', 'Basılı tut, bırak: şut'],
  ['Sağ tık', 'Basılı tut, bırak: havadan orta'],
  ['F', 'Basılı tut, bırak: kafa'],
  ['Havadaki top', 'Tıkla: vole, zıplayıp tıkla: röveşata'],
  ['A / D + şut', 'Falso'],
  ['Q', 'Topu kaldır, havadaysa sektir (basılı tut)'],
  ['C', 'Marsilya dönüşü'],
  ['R', 'Topu başının üstünden aşır'],
  ['Ctrl', 'Basılı tut: defans duruşu'],
  ['V', 'Ayak koy, topu al'],
  ['E', 'Kayarak müdahale (uzun koşunca uzağa)'],
  ['G', 'Kendini at'],
  ['B', 'Emote menüsü: fareyle seç ya da 1-4'],
  ['Fare', 'Kamera'],
  ['H', 'Bu listeyi kapat / aç'],
];

/** Score, shot power and balance of the local player. */
export class Hud implements SnapshotView {
  private playerId: string | null = null;
  private readonly root = document.createElement('div');
  private readonly score: HTMLElement;
  private readonly time: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly power: HTMLElement;
  private readonly balance: HTMLElement;
  private readonly state: HTMLElement;
  private readonly mouseHint: HTMLElement;
  private readonly controls: HTMLElement;

  constructor(container: HTMLElement, extraControls: readonly ControlHint[]) {
    const { root } = this;
    root.className = 'hud';
    root.innerHTML = `
      <div class="hud-score"><span data-part="score"></span><span class="hud-time" data-part="time" hidden></span></div>
      <div class="hud-banner" data-part="banner">GOL!</div>
      <div class="hud-mouse" data-part="mouse">Kamerayı çevirmek için sahaya tıkla</div>
      <div class="hud-power"><div data-part="power"></div></div>
      <div class="hud-status">
        <span data-part="state"></span>
        <div class="hud-balance" title="Denge"><div data-part="balance"></div></div>
      </div>
      <dl class="hud-controls" data-part="controls">${[...CONTROLS, ...extraControls].map(([key, action]) => `<dt>${key}</dt><dd>${action}</dd>`).join('')}</dl>`;
    container.append(root);
    const find = (name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    this.score = find('score');
    this.time = find('time');
    this.banner = find('banner');
    this.power = find('power');
    this.balance = find('balance');
    this.state = find('state');
    this.mouseHint = find('mouse');
    this.controls = find('controls');
    this.follow(null);
  }

  /** Without a player there is nothing to show. */
  follow(playerId: string | null): void {
    this.playerId = playerId;
    this.root.hidden = playerId === null;
  }

  /** What is left of the match, or nothing if it has no time limit. */
  showTime(text: string): void {
    this.time.hidden = text === '';
    setText(this.time, text);
  }

  /** The list of keys is in the way once they are known. */
  toggleControls(): void {
    this.controls.hidden = !this.controls.hidden;
  }

  /** Tells the player how to get the mouse back to the game. */
  askForMouse(isMissing: boolean): void {
    this.mouseHint.classList.toggle('is-visible', isMissing);
  }

  update({ characters, score, celebrating }: SimulationSnapshot): void {
    const player = characters.find(({ id }) => id === this.playerId);
    if (!player) return;
    setText(this.score, `${score.home} – ${score.away}`);
    setText(this.state, STATE_LABELS[player.state]);
    this.banner.classList.toggle('is-visible', celebrating !== null);
    this.power.parentElement!.classList.toggle('is-visible', player.shotPower > 0);
    this.power.style.transform = `scaleX(${player.shotPower})`;
    this.balance.style.transform = `scaleX(${player.state === 'fallen' ? 0 : player.balance})`;
  }
}

const setText = (element: HTMLElement, text: string): void => {
  if (element.textContent !== text) element.textContent = text;
};
