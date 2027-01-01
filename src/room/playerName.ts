import { cleanLine } from './cleanLine';

export const MAX_NAME_LENGTH = 16;

export const cleanName = (text: string): string => cleanLine(text, MAX_NAME_LENGTH);
