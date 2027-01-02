import { add, distance, lerpVec, slerp, type Transform, type Vec3 } from '../shared/math';
import type { CharacterSnapshot, SimulationSnapshot } from './SimulationSnapshot';

/** Nothing moves this far between two snapshots, so it was put there, like the ball after a goal. */
const TELEPORT_DISTANCE = 3;

/** The match at a moment between two snapshots. `t` runs from 0 (`from`) to 1 (`to`). */
export const blendSnapshots = (from: SimulationSnapshot, to: SimulationSnapshot, t: number): SimulationSnapshot => {
  if (from.kickOffs !== to.kickOffs) return to;
  return {
    ...to,
    ball: { ...to.ball, ...blendTransforms(from.ball, to.ball, t) },
    characters: to.characters.map((character) => {
      const before = from.characters.find(({ id }) => id === character.id);
      return before ? blendCharacters(before, character, t) : character;
    }),
  };
};

export const blendCharacters = (from: CharacterSnapshot, to: CharacterSnapshot, t: number): CharacterSnapshot => ({
  ...to,
  parts: to.parts.map((part, index) => blendTransforms(from.parts[index]!, part, t)),
});

/** The same pose at another place. */
export const shiftCharacter = (character: CharacterSnapshot, offset: Vec3): CharacterSnapshot => ({
  ...character,
  parts: character.parts.map(({ position, rotation }) => ({ position: add(position, offset), rotation })),
});

export const blendTransforms = (from: Transform, to: Transform, t: number): Transform =>
  distance(from.position, to.position) > TELEPORT_DISTANCE ? to : lerpTransforms(from, to, t);

/** Without a jump, no matter how far apart the two are. */
export const lerpTransforms = (from: Transform, to: Transform, t: number): Transform => ({
  position: lerpVec(from.position, to.position, t),
  rotation: slerp(from.rotation, to.rotation, t),
});
