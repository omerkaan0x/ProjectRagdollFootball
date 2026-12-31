import type { Server } from 'node:http';
import { WebSocketServer } from 'ws';
import { MATCH_FULL, encode } from '../network/messages';
import { parseClientMessage } from '../network/parseClientMessage';
import type { MatchRoom } from './MatchRoom';

/** Far more than one command needs. */
const MAX_MESSAGE_BYTES = 1024;

/** Connects every WebSocket that arrives at `path` to the room. */
export const acceptPlayers = (server: Server, path: string, room: MatchRoom): WebSocketServer => {
  const sockets = new WebSocketServer({ server, path, maxPayload: MAX_MESSAGE_BYTES });
  sockets.on('connection', (socket) => {
    // Broken connections are always closed as well, and that is where the player leaves.
    socket.on('error', () => undefined);
    const id = room.join({ send: (data) => socket.send(data) });
    if (id === null) {
      socket.close(MATCH_FULL);
      return;
    }
    socket.on('message', (data) => {
      const message = parseClientMessage(String(data));
      if (message?.type === 'command') room.receive(id, message.sequence, message.command);
      if (message?.type === 'ping') socket.send(encode({ type: 'pong', sentAt: message.sentAt }));
    });
    socket.on('close', () => room.leave(id));
  });
  return sockets;
};
