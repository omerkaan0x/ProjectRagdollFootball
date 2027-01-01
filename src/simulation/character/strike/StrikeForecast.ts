import { add, horizontal, rotate, rotationY, scale, sub, wrapAngle, type Vec3 } from '../../../shared/math';
import type { BallFlight } from '../../ball/BallFlight';
import type { RigidBody } from '../../physics/RigidBody';
import type { BodySensors } from '../BodySensors';
import type { Heading } from '../Heading';
import type { JumpController } from '../jump/JumpController';
import type { StrikeMoment } from './StrikeTechnique';

/** Foretells where the ball will be, seen from where the player will be. */
export class StrikeForecast {
  private ball: RigidBody | null = null;
  /** The path of the ball, worked out only when somebody asks for it. */
  private path: readonly Vec3[] | null = null;

  constructor(
    private readonly flight: BallFlight,
    private readonly sensors: BodySensors,
    private readonly heading: Heading,
    private readonly jump: JumpController,
    private readonly gravity: number,
    private readonly dt: number,
    /** Seconds ahead that anybody asks for. */
    private readonly range: number,
  ) {}

  /** Has to be called on every tick, because everything has moved since. */
  look(ball: RigidBody): void {
    this.ball = ball;
    this.path = null;
  }

  /** The player keeps their speed and turns towards `facing` in the meantime. */
  moment(after: number, facing: number): StrikeMoment {
    const heading = this.heading.after(after, facing);
    return {
      after,
      heading,
      ball: rotate(rotationY(-heading), this.ballOffset(after)),
      pelvisHeight: this.pelvisHeightAfter(after),
      turnLeft: wrapAngle(facing - heading),
    };
  }

  /** From the ground below the player to the ball, in world directions. */
  ballOffset(after: number): Vec3 {
    const { sensors } = this;
    const player = add(horizontal(sensors.pelvis.position), scale(horizontal(sensors.velocity), after));
    return sub(this.ballAfter(after), player);
  }

  /** The velocity that the pelvis has at the moment. */
  get velocity(): Vec3 {
    return this.sensors.velocity;
  }

  pelvisHeightAfter(seconds: number): number {
    const { y } = this.sensors.pelvis.position;
    if (this.jump.footing === 'grounded') return y;
    if (this.jump.footing === 'takingOff') return y + this.jump.riseAfter(seconds) - this.jump.riseAfter(0);
    const fallen = y + this.sensors.verticalSpeed * seconds - (this.gravity * seconds ** 2) / 2;
    return Math.max(this.sensors.standingHeight, fallen);
  }

  private ballAfter(seconds: number): Vec3 {
    const { ball } = this;
    if (!ball) throw new Error('look() has to come first');
    this.path ??= this.flight.path(ball.position(), ball.linearVelocity(), this.range);
    const ticks = Math.min(Math.max(0, seconds / this.dt), this.path.length - 1);
    const from = this.path[Math.floor(ticks)]!;
    return add(from, scale(sub(this.path[Math.ceil(ticks)]!, from), ticks % 1));
  }
}
