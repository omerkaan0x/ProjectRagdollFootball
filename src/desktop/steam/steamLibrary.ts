import koffi from 'koffi';

/** An address in the memory of the library. */
export type Pointer = bigint;
/** One part of the Steam API. */
export type SteamInterface = object;

const FUNCTIONS = {
  init: 'int SteamAPI_InitFlat(_Out_ uint8_t *error)',
  shutdown: 'void SteamAPI_Shutdown()',
  pipe: 'int SteamAPI_GetHSteamPipe()',

  useManualDispatch: 'void SteamAPI_ManualDispatch_Init()',
  runFrame: 'void SteamAPI_ManualDispatch_RunFrame(int pipe)',
  nextCallback: 'bool SteamAPI_ManualDispatch_GetNextCallback(int pipe, _Out_ uint8_t *callback)',
  freeCallback: 'void SteamAPI_ManualDispatch_FreeLastCallback(int pipe)',
  callResult:
    'bool SteamAPI_ManualDispatch_GetAPICallResult(int pipe, uint64_t call, _Out_ uint8_t *result, int size, int callback, _Out_ uint8_t *failed)',

  friends: 'void *SteamAPI_SteamFriends_v017()',
  ownName: 'const char *SteamAPI_ISteamFriends_GetPersonaName(void *friends)',
  friendCount: 'int SteamAPI_ISteamFriends_GetFriendCount(void *friends, int flags)',
  friendAt: 'uint64_t SteamAPI_ISteamFriends_GetFriendByIndex(void *friends, int index, int flags)',
  friendName: 'const char *SteamAPI_ISteamFriends_GetFriendPersonaName(void *friends, uint64_t id)',
  friendState: 'int SteamAPI_ISteamFriends_GetFriendPersonaState(void *friends, uint64_t id)',
  friendGame: 'bool SteamAPI_ISteamFriends_GetFriendGamePlayed(void *friends, uint64_t id, _Out_ uint8_t *game)',

  matchmaking: 'void *SteamAPI_SteamMatchmaking_v009()',
  createLobby: 'uint64_t SteamAPI_ISteamMatchmaking_CreateLobby(void *matchmaking, int type, int places)',
  joinLobby: 'uint64_t SteamAPI_ISteamMatchmaking_JoinLobby(void *matchmaking, uint64_t lobby)',
  leaveLobby: 'void SteamAPI_ISteamMatchmaking_LeaveLobby(void *matchmaking, uint64_t lobby)',
  inviteToLobby: 'bool SteamAPI_ISteamMatchmaking_InviteUserToLobby(void *matchmaking, uint64_t lobby, uint64_t id)',
  memberCount: 'int SteamAPI_ISteamMatchmaking_GetNumLobbyMembers(void *matchmaking, uint64_t lobby)',
  memberAt: 'uint64_t SteamAPI_ISteamMatchmaking_GetLobbyMemberByIndex(void *matchmaking, uint64_t lobby, int index)',
  lobbyOwner: 'uint64_t SteamAPI_ISteamMatchmaking_GetLobbyOwner(void *matchmaking, uint64_t lobby)',
  lobbyData: 'const char *SteamAPI_ISteamMatchmaking_GetLobbyData(void *matchmaking, uint64_t lobby, const char *key)',
  setLobbyData:
    'bool SteamAPI_ISteamMatchmaking_SetLobbyData(void *matchmaking, uint64_t lobby, const char *key, const char *value)',
  requestLobbyData: 'bool SteamAPI_ISteamMatchmaking_RequestLobbyData(void *matchmaking, uint64_t lobby)',

  messages: 'void *SteamAPI_SteamNetworkingMessages_SteamAPI_v002()',
  sendMessage:
    'int SteamAPI_ISteamNetworkingMessages_SendMessageToUser(void *messages, const uint8_t *peer, const uint8_t *data, uint32_t size, int flags, int channel)',
  receiveMessages:
    'int SteamAPI_ISteamNetworkingMessages_ReceiveMessagesOnChannel(void *messages, int channel, _Out_ uint8_t *list, int most)',
  acceptSession: 'bool SteamAPI_ISteamNetworkingMessages_AcceptSessionWithUser(void *messages, const uint8_t *peer)',
  releaseMessage: 'void SteamAPI_SteamNetworkingMessage_t_Release(void *message)',

  networking: 'void *SteamAPI_SteamNetworkingUtils_SteamAPI_v004()',
  useRelays: 'void SteamAPI_ISteamNetworkingUtils_InitRelayNetworkAccess(void *networking)',
} as const;

/** Steam's ids are too long for numbers, and koffi only uses `bigint` where it has to. */
type Id = bigint | number;

export interface SteamLibrary {
  init(error: Buffer): number;
  shutdown(): void;
  pipe(): number;
  useManualDispatch(): void;
  runFrame(pipe: number): void;
  nextCallback(pipe: number, callback: Buffer): boolean;
  freeCallback(pipe: number): void;
  callResult(pipe: number, call: bigint, result: Buffer, size: number, callback: number, failed: Buffer): boolean;
  friends(): SteamInterface;
  ownName(friends: SteamInterface): string;
  friendCount(friends: SteamInterface, flags: number): number;
  friendAt(friends: SteamInterface, index: number, flags: number): Id;
  friendName(friends: SteamInterface, id: bigint): string;
  friendState(friends: SteamInterface, id: bigint): number;
  friendGame(friends: SteamInterface, id: bigint, game: Buffer): boolean;
  matchmaking(): SteamInterface;
  createLobby(matchmaking: SteamInterface, type: number, places: number): Id;
  joinLobby(matchmaking: SteamInterface, lobby: bigint): Id;
  leaveLobby(matchmaking: SteamInterface, lobby: bigint): void;
  inviteToLobby(matchmaking: SteamInterface, lobby: bigint, id: bigint): boolean;
  memberCount(matchmaking: SteamInterface, lobby: bigint): number;
  memberAt(matchmaking: SteamInterface, lobby: bigint, index: number): Id;
  lobbyOwner(matchmaking: SteamInterface, lobby: bigint): Id;
  lobbyData(matchmaking: SteamInterface, lobby: bigint, key: string): string;
  setLobbyData(matchmaking: SteamInterface, lobby: bigint, key: string, value: string): boolean;
  requestLobbyData(matchmaking: SteamInterface, lobby: bigint): boolean;
  messages(): SteamInterface;
  sendMessage(messages: SteamInterface, peer: Uint8Array, data: Uint8Array, size: number, flags: number, channel: number): number;
  receiveMessages(messages: SteamInterface, channel: number, list: Buffer, most: number): number;
  acceptSession(messages: SteamInterface, peer: Uint8Array): boolean;
  releaseMessage(message: Pointer): void;
  networking(): SteamInterface;
  useRelays(networking: SteamInterface): void;
}

/** The functions of Valve's `steam_api64.dll` that the game needs. Their names and versions are those of its header files. */
export const loadSteamLibrary = (file: string): SteamLibrary => {
  const library = koffi.load(file);
  return Object.fromEntries(
    Object.entries(FUNCTIONS).map(([name, signature]) => [name, library.func(signature)]),
  ) as unknown as SteamLibrary;
};

/** A copy of what the library has written there. */
export const readMemory = (at: Pointer, size: number): Buffer =>
  size === 0 ? Buffer.alloc(0) : Buffer.from(koffi.decode(at, 'uint8_t', size) as Uint8Array);
