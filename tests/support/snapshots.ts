import { IDENTITY, ZERO, vec3 } from '../../src/shared/math';
import type { CharacterSnapshot, SimulationSnapshot } from '../../src/simulation/SimulationSnapshot';

export const characterAt = (id: string, x: number): CharacterSnapshot => ({
  id,
  team: 'home',
  state: 'balanced',
  balance: 1,
  shotPower: 0,
  heading: 0,
  stride: 0,
  parts: [{ position: vec3(x, 0, 0), rotation: IDENTITY }],
});

export const snapshotAt = (tick: number, x: number, characters: readonly CharacterSnapshot[] = []): SimulationSnapshot => ({
  tick,
  characters,
  ball: { position: vec3(x, 0, 0), rotation: IDENTITY, velocity: ZERO, spin: ZERO },
  owner: null,
  score: { home: 0, away: 0 },
  celebrating: null,
  kickOffs: 0,
});
