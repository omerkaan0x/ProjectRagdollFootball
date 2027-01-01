/** A text as everybody may see it: one line, no invisible characters, not too long. Can end up empty. */
export const cleanLine = (text: string, maxLength: number): string => {
  const visible = text.normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{C}/gu, '').trim();
  return [...visible].slice(0, maxLength).join('').trim();
};
