import { cleanLine } from './cleanLine';

/** Enough for the name of a player and a word after it. */
export const MAX_ROOM_NAME_LENGTH = 28;

export const cleanRoomName = (text: string): string => cleanLine(text, MAX_ROOM_NAME_LENGTH);
