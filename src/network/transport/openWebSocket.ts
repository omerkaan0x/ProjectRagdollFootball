import type { OpenTransport } from './Transport';

export const openWebSocket: OpenTransport = (url, { onMessage, onClose }) => {
  const socket = new WebSocket(url);
  socket.binaryType = 'arraybuffer';
  socket.onmessage = ({ data }) => onMessage(data);
  socket.onclose = ({ code }) => onClose(code);
  return {
    send: (data) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(data);
    },
    close: () => {
      socket.onmessage = socket.onclose = null;
      socket.close();
    },
  };
};
