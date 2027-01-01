import type { Server } from 'node:http';
import { WebSocketServer } from 'ws';
import { parseClientMessage } from '../network/parseClientMessage';
import type { Lobby } from './lobby/Lobby';

/** Far more than one command needs. */
const MAX_MESSAGE_BYTES = 1024;

/** Brings every WebSocket that arrives at `path` into the lobby. */
export const acceptPlayers = (server: Server, path: string, lobby: Lobby): WebSocketServer => {
  const sockets = new WebSocketServer({ server, path, maxPayload: MAX_MESSAGE_BYTES });
  sockets.on('connection', (socket) => {
    // Broken connections are always closed as well, and that is where the player leaves.
    socket.on('error', () => undefined);
    const seat = lobby.enter({ send: (data) => socket.send(data) });
    socket.on('message', (data) => {
      const message = parseClientMessage(String(data));
      if (message) seat.receive(message);
    });
    socket.on('close', () => seat.leave());
  });
  return sockets;
};
