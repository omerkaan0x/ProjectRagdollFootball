import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopBridge } from '../../shared/DesktopBridge';
import { CHANNELS, END_OF_LINE } from './channels';

/** Runs before the page and is all it gets from the program: nothing else of Electron can be reached from there. */
const bridge: DesktopBridge = {
  openLine: (onMessage, onClose) => {
    const { port1: port, port2 } = new MessageChannel();
    port.onmessage = ({ data }) => {
      if (data !== END_OF_LINE) {
        onMessage(data);
        return;
      }
      port.close();
      onClose();
    };
    ipcRenderer.postMessage(CHANNELS.line, null, [port2]);
    return { send: (data) => port.postMessage(data), close: () => port.close() };
  },
  ownName: () => ipcRenderer.invoke(CHANNELS.ownName),
  onlineFriends: () => ipcRenderer.invoke(CHANNELS.friends),
  invite: (friendId) => ipcRenderer.invoke(CHANNELS.invite, friendId),
  onInvitation: (listener) => void ipcRenderer.on(CHANNELS.invitation, (_event, code: string) => listener(code)),
};

contextBridge.exposeInMainWorld('desktop', bridge);
