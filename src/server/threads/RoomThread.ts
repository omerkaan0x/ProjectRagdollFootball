import { Worker } from 'node:worker_threads';
import type { RoomMessage } from '../../network/messages';
import type { RoomEvents, RunningRoom, Seat } from '../lobby/RunningRoom';
import type { RoomGuest } from '../PlayerConnection';
import type { RoomSetup } from '../startRoom';
import type { FromRoom, ToRoom } from './threadMessages';

/**
 * A room in a thread of its own, see `roomWorker`. A full match needs more than half of the time that one thread has:
 * in the same thread two of them would hold each other up, here each has all the time it needs.
 */
export class RoomThread implements RunningRoom {
  private readonly worker: Worker;
  /** Those who have left are not in it, although messages to them may still be on their way. */
  private readonly guests = new Map<number, RoomGuest>();
  private joined = 0;
  private isClosed = false;

  /** `file`: where `roomWorker` is after the build. */
  constructor(file: URL, setup: RoomSetup, events: RoomEvents) {
    this.worker = new Worker(file, { workerData: setup });
    this.worker.on('message', (message: FromRoom) => {
      if (message.type === 'status') events.onStatus(message.status);
      else if (message.type === 'send') this.guests.get(message.guest)?.send(message.data);
      else this.guests.get(message.guest)?.dismiss(message.reason);
    });
    this.worker.on('error', (error) => console.error('Bir oda hata verip kapandı:', error));
    this.worker.on('exit', () => {
      if (!this.isClosed) events.onBreakdown();
    });
  }

  join(connection: RoomGuest, isOwner: boolean): Seat<RoomMessage> {
    const guest = ++this.joined;
    this.guests.set(guest, connection);
    this.post({ type: 'join', guest, isOwner });
    return {
      receive: (message) => this.post({ type: 'message', guest, message }),
      leave: () => {
        this.guests.delete(guest);
        this.post({ type: 'leave', guest });
      },
    };
  }

  /** The physics world goes with the thread. */
  async close(): Promise<void> {
    this.isClosed = true;
    await this.worker.terminate();
  }

  private post(message: ToRoom): void {
    this.worker.postMessage(message);
  }
}
