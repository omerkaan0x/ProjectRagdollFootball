import { Color, SkinnedMesh, type BufferAttribute, type Object3D } from 'three';
import { expect, test } from 'vitest';
import { joinParts } from '../../src/presentation/views/joinParts';
import { loadFootballer } from '../support/loadFootballer';

const skinnedMeshesOf = (model: Object3D): SkinnedMesh[] => {
  const meshes: SkinnedMesh[] = [];
  model.traverse((object) => {
    if (object instanceof SkinnedMesh) meshes.push(object);
  });
  return meshes;
};

const cornersOf = (mesh: SkinnedMesh): number => mesh.geometry.getAttribute('position').count;

/** All colours of a joined model and how many corners have them. */
const coloursOf = (mesh: SkinnedMesh): Map<string, number> => {
  const attribute = mesh.geometry.getAttribute('color') as BufferAttribute;
  const colours = new Map<string, number>();
  for (let corner = 0; corner < attribute.count; corner++) {
    const key = new Color().fromBufferAttribute(attribute, corner).getHexString();
    colours.set(key, (colours.get(key) ?? 0) + 1);
  }
  return colours;
};

test('a footballer is drawn in one go and has lost nothing', async () => {
  const footballer = await loadFootballer();
  const parts = skinnedMeshesOf(footballer);
  const joined = skinnedMeshesOf(joinParts(footballer));
  expect(parts.length).toBeGreaterThan(5);
  expect(joined).toHaveLength(1);
  const [whole] = joined as [SkinnedMesh];
  expect(cornersOf(whole)).toBe(parts.reduce((sum, part) => sum + cornersOf(part), 0));
  expect(whole.skeleton.bones).toHaveLength(parts[0]!.skeleton.bones.length);
  // The model itself can still be used for the other team.
  expect(skinnedMeshesOf(footballer)).toHaveLength(parts.length);
});

test('every part keeps its colour unless the kit has another one for it', async () => {
  const footballer = await loadFootballer();
  const materialOf = (part: SkinnedMesh) => part.material as unknown as { name: string; color: Color };
  const shirt = skinnedMeshesOf(footballer).find((part) => materialOf(part).name === 'KitPrimary')!;
  const own = coloursOf(skinnedMeshesOf(joinParts(footballer))[0]!);
  const blue = coloursOf(skinnedMeshesOf(joinParts(footballer, { KitPrimary: 0x2244cc }))[0]!);
  expect(own.get(materialOf(shirt).color.getHexString())).toBe(cornersOf(shirt));
  expect(own.has('2244cc')).toBe(false);
  expect(blue.get('2244cc')).toBe(cornersOf(shirt));
  expect(blue.size).toBe(own.size);
});
