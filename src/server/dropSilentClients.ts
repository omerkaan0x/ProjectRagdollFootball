import type { WebSocket, WebSocketServer } from 'ws';

/**
 * Hangs up on clients that give no sign of life, for example after their internet has failed. Nobody else
 * would notice, and the room would wait forever for a player who is gone.
 */
export const dropSilentClients = (sockets: WebSocketServer, silenceLimit: number): void => {
  const heard = new WeakSet<WebSocket>();
  sockets.on('connection', (socket) => {
    const hear = (): unknown => heard.add(socket);
    hear();
    socket.on('message', hear);
    // Browsers answer by themselves, even for a tab in the background.
    socket.on('pong', hear);
  });
  const timer = setInterval(() => {
    for (const socket of sockets.clients) {
      if (heard.delete(socket)) socket.ping();
      else socket.terminate();
    }
  }, silenceLimit * 1000);
  sockets.on('close', () => clearInterval(timer));
};
