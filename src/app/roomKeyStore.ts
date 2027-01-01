const PREFIX = 'ragdoll-football.room-key.';

/** What makes this tab the host of a room again after reloading the page. Some browsers forbid storage; then it is not. */
export const roomKeyOf = (code: string): string | null => {
  try {
    return sessionStorage.getItem(PREFIX + code);
  } catch {
    return null;
  }
};

export const rememberRoomKey = (code: string, key: string): void => {
  try {
    sessionStorage.setItem(PREFIX + code, key);
  } catch {
    // Then the player is an ordinary guest after reloading.
  }
};
