import type { RoomTuning } from '../config/RoomTuning';
import type { MatchConnection } from '../network/MatchConnection';
import { CornerButton } from '../presentation/ui/CornerButton';
import type { Invitation } from '../presentation/ui/room/Invitation';
import { Scoreboard } from '../presentation/ui/room/Scoreboard';
import { TeamMenu } from '../presentation/ui/room/TeamMenu';
import { SettingsDialog } from '../presentation/ui/settings/SettingsDialog';
import { RoomScreen, type RoomScreenParts } from './RoomScreen';

export interface RoomScreenSetup extends Pick<RoomScreenParts, 'screen' | 'view' | 'input'> {
  readonly tuning: RoomTuning;
  /** Brings others into the room. */
  readonly invitation: Invitation;
  readonly onLeave: () => void;
  /** Exists as soon as the player can click on anything. */
  readonly server: () => MatchConnection;
}

/** Builds what players see in a room, before and during a match, and connects it to the server. */
export const createRoomScreen = (
  container: HTMLElement,
  { screen, view, input, tuning, invitation, onLeave, server }: RoomScreenSetup,
): RoomScreen => {
  const kick = (playerId: string): void => server().kick(playerId);
  const leave = (): void => {
    onLeave();
    server().leaveRoom();
  };
  const menu = new TeamMenu(container, {
    chooseTeam: (team) => server().chooseTeam(team),
    setReady: (isReady) => server().setReady(isReady),
    invitation,
    leave,
    startMatch: () => server().startMatch(),
    kick,
    editSettings: () => room.editSettings((settings) => server().changeSettings(settings)),
  });
  const room = new RoomScreen({
    screen,
    view,
    input,
    menu,
    dialog: new SettingsDialog(container, tuning),
    scoreboard: new Scoreboard(container, kick),
    leaveButton: new CornerButton(container, 'Odadan çık', 'is-second', leave),
    playersButton: new CornerButton(container, 'Oyuncular', 'is-third', () => room.togglePinnedTable()),
  });
  return room;
};
