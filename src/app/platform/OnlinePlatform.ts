import type { OpenTransport } from '../../network/transport/Transport';
import type { LobbyTexts } from '../../presentation/ui/lobby/LobbyMenu';
import type { Invitation } from '../../presentation/ui/room/Invitation';
import type { RoomAddress } from '../RoomAddress';

/** What is different between playing in a browser and in the exe. */
export interface OnlinePlatform {
  readonly openTransport: OpenTransport;
  readonly serverUrl: string;
  readonly texts: LobbyTexts & { readonly unreachable: string };
  /** For players who have not told their name yet. Can be empty. */
  suggestName(): Promise<string>;
  /** How players bring others into their room. */
  createInvitation(container: HTMLElement, address: RoomAddress): Invitation;
  /** Calls with the code of a room that somebody else wants the player to join. */
  onInvitation(listener: (code: string) => void): void;
}
