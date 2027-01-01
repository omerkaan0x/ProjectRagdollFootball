import { add, horizontal, length, normalize, scale, sub, vec3, type Vec3 } from '../../../shared/math';
import type { BallFlight } from '../../ball/BallFlight';
import type { BallRoll } from '../../ball/BallRoll';
import type { RigidBody } from '../../physics/RigidBody';
import type { PlayerCommand } from '../../PlayerCommand';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import type { BodySensors } from '../BodySensors';
import type { BallToucher } from '../dribble/BallToucher';
import { yawOf, type Heading } from '../Heading';
import type { BallStriker } from '../strike/BallStriker';
import type { VelocityPlanner } from '../VelocityPlanner';
import type { SkillAct, SkillName, SkillTouch } from './Skill';
import type { SkillController } from './SkillController';

export interface SkillPerformerParts {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly heading: Heading;
  readonly planner: VelocityPlanner;
  readonly controller: SkillController;
  readonly striker: BallStriker;
  readonly toucher: BallToucher;
  readonly roll: BallRoll;
  readonly flight: BallFlight;
}

/** How the ball leaves the last touch of a skill, or `null` while nothing has happened. */
export type SkillTouchKind = 'rolled' | 'lofted' | null;

/** Moves with the ball that need more than one touch. The ball only moves when a foot has really got to it. */
export class SkillPerformer {
  private contacts = 0;

  constructor(private readonly parts: SkillPerformerParts) {}

  get contactCount(): number {
    return this.contacts;
  }

  get isBusy(): boolean {
    return this.parts.controller.isBusy;
  }

  get course(): Vec3 | null {
    return this.parts.controller.course;
  }

  get facing(): number | null {
    return this.parts.controller.facing;
  }

  /** What the body should do, or `null` while it only runs. */
  act(ball: RigidBody): SkillAct | null {
    const { controller, heading } = this.parts;
    const { performance } = controller;
    return performance && { ...performance, ball: heading.toLocal(sub(ball.position(), this.ground)) };
  }

  /** `isFree` is false while the player is busy with something else and cannot begin a skill. */
  update(command: PlayerCommand, ball: RigidBody, isFree: boolean, dt: number): SkillTouchKind {
    const { controller, planner, heading } = this.parts;
    controller.update(
      {
        wanted: isFree ? wantedSkill(command) : null,
        player: this.ground,
        velocity: planner.velocity,
        ball: ball.position(),
        ballVelocity: ball.linearVelocity(),
        yaw: heading.yaw,
        steering: length(command.move) > 0.1 ? yawOf(command.move) : null,
      },
      dt,
    );
    const touch = controller.dueTouch;
    return touch && this.isMet(touch, ball) ? this.play(touch, ball) : null;
  }

  cancel(): void {
    this.parts.controller.cancel();
  }

  private get ground(): Vec3 {
    return horizontal(this.parts.sensors.pelvis.position);
  }

  private isMet({ spot }: SkillTouch, ball: RigidBody): boolean {
    return this.parts.striker.reaches(ball, this.parts.ragdoll.part(spot.part), spot);
  }

  private play(touch: SkillTouch, ball: RigidBody): SkillTouchKind {
    const { controller, planner, toucher, roll, flight } = this.parts;
    const seconds = controller.timeFor(touch);
    const player = add(this.ground, planner.travel(seconds, controller.travelVelocity));
    const target = add(player, controller.targetOf(touch));
    if (touch.isLofted) {
      ball.setVelocity(flight.throwAt(ball.position(), target, seconds), vec3(0, 0, 0));
    } else {
      const path = horizontal(sub(target, ball.position()));
      toucher.touch(ball, scale(normalize(path), roll.speedToCover(length(path), seconds)));
    }
    controller.registerTouch(touch, target);
    this.contacts++;
    return touch.isLofted ? 'lofted' : 'rolled';
  }
}

const wantedSkill = ({ roulette, rainbow }: PlayerCommand): SkillName | null =>
  roulette ? 'roulette' : rainbow ? 'rainbow' : null;
