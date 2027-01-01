import type { DesktopBridge, DesktopFriend } from '../../../shared/DesktopBridge';
import { createButton } from '../createButton';
import { createElement } from '../createElement';
import '../room/room.css';
import './friends.css';

/** All friends who are online at the moment. Lies over everything else. */
export class FriendsDialog {
  private overlay: HTMLElement | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly friends: Pick<DesktopBridge, 'onlineFriends' | 'invite'>,
  ) {}

  async open(): Promise<void> {
    this.close();
    const list = createElement('div', 'friends-list', createHint('Yükleniyor…'));
    const closeButton = createButton('room-button', 'Kapat', () => this.close());
    const overlay = createElement(
      'div',
      'room-overlay is-dialog',
      createElement(
        'div',
        'room-panel is-small',
        createElement('h1', 'room-title', 'Arkadaş davet et'),
        list,
        createElement('div', 'room-footer', closeButton),
      ),
    );
    overlay.addEventListener('keydown', ({ key }) => key === 'Escape' && this.close());
    this.overlay = overlay;
    this.container.append(overlay);
    closeButton.focus();
    const friends = [...(await this.friends.onlineFriends())].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    list.replaceChildren(
      friends.length > 0
        ? createElement('ul', 'room-list', ...friends.map((friend) => this.createRow(friend)))
        : createHint('Şu an çevrimiçi arkadaşın yok.'),
    );
  }

  close(): void {
    this.overlay?.remove();
    this.overlay = null;
  }

  private createRow({ id, name, isPlaying }: DesktopFriend): HTMLElement {
    const button = createButton('room-button', 'Davet et', async () => {
      button.disabled = true;
      const hasWorked = await this.friends.invite(id);
      button.textContent = hasWorked ? 'Davet edildi' : 'Yeniden dene';
      button.disabled = hasWorked;
    });
    button.setAttribute('aria-label', `${name} adlı arkadaşını davet et`);
    return createElement(
      'li',
      'room-row',
      createElement('span', 'room-name', name),
      createElement('span', 'room-mark', isPlaying ? 'Oyunda' : ''),
      button,
    );
  }
}

const createHint = (text: string): HTMLElement => createElement('p', 'friends-hint', text);
