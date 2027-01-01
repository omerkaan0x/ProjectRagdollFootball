import type { KeyboardMouseInput } from '../input/KeyboardMouseInput';
import type { CornerButton } from '../presentation/ui/CornerButton';
import type { Scoreboard } from '../presentation/ui/room/Scoreboard';
import type { TeamMenu } from '../presentation/ui/room/TeamMenu';
import type { SettingsDialog } from '../presentation/ui/settings/SettingsDialog';
import { hasRoomFor, isOnPitch, type RoomState } from '../room/RoomState';
import type { RoomSettings } from '../room/RoomSettings';
import type { GameScreen } from './GameScreen';
import type { OnlineView } from './OnlineView';

export interface RoomScreenParts {
  readonly screen: GameScreen;
  readonly view: OnlineView;
  readonly input: KeyboardMouseInput;
  readonly menu: TeamMenu;
  /** For changing the settings of the room. */
  readonly dialog: SettingsDialog;
  readonly scoreboard: Scoreboard;
  /** Both only during a match: the menu has its own. */
  readonly leaveButton: CornerButton;
  readonly playersButton: CornerButton;
}

/** `waiting`: not in the room yet. `choosing`: in the team menu. `playing`: on the pitch. */
type Mode = 'waiting' | 'choosing' | 'playing';

/** Switches between the team menu and the match, as the server says. */
export class RoomScreen {
  private playerId = '';
  private mode: Mode = 'waiting';
  private room: RoomState | null = null;
  private isHoldingTable = false;
  private isTablePinned = false;

  constructor(private readonly parts: RoomScreenParts) {
    parts.input.pause();
  }

  get isPlaying(): boolean {
    return this.mode === 'playing';
  }

  join(playerId: string): void {
    this.playerId = playerId;
    this.change('waiting');
  }

  leave(): void {
    this.room = null;
    this.change('waiting');
  }

  update(room: RoomState): void {
    const own = room.members.find(({ id }) => id === this.playerId);
    if (!own) return;
    const { menu, scoreboard, screen, dialog, playersButton } = this.parts;
    this.room = room;
    menu.update(room, own);
    scoreboard.update(room, own);
    screen.showTime(room.timeLeft);
    screen.setNames(room.members);
    this.change(isOnPitch(room, own) ? 'playing' : 'choosing');
    const isHost = own.id === room.hostId;
    playersButton.isVisible = this.isPlaying && isHost;
    if (!isHost || room.phase === 'playing') dialog.close();
    if (!isHost) this.pinTable(false);
  }

  /** Only during a match: everywhere else the players are on the screen anyway. */
  holdTable(isHeld: boolean): void {
    this.isHoldingTable = isHeld;
    this.showTable();
  }

  /** The mouse cannot reach a table that is only there as long as a key is held. */
  togglePinnedTable(): void {
    this.pinTable(!this.isTablePinned);
  }

  editSettings(onConfirm: (settings: RoomSettings) => void): void {
    if (!this.room) return;
    const { settings, members } = this.room;
    const isPossible = (rules: Pick<RoomSettings, 'playersPerTeam'>): boolean => hasRoomFor(rules, members);
    this.parts.dialog.open({ title: 'Ayarlar', action: 'Kaydet', settings, isPossible, onConfirm });
  }

  private pinTable(isPinned: boolean): void {
    this.isTablePinned = isPinned;
    this.showTable();
  }

  private showTable(): void {
    this.parts.scoreboard.isVisible = this.isPlaying && (this.isHoldingTable || this.isTablePinned);
  }

  private change(mode: Mode): void {
    if (mode === this.mode) return;
    const { screen, view, input, menu, dialog, leaveButton, playersButton } = this.parts;
    this.mode = mode;
    menu.isVisible = mode === 'choosing';
    leaveButton.isVisible = this.isPlaying;
    playersButton.isVisible = false;
    this.pinTable(false);
    dialog.close();
    if (this.isPlaying) {
      view.join(this.playerId);
      screen.follow(this.playerId);
      input.resume();
    } else {
      view.leave();
      screen.follow(null);
      input.pause();
    }
  }
}
