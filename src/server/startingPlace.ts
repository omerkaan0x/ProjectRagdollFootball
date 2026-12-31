import { distance, horizontal, vec3, type Vec3 } from '../shared/math';
import type { Team } from '../simulation/Team';

export interface StartingPlace {
  readonly position: Vec3;
  readonly yaw: number;
}

/** Metres from the centre line and to the side, in order of preference. */
const PLACES: readonly (readonly [back: number, side: number])[] = [
  [4, 0],
  [6, 4],
  [6, -4],
  [10, 0],
  [12, 5],
  [12, -5],
];
const FREE_SPACE = 1.5;

/** Where a player enters the pitch: in the own half, facing the goal the team attacks. */
export const startingPlace = (team: Team, occupied: readonly Vec3[]): StartingPlace => {
  const direction = team === 'home' ? 1 : -1;
  const places = PLACES.map(([back, side]) => vec3(side * direction, 0, -back * direction));
  const isFree = (place: Vec3): boolean =>
    occupied.every((position) => distance(horizontal(position), place) > FREE_SPACE);
  return { position: places.find(isFree) ?? places.at(-1)!, yaw: team === 'home' ? 0 : Math.PI };
};
