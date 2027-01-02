import { Sprite, SpriteMaterial, type CanvasTexture } from 'three';
import { PART_NAMES } from '../../simulation/ragdoll/SkeletonDefinition';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { PlayerView } from './SquadView';
import { paintTexture } from './textures';

const HEAD = PART_NAMES.indexOf('head');
/** Metres from the neck to the lower edge of the name. */
const HEIGHT_ABOVE_NECK = 0.48;
/** Height on the screen; 1.15 would fill it from top to bottom at the usual view angle. */
const SIZE = 0.036;
/** Pixels of the picture. The width has room for the longest usual names; even longer ones are squeezed. */
const WIDTH = 512;
const HEIGHT = 64;
const MARGIN = 8;

/** The name over the head of one player: as large far away as nearby, and never behind somebody else. */
export class NameTagView extends Sprite implements PlayerView {
  declare material: SpriteMaterial;
  private text = '';

  constructor(
    private readonly characterId: string,
    private readonly nameOf: (characterId: string) => string | undefined,
  ) {
    super(new SpriteMaterial({ sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false }));
    this.visible = false;
    this.center.set(0.5, 0);
    this.scale.set((SIZE * WIDTH) / HEIGHT, SIZE, 1);
    this.renderOrder = 1;
    // Culling does not know that the name keeps its size far away.
    this.frustumCulled = false;
    this.write(nameOf(characterId));
  }

  update({ characters }: SimulationSnapshot): void {
    this.write(this.nameOf(this.characterId));
    const head = characters.find(({ id }) => id === this.characterId)?.parts[HEAD];
    if (head) this.position.set(head.position.x, head.position.y + HEIGHT_ABOVE_NECK, head.position.z);
  }

  override dispose(): void {
    super.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }

  /** Who leaves the room is still on the pitch for a moment and keeps the name until then. */
  private write(text: string | undefined): void {
    if (!text || text === this.text) return;
    this.text = text;
    this.material.map?.dispose();
    this.material.map = createNameTexture(text);
    this.material.needsUpdate = true;
    this.visible = true;
  }
}

const createNameTexture = (text: string): CanvasTexture =>
  paintTexture(WIDTH, HEIGHT, (context, width, height) => {
    context.font = '700 42px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 8;
    context.strokeStyle = 'rgb(16 32 54 / 0.85)';
    context.fillStyle = '#fff';
    const place = [width / 2, height / 2, width - 2 * MARGIN] as const;
    context.strokeText(text, ...place);
    context.fillText(text, ...place);
  });
