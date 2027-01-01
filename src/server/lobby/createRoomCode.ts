import { randomInt } from 'node:crypto';
import { ROOM_CODE_LENGTH, ROOM_CODE_LETTERS } from '../../room/roomCode';

/** Random, so that an old link never leads into somebody else's room. */
export const createRoomCode = (isTaken: (code: string) => boolean): string => {
  const letter = (): string => ROOM_CODE_LETTERS[randomInt(ROOM_CODE_LETTERS.length)]!;
  let code: string;
  do code = Array.from({ length: ROOM_CODE_LENGTH }, letter).join('');
  while (isTaken(code));
  return code;
};
