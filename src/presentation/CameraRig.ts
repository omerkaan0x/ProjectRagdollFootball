import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, dampFactor, type Vec3 } from '../shared/math';

const DISTANCE = 5;
const TARGET_HEIGHT = 1.15;
const MIN_PITCH = -0.05;
const MAX_PITCH = 1.1;
const FOLLOW_RATE = 12;

/** Third-person camera. Its yaw is also the direction the player aims at. */
export class CameraRig {
  private currentYaw = 0;
  private pitch = 0.28;
  private readonly target = new Vector3();
  private hasTarget = false;

  constructor(private readonly camera: PerspectiveCamera) {}

  get yaw(): number {
    return this.currentYaw;
  }

  /** Jumps behind a player who looks in this direction. */
  lookAlong(yaw: number): void {
    this.currentYaw = yaw;
    this.hasTarget = false;
  }

  turn(yawDelta: number, pitchDelta: number): void {
    this.currentYaw += yawDelta;
    this.pitch = clamp(this.pitch + pitchDelta, MIN_PITCH, MAX_PITCH);
  }

  follow(player: Vec3, dt: number): void {
    // The height is fixed, so that falling over does not shake the camera.
    const wanted = new Vector3(player.x, TARGET_HEIGHT, player.z);
    if (this.hasTarget) this.target.lerp(wanted, dampFactor(FOLLOW_RATE, dt));
    else this.target.copy(wanted);
    this.hasTarget = true;

    const flat = Math.cos(this.pitch) * DISTANCE;
    this.camera.position.set(
      this.target.x - Math.sin(this.currentYaw) * flat,
      Math.max(0.3, this.target.y + Math.sin(this.pitch) * DISTANCE),
      this.target.z - Math.cos(this.currentYaw) * flat,
    );
    this.camera.lookAt(this.target);
  }
}
