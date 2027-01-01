import { placesIn, type RoomSettings } from './RoomSettings';
import type { RoomPhase } from './RoomState';

/** What a room tells about itself outside of it. */
export interface RoomStatus {
  readonly settings: RoomSettings;
  readonly phase: RoomPhase;
}

/** What everybody in the lobby knows about a room. */
export interface RoomSummary extends RoomStatus {
  /** How players tell rooms apart: several can have the same name, but never the same code. */
  readonly code: string;
  readonly players: number;
}

export const hasPlace = ({ players, settings }: Pick<RoomSummary, 'players' | 'settings'>): boolean => players < placesIn(settings);
