export const MAX_NAME_LENGTH = 16;

/** A name as everybody may see it: one line, no invisible characters, not too long. Can end up empty. */
export const cleanName = (text: string): string => {
  const visible = text.normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{C}/gu, '').trim();
  return [...visible].slice(0, MAX_NAME_LENGTH).join('').trim();
};
