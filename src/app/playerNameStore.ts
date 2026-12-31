const KEY = 'ragdoll-football.player-name';

/** The name from the last visit. Some browsers forbid storage; then there is none. */
export const rememberedName = (): string => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

export const rememberName = (name: string): void => {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // The player only has to type it again next time.
  }
};
