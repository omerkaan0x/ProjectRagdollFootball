/** Without the ones that look alike: 0 and O, 1 and I. */
export const ROOM_CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

const ROOM_CODE = new RegExp(`^[${ROOM_CODE_LETTERS}]{${ROOM_CODE_LENGTH}}$`);

/** The code that stands for a room in links, or `null` if the text cannot be one. */
export const parseRoomCode = (text: string): string | null => {
  const code = text.trim().toUpperCase();
  return ROOM_CODE.test(code) ? code : null;
};
