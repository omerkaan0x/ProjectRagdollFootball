import type { RoomTuning } from '../config/RoomTuning';
import type { MatchConnection } from '../network/MatchConnection';
import { JoinMenu } from '../presentation/ui/lobby/JoinMenu';
import { LobbyMenu, type LobbyTexts } from '../presentation/ui/lobby/LobbyMenu';
import { suggestedRoomName } from '../presentation/ui/lobby/lobbyTexts';
import { SettingsDialog } from '../presentation/ui/settings/SettingsDialog';
import { LobbyScreen } from './LobbyScreen';
import type { RoomAddress } from './RoomAddress';
import { roomKeyOf } from './roomKeyStore';

export interface LobbySetup {
  readonly playerName: string;
  readonly tuning: RoomTuning;
  readonly texts: LobbyTexts;
  readonly address: RoomAddress;
  /** Exists as soon as the player can click on anything. */
  readonly server: () => MatchConnection;
}

/** Builds the menus for players without a room and connects them to the server. */
export const createLobbyScreen = (
  container: HTMLElement,
  { playerName, tuning, texts, address, server }: LobbySetup,
): LobbyScreen => {
  const join = (code: string): void => {
    server().joinRoom(code, roomKeyOf(code));
    screen.wait();
  };
  const dialog = new SettingsDialog(container, tuning);
  const lobbyMenu = new LobbyMenu(container, texts, {
    join: (code) => {
      screen.forget();
      join(code);
    },
    create: () =>
      dialog.open({
        title: 'Oda kur',
        action: 'Odayı kur',
        settings: { name: suggestedRoomName(playerName), ...tuning.defaults },
        isPossible: () => true,
        onConfirm: (settings) => {
          screen.forget();
          server().openRoom(settings);
        },
      }),
  });
  const joinMenu = new JoinMenu(container, {
    join: () => address.room && join(address.room),
    showAllRooms: () => screen.showAllRooms(),
  });
  const screen = new LobbyScreen({ lobbyMenu, joinMenu, dialog, address });
  return screen;
};
