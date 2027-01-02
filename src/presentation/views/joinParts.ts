import { BufferAttribute, Color, SkinnedMesh, type BufferGeometry, type MeshStandardMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

/** Other colours for the materials with these names. */
export type Paint = Readonly<Record<string, number>>;

/**
 * A copy of `model` with all its parts in one mesh, so that a player is drawn in one go and not part by part.
 * The parts may only differ in their colours, which move from the materials to the corners of the triangles.
 */
export const joinParts = (model: Object3D, paint: Paint = {}): Object3D => {
  const joined = clone(model);
  const parts: SkinnedMesh[] = [];
  joined.traverse((object) => {
    if (object instanceof SkinnedMesh) parts.push(object);
  });
  const [first] = parts;
  if (!first) throw new Error('The model has no parts that follow a skeleton');
  const material = materialOf(first).clone();
  material.color.set(0xffffff);
  material.vertexColors = true;
  const whole = new SkinnedMesh(mergeGeometries(parts.map((part) => painted(part, paint))), material);
  whole.bind(first.skeleton, first.bindMatrix);
  parts.forEach((part) => part.removeFromParent());
  return joined.add(whole);
};

const painted = (part: SkinnedMesh, paint: Paint): BufferGeometry => {
  const { name, color } = materialOf(part);
  const colour = name in paint ? new Color(paint[name]) : color;
  const corners = part.geometry.getAttribute('position').count;
  const colours = new Float32Array(corners * 3);
  for (let corner = 0; corner < corners; corner++) colour.toArray(colours, corner * 3);
  return part.geometry.clone().setAttribute('color', new BufferAttribute(colours, 3));
};

const materialOf = (part: SkinnedMesh): MeshStandardMaterial => part.material as MeshStandardMaterial;
