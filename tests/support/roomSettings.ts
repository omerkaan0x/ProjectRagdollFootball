import { createRoomTuning } from '../../src/config/RoomTuning';
import type { RoomSettings } from '../../src/room/RoomSettings';

/** A room with the usual rules. */
export const roomSettings = (changes: Partial<RoomSettings> = {}): RoomSettings => ({
  name: 'Oda',
  ...createRoomTuning().defaults,
  ...changes,
});
