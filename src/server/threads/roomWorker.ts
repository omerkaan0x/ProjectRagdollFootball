import { parentPort, workerData } from 'node:worker_threads';
import type { RoomGuest } from '../PlayerConnection';
import { startRoom, type RoomSetup } from '../startRoom';
import type { FromRoom, ToRoom } from './threadMessages';

/** The entry point of a room's thread: passes on what `RoomThread` sends, and back what the room has to say. */
const mainThread = parentPort!;
const post = (message: FromRoom): void => mainThread.postMessage(message);

const room = await startRoom(workerData as RoomSetup, (status) => post({ type: 'status', status }));
const players = new Map<number, string>();

const handle = (message: ToRoom): void => {
  const { guest } = message;
  if (message.type === 'join') {
    const connection: RoomGuest = {
      send: (data) => post({ type: 'send', guest, data }),
      dismiss: (reason) => post({ type: 'dismiss', guest, reason }),
    };
    const id = room.join(connection, message.isOwner);
    // The host may have made the room smaller in the meantime.
    if (id === null) connection.dismiss('full');
    else players.set(guest, id);
    return;
  }
  const id = players.get(guest);
  if (id === undefined) return;
  if (message.type === 'message') {
    room.receive(id, message.message);
    return;
  }
  players.delete(guest);
  room.leave(id);
};

// Whatever has arrived before this line has been kept.
mainThread.on('message', handle);
