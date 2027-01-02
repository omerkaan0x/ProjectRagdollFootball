import { Color, InstancedMesh, MeshLambertMaterial, Object3D, TetrahedronGeometry } from 'three';
import { distance, vec3, type Vec3 } from '../../shared/math';
import { PART_NAMES } from '../../simulation/ragdoll/SkeletonDefinition';
import type { SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { SnapshotView } from '../SnapshotView';

const COLOURS = [0x5da84f, 0x3f8438, 0x7a5a35];
const MAX_BLADES = 240;
const TICKS_PER_SECOND = 60;
/** Seconds that a blade of grass flies. */
const LIFETIME = 0.55;
const GRAVITY = 9.81;
/** The parts of a sliding body that plough through the grass, and the height below which they do. */
const PLOUGHS = (['pelvis', 'footL', 'footR'] as const).map((name) => PART_NAMES.indexOf(name));
const PLOUGH_HEIGHT = 0.3;
/** Metres per tick from which grass flies. */
const MIN_STEP = 0.05;

interface Blade {
  readonly born: number;
  readonly from: Vec3;
  readonly velocity: Vec3;
}

/** Grass and earth that a sliding player throws up. */
export class GrassSprayView extends InstancedMesh implements SnapshotView {
  private readonly blades: (Blade | undefined)[] = new Array<Blade | undefined>(MAX_BLADES).fill(undefined);
  private readonly placer = new Object3D();
  /** Where the ploughing parts were at the last tick. */
  private readonly traces = new Map<string, Vec3>();
  private next = 0;
  private lastTick = 0;
  /** The tick in which the newest blade was thrown up. */
  private lastThrow = -Infinity;

  constructor() {
    super(new TetrahedronGeometry(0.035), new MeshLambertMaterial(), MAX_BLADES);
    this.frustumCulled = false;
    for (let i = 0; i < MAX_BLADES; i++) this.setColorAt(i, new Color(COLOURS[i % COLOURS.length]));
    this.place(0);
  }

  update(snapshot: SimulationSnapshot): void {
    const ticks = snapshot.tick - this.lastTick;
    this.lastTick = snapshot.tick;
    if (ticks > 0) this.plough(snapshot, ticks);
    // Most of the time nobody slides, and then there is nothing to send to the graphics card.
    const age = (snapshot.tick - this.lastThrow) / TICKS_PER_SECOND;
    this.visible = age >= 0 && age < LIFETIME;
    if (this.visible) this.place(snapshot.tick);
  }

  private plough({ characters, tick }: SimulationSnapshot, ticks: number): void {
    for (const { id, state, parts } of characters) {
      for (const index of PLOUGHS) {
        const key = `${id}/${index}`;
        const { position } = parts[index]!;
        const before = this.traces.get(key);
        this.traces.set(key, position);
        const isPloughing = before && state === 'sliding' && position.y < PLOUGH_HEIGHT;
        if (isPloughing && distance(before, position) > MIN_STEP * ticks) this.throwUp(tick, before, position, ticks);
      }
    }
  }

  /** The grass follows the body a little and flies up and to the sides. */
  private throwUp(tick: number, before: Vec3, { x, z }: Vec3, ticks: number): void {
    const share = (0.25 * TICKS_PER_SECOND) / ticks;
    const spread = (size: number): number => (Math.random() - 0.5) * size;
    this.blades[this.next] = {
      born: tick,
      from: vec3(x + spread(0.25), 0.03, z + spread(0.25)),
      velocity: vec3((x - before.x) * share + spread(2.4), 1.2 + Math.random() * 1.8, (z - before.z) * share + spread(2.4)),
    };
    this.next = (this.next + 1) % MAX_BLADES;
    this.lastThrow = tick;
  }

  private place(tick: number): void {
    this.blades.forEach((blade, index) => {
      const age = blade ? (tick - blade.born) / TICKS_PER_SECOND : Infinity;
      const isFlying = age >= 0 && age < LIFETIME;
      this.placer.scale.setScalar(isFlying ? 1 - age / LIFETIME : 0);
      if (blade && isFlying) {
        const { from, velocity } = blade;
        const height = Math.max(0.02, from.y + velocity.y * age - (GRAVITY * age ** 2) / 2);
        this.placer.position.set(from.x + velocity.x * age, height, from.z + velocity.z * age);
        this.placer.rotation.set(age * 14 + index, index, age * 9);
      }
      this.placer.updateMatrix();
      this.setMatrixAt(index, this.placer.matrix);
    });
    this.instanceMatrix.needsUpdate = true;
  }
}
