import { ipcMain, type MessagePortMain } from 'electron';
import { parseClientMessage } from '../../network/parseClientMessage';
import type { ClientMessage } from '../../network/messages';
import type { Seat } from '../../server/lobby/RunningRoom';
import type { PlayerConnection } from '../../server/PlayerConnection';
import type { DesktopFriend } from '../../shared/DesktopBridge';
import { CHANNELS, END_OF_LINE } from './channels';

export interface PageAnswers {
  /** `null` if there is nobody to talk to. `hangUp` ends the line from this side. */
  readonly enter: (page: PlayerConnection, hangUp: () => void) => Seat<ClientMessage> | null;
  readonly ownName: () => string;
  readonly friends: () => readonly DesktopFriend[];
  readonly invite: (friendId: string) => boolean;
}

/** The other end of `preload`. */
export const answerPage = ({ enter, ownName, friends, invite }: PageAnswers): void => {
  ipcMain.on(CHANNELS.line, ({ ports }) => connect(ports[0]!, enter));
  ipcMain.handle(CHANNELS.ownName, ownName);
  ipcMain.handle(CHANNELS.friends, friends);
  ipcMain.handle(CHANNELS.invite, (_event, friendId: unknown) => {
    const friend = friends().find(({ id }) => id === friendId);
    return friend ? invite(friend.id) : false;
  });
};

const connect = (port: MessagePortMain, enter: PageAnswers['enter']): void => {
  const hangUp = (): void => port.postMessage(END_OF_LINE);
  const seat = enter({ send: (data) => port.postMessage(typeof data === 'string' ? data : bufferOf(data)) }, hangUp);
  if (!seat) {
    hangUp();
    return;
  }
  port.on('message', ({ data }) => {
    const message = parseClientMessage(String(data));
    if (message) seat.receive(message);
  });
  // Also when the page is left or reloaded.
  port.on('close', () => seat.leave());
  port.start();
};

/** Only these bytes, although they may be part of a larger piece of memory. */
const bufferOf = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer;
