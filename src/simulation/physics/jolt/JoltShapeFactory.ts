import type Jolt from 'jolt-physics';
import type { PlacedShape, Shape } from '../Shape';
import type { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';

const MAX_CONVEX_RADIUS = 0.02;

export class JoltShapeFactory {
  constructor(
    private readonly jolt: JoltModule,
    private readonly convert: JoltConverter,
  ) {}

  /** The caller owns one reference and must call `Release` once a body uses the shape. */
  create(shape: Shape): Jolt.Shape {
    return this.build(this.settingsFor(shape));
  }

  createPlaced({ shape, offset, rotation }: PlacedShape): Jolt.Shape {
    return this.build(
      new this.jolt.RotatedTranslatedShapeSettings(
        this.convert.toVec3(offset),
        this.convert.toQuat(rotation),
        this.settingsFor(shape),
      ),
    );
  }

  private build(settings: Jolt.ShapeSettings): Jolt.Shape {
    settings.AddRef();
    const result = settings.Create();
    if (result.HasError()) throw new Error(`Invalid shape: ${result.GetError().c_str()}`);
    const shape = result.Get();
    shape.AddRef();
    settings.Release();
    return shape;
  }

  private settingsFor(shape: Shape): Jolt.ShapeSettings {
    switch (shape.kind) {
      case 'box': {
        const { x, y, z } = shape.halfExtents;
        return new this.jolt.BoxShapeSettings(
          this.convert.toVec3(shape.halfExtents),
          Math.min(MAX_CONVEX_RADIUS, x / 2, y / 2, z / 2),
        );
      }
      case 'capsule':
        return new this.jolt.CapsuleShapeSettings(shape.halfHeight, shape.radius);
      case 'sphere':
        return new this.jolt.SphereShapeSettings(shape.radius);
    }
  }
}
