import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, dampFactor, lerp, smoothstep, type Vec3 } from '../shared/math';

const DISTANCE = 5;
const TARGET_HEIGHT = 1.15;
const MIN_PITCH = -0.05;
const MAX_PITCH = 1.1;
const FOLLOW_RATE = 12;
/** Degrees that the view opens up by at full speed, which makes a sprint and even more a slide feel fast. */
const SPEED_WIDENING = 9;
/** m/s from which the view opens up, and at which it is fully open. */
const CALM_SPEED = 4.5;
const FULL_SPEED = 8.5;
const SPEED_RATE = 6;

/** Third-person camera. Its yaw is also the direction the player aims at. */
export class CameraRig {
  private currentYaw = 0;
  private pitch = 0.28;
  private readonly target = new Vector3();
  private hasTarget = false;
  private readonly calmView: number;
  /** Smoothed, in m/s. */
  private speed = 0;

  constructor(private readonly camera: PerspectiveCamera) {
    this.calmView = camera.fov;
  }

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
    this.widen(wanted, dt);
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

  /** The target trails the player by a distance that grows with the speed. */
  private widen(wanted: Vector3, dt: number): void {
    const speed = this.hasTarget ? Math.min(FULL_SPEED, this.target.distanceTo(wanted) * FOLLOW_RATE) : 0;
    this.speed = lerp(this.speed, speed, dampFactor(SPEED_RATE, dt));
    this.camera.fov = this.calmView + SPEED_WIDENING * smoothstep(CALM_SPEED, FULL_SPEED, this.speed);
    this.camera.updateProjectionMatrix();
  }
}
