import { dlopen, toBuffer, toString, type ArgumentType } from 'node:ffi';

/** An address in the memory of the library. */
export type Pointer = bigint;
/** One part of the Steam API. */
export type SteamInterface = Pointer;
/** Steam's ids are too long for numbers. */
type Id = bigint;

/** What the functions of the library give back, as JavaScript knows it. */
interface Results {
  void: void;
  int32: number;
  bool: boolean;
  uint64: Id;
  pointer: Pointer;
  string: string;
}

interface Arguments {
  int32: number;
  uint32: number;
  uint64: Id;
  /** Also memory of our own, which the library reads or fills. */
  pointer: Pointer | Uint8Array;
  string: string;
}

type Signature = readonly [name: string, takes: readonly (keyof Arguments)[], gives: keyof Results];

const FUNCTIONS = {
  init: ['SteamAPI_InitFlat', ['pointer'], 'int32'],
  shutdown: ['SteamAPI_Shutdown', [], 'void'],
  pipe: ['SteamAPI_GetHSteamPipe', [], 'int32'],

  useManualDispatch: ['SteamAPI_ManualDispatch_Init', [], 'void'],
  runFrame: ['SteamAPI_ManualDispatch_RunFrame', ['int32'], 'void'],
  /** pipe, callback */
  nextCallback: ['SteamAPI_ManualDispatch_GetNextCallback', ['int32', 'pointer'], 'bool'],
  freeCallback: ['SteamAPI_ManualDispatch_FreeLastCallback', ['int32'], 'void'],
  /** pipe, call, result, size, callback, failed */
  callResult: ['SteamAPI_ManualDispatch_GetAPICallResult', ['int32', 'uint64', 'pointer', 'int32', 'int32', 'pointer'], 'bool'],

  friends: ['SteamAPI_SteamFriends_v017', [], 'pointer'],
  ownName: ['SteamAPI_ISteamFriends_GetPersonaName', ['pointer'], 'string'],
  /** friends, flags */
  friendCount: ['SteamAPI_ISteamFriends_GetFriendCount', ['pointer', 'int32'], 'int32'],
  /** friends, index, flags */
  friendAt: ['SteamAPI_ISteamFriends_GetFriendByIndex', ['pointer', 'int32', 'int32'], 'uint64'],
  friendName: ['SteamAPI_ISteamFriends_GetFriendPersonaName', ['pointer', 'uint64'], 'string'],
  friendState: ['SteamAPI_ISteamFriends_GetFriendPersonaState', ['pointer', 'uint64'], 'int32'],
  /** friends, id, game */
  friendGame: ['SteamAPI_ISteamFriends_GetFriendGamePlayed', ['pointer', 'uint64', 'pointer'], 'bool'],

  matchmaking: ['SteamAPI_SteamMatchmaking_v009', [], 'pointer'],
  /** matchmaking, type, places */
  createLobby: ['SteamAPI_ISteamMatchmaking_CreateLobby', ['pointer', 'int32', 'int32'], 'uint64'],
  joinLobby: ['SteamAPI_ISteamMatchmaking_JoinLobby', ['pointer', 'uint64'], 'uint64'],
  leaveLobby: ['SteamAPI_ISteamMatchmaking_LeaveLobby', ['pointer', 'uint64'], 'void'],
  /** matchmaking, lobby, id */
  inviteToLobby: ['SteamAPI_ISteamMatchmaking_InviteUserToLobby', ['pointer', 'uint64', 'uint64'], 'bool'],
  memberCount: ['SteamAPI_ISteamMatchmaking_GetNumLobbyMembers', ['pointer', 'uint64'], 'int32'],
  /** matchmaking, lobby, index */
  memberAt: ['SteamAPI_ISteamMatchmaking_GetLobbyMemberByIndex', ['pointer', 'uint64', 'int32'], 'uint64'],
  lobbyOwner: ['SteamAPI_ISteamMatchmaking_GetLobbyOwner', ['pointer', 'uint64'], 'uint64'],
  /** matchmaking, lobby, key */
  lobbyData: ['SteamAPI_ISteamMatchmaking_GetLobbyData', ['pointer', 'uint64', 'string'], 'string'],
  /** matchmaking, lobby, key, value */
  setLobbyData: ['SteamAPI_ISteamMatchmaking_SetLobbyData', ['pointer', 'uint64', 'string', 'string'], 'bool'],
  requestLobbyData: ['SteamAPI_ISteamMatchmaking_RequestLobbyData', ['pointer', 'uint64'], 'bool'],

  messages: ['SteamAPI_SteamNetworkingMessages_SteamAPI_v002', [], 'pointer'],
  /** messages, peer, data, size, flags, channel */
  sendMessage: [
    'SteamAPI_ISteamNetworkingMessages_SendMessageToUser',
    ['pointer', 'pointer', 'pointer', 'uint32', 'int32', 'int32'],
    'int32',
  ],
  /** messages, channel, list, most */
  receiveMessages: [
    'SteamAPI_ISteamNetworkingMessages_ReceiveMessagesOnChannel',
    ['pointer', 'int32', 'pointer', 'int32'],
    'int32',
  ],
  /** messages, peer */
  acceptSession: ['SteamAPI_ISteamNetworkingMessages_AcceptSessionWithUser', ['pointer', 'pointer'], 'bool'],
  releaseMessage: ['SteamAPI_SteamNetworkingMessage_t_Release', ['pointer'], 'void'],

  networking: ['SteamAPI_SteamNetworkingUtils_SteamAPI_v004', [], 'pointer'],
  useRelays: ['SteamAPI_ISteamNetworkingUtils_InitRelayNetworkAccess', ['pointer'], 'void'],
} as const satisfies Record<string, Signature>;

type Takes<List extends readonly (keyof Arguments)[]> = { -readonly [At in keyof List]: Arguments[List[At]] };

export type SteamLibrary = {
  readonly [Name in keyof typeof FUNCTIONS]: (
    ...values: Takes<(typeof FUNCTIONS)[Name][1]>
  ) => Results[(typeof FUNCTIONS)[Name][2]];
};

type NativeCall = (...values: unknown[]) => unknown;

/**
 * The functions of Valve's `steam_api64.dll` that the game needs. Their names and versions are those of its header files.
 * Node calls them itself: Windows may refuse to load a file that nobody has signed, and add-ons for Node are such files.
 */
export const loadSteamLibrary = (file: string): SteamLibrary => {
  const { lib } = dlopen(file);
  const load = ([name, takes, gives]: Signature): NativeCall => {
    const call = lib.getFunction(name, { arguments: takes satisfies readonly ArgumentType[], return: gives }) as NativeCall;
    if (gives === 'bool') return (...values) => Boolean(call(...values));
    if (gives === 'string') return (...values) => toString(call(...values) as Pointer) ?? '';
    return call;
  };
  return Object.fromEntries(
    Object.entries(FUNCTIONS).map(([name, signature]) => [name, load(signature)]),
  ) as unknown as SteamLibrary;
};

/** A copy of what the library has written there. */
export const readMemory = (at: Pointer, size: number): Buffer => (size === 0 ? Buffer.alloc(0) : toBuffer(at, size));
