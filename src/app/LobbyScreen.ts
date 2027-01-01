import type { RefusalReason } from '../network/messages';
import type { JoinMenu } from '../presentation/ui/lobby/JoinMenu';
import type { LobbyMenu } from '../presentation/ui/lobby/LobbyMenu';
import { refusalText } from '../presentation/ui/lobby/lobbyTexts';
import type { SettingsDialog } from '../presentation/ui/settings/SettingsDialog';
import type { RoomSummary } from '../room/RoomSummary';
import type { RoomAddress } from './RoomAddress';

export interface LobbyScreenParts {
  readonly lobbyMenu: LobbyMenu;
  readonly joinMenu: JoinMenu;
  /** For a new room. */
  readonly dialog: SettingsDialog;
  readonly address: RoomAddress;
}

/** Getting into a room on the computer of a friend can take a few seconds. */
const WAITING = 'Odaya giriliyor…';

/**
 * What a player without a room sees: the one in the address of the page, to join it or not, or else all of them.
 * Nobody gets into a room without having asked for it.
 */
export class LobbyScreen {
  private rooms: readonly RoomSummary[] = [];

  constructor(private readonly parts: LobbyScreenParts) {}

  /** Called as long as the player is in no room. */
  update(rooms: readonly RoomSummary[]): void {
    this.rooms = rooms;
    if (this.parts.address.room && !this.proposed) this.giveUp('closed');
    this.show();
  }

  /** Somebody else wants the player to join this room. */
  propose(code: string): void {
    this.say('');
    this.parts.address.room = code;
    if (this.proposed) this.show();
  }

  /** The player has asked to get into a room. */
  wait(): void {
    this.say(WAITING);
  }

  /** The player has to look for another room. */
  refuse(reason: RefusalReason): void {
    this.say('');
    // Whether the room in the address is full can be seen in its menu, and it may have a place soon.
    if (reason === 'full' && this.proposed) return;
    this.giveUp(reason);
    this.show();
  }

  enter(code: string): void {
    this.parts.address.room = code;
    this.say('');
    this.hide();
  }

  /** The player does not want to get into the room in the address, or not any more. */
  forget(): void {
    this.parts.address.room = null;
    this.say('');
  }

  showAllRooms(): void {
    this.forget();
    this.show();
  }

  hide(): void {
    const { lobbyMenu, joinMenu, dialog } = this.parts;
    lobbyMenu.isVisible = joinMenu.isVisible = false;
    dialog.close();
  }

  private get proposed(): RoomSummary | undefined {
    return this.rooms.find(({ code }) => code === this.parts.address.room);
  }

  private say(text: string): void {
    this.parts.lobbyMenu.say(text);
    this.parts.joinMenu.say(text);
  }

  private giveUp(reason: RefusalReason): void {
    this.parts.address.room = null;
    this.parts.lobbyMenu.say(refusalText(reason));
  }

  private show(): void {
    const { proposed, rooms } = this;
    const { lobbyMenu, joinMenu } = this.parts;
    if (proposed) joinMenu.update(proposed);
    // For everybody else a room without players is as good as closed.
    lobbyMenu.update(rooms.filter(({ players }) => players > 0));
    joinMenu.isVisible = proposed !== undefined;
    lobbyMenu.isVisible = !proposed;
  }
}
