import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** `path` is relative to public/assets. */
export const loadModel = async (path: string): Promise<Object3D> => {
  const { scene } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/${path}`);
  return scene;
};
