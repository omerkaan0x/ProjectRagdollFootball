/**
 * Valve's example game, which everybody may use for tests. Friends see its name, "Spacewar". A game in the shop gets a
 * number of its own, and then only this line changes.
 */
export const STEAM_APP_ID = 480;

const LOBBY_ARGUMENT = '+connect_lobby';

/** Steam starts the game with the lobby of a friend when the player has accepted an invitation while it was closed. */
export const lobbyFromArguments = (args: readonly string[]): string | null => {
  const lobby = args[args.indexOf(LOBBY_ARGUMENT) + 1];
  return args.includes(LOBBY_ARGUMENT) && lobby && /^\d{1,20}$/.test(lobby) ? lobby : null;
};
