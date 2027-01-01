import type { KeyboardMouseInput } from '../input/KeyboardMouseInput';
import type { Scoreboard } from '../presentation/ui/room/Scoreboard';
import type { TeamMenu } from '../presentation/ui/room/TeamMenu';
import { isOnPitch, type RoomState } from '../room/RoomState';
import type { GameScreen } from './GameScreen';
import type { OnlineView } from './OnlineView';

export interface RoomScreenParts {
  readonly screen: GameScreen;
  readonly view: OnlineView;
  readonly input: KeyboardMouseInput;
  readonly menu: TeamMenu;
  readonly scoreboard: Scoreboard;
}

/** `waiting`: not in the room yet. `choosing`: in the team menu. `playing`: on the pitch. */
type Mode = 'waiting' | 'choosing' | 'playing';

/** Switches between the team menu and the match, as the server says. */
export class RoomScreen {
  private playerId = '';
  private mode: Mode = 'waiting';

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
    this.change('waiting');
  }

  update(room: RoomState): void {
    const own = room.members.find(({ id }) => id === this.playerId);
    if (!own) return;
    this.parts.menu.update(room, own);
    this.parts.scoreboard.update(room.members, own.id);
    this.parts.screen.setNames(room.members);
    this.change(isOnPitch(room, own) ? 'playing' : 'choosing');
  }

  /** Only during a match: everywhere else the players are on the screen anyway. */
  showScoreboard(isWanted: boolean): void {
    this.parts.scoreboard.isVisible = isWanted && this.isPlaying;
  }

  private change(mode: Mode): void {
    if (mode === this.mode) return;
    const { screen, view, input, menu } = this.parts;
    this.mode = mode;
    menu.isVisible = mode === 'choosing';
    if (this.isPlaying) {
      view.join(this.playerId);
      screen.follow(this.playerId);
      input.resume();
    } else {
      view.leave();
      screen.follow(null);
      input.pause();
      this.showScoreboard(false);
    }
  }
}
