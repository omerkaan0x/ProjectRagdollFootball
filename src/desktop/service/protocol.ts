import type { DesktopFriend } from '../../shared/DesktopBridge';

/** What the window can ask the service. */
export interface Answers {
  readonly ownName: string;
  readonly friends: readonly DesktopFriend[];
  /** Whether the invitation is on its way. */
  readonly invite: boolean;
}

export type Question = keyof Answers;

/** From the program with the window to the service. A visit is the time that the page spends on the online screen. */
export type ToService =
  | { readonly type: 'enter'; readonly visit: number }
  | { readonly type: 'message'; readonly visit: number; readonly text: string }
  | { readonly type: 'leave'; readonly visit: number }
  | { readonly type: 'ask'; readonly call: number; readonly question: Question; readonly friend: string };

/** What the service has to say without being asked. */
export type ServiceNews =
  /** The player is invited into the room with this code. */
  | { readonly type: 'invitation'; readonly code: string }
  /** A friend wants the player to look at the game. */
  | { readonly type: 'invited' }
  /** The player has accepted an invitation outside of the game. */
  | { readonly type: 'followed' }
  /** The player wants to get into a room, but the page shows something else. */
  | { readonly type: 'pageMissing' };

export type ToWindow =
  | { readonly type: 'data'; readonly visit: number; readonly data: string | Uint8Array }
  /** Nobody is there to talk to, or not any more. */
  | { readonly type: 'hangUp'; readonly visit: number }
  | { readonly type: 'answer'; readonly call: number; readonly answer: Answers[Question] }
  | ServiceNews;
