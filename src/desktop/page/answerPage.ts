import { ipcMain, type MessagePortMain } from 'electron';
import type { ServiceClient } from '../service/ServiceClient';
import { CHANNELS, END_OF_LINE } from './channels';

/** The other end of `preload`. */
export const answerPage = (service: ServiceClient): void => {
  ipcMain.on(CHANNELS.line, ({ ports }) => connect(ports[0]!, service));
  ipcMain.handle(CHANNELS.ownName, () => service.ask('ownName'));
  ipcMain.handle(CHANNELS.friends, () => service.ask('friends'));
  ipcMain.handle(CHANNELS.invite, (_event, friend: unknown) => service.ask('invite', String(friend)));
};

const connect = (port: MessagePortMain, service: ServiceClient): void => {
  const visit = service.enter({
    onData: (data) => port.postMessage(typeof data === 'string' ? data : bufferOf(data)),
    onHangUp: () => port.postMessage(END_OF_LINE),
  });
  port.on('message', ({ data }) => visit.send(String(data)));
  // Also when the page is left or reloaded.
  port.on('close', () => visit.leave());
  port.start();
};

/** Only these bytes, although they may be part of a larger piece of memory. */
const bufferOf = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer;
