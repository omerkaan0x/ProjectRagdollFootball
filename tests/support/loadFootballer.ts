import { readFile } from 'node:fs/promises';
import type { Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = 'public/assets/models/characters/footballer/footballer.glb';

/** The model that the game shows. */
export const loadFootballer = async (): Promise<Group> => {
  const { buffer, byteOffset, byteLength } = await readFile(FILE);
  const { scene } = await new GLTFLoader().parseAsync(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer, '');
  return scene;
};
