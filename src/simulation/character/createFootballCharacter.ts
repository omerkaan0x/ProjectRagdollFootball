import type { GameConfig } from '../../config/GameConfig';
import { rotationY, type Vec3 } from '../../shared/math';
import type { Team } from '../Team';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { BallRoll } from '../ball/BallRoll';
import { FOOTBALLER_PELVIS_HEIGHT, footballerBoot, footballerLeg, footballerSkeleton } from '../ragdoll/footballerSkeleton';
import { BallHandler } from './BallHandler';
import { BalanceMonitor } from './BalanceMonitor';
import { BodySensors } from './BodySensors';
import { BallFollower } from './dribble/BallFollower';
import { BallPlan } from './dribble/BallPlan';
import { BallToucher } from './dribble/BallToucher';
import { DribbleController } from './dribble/DribbleController';
import { LegGuard } from './dribble/LegGuard';
import { TouchFootwork } from './dribble/TouchFootwork';
import { FootballCharacter } from './FootballCharacter';
import { Heading } from './Heading';
import { BallStriker } from './kick/BallStriker';
import { BootGrip } from './kick/BootGrip';
import { KickController } from './kick/KickController';
import { JumpController } from './jump/JumpController';
import { GaitClock } from './motion/GaitClock';
import { DribbleLayer } from './motion/layers/DribbleLayer';
import { FallenLayer } from './motion/layers/FallenLayer';
import { GaitLayer } from './motion/layers/GaitLayer';
import { GetUpLayer } from './motion/layers/GetUpLayer';
import { JumpLayer } from './motion/layers/JumpLayer';
import { KickLayer } from './motion/layers/KickLayer';
import { SlideLayer } from './motion/layers/SlideLayer';
import { StaggerLayer } from './motion/layers/StaggerLayer';
import { StanceLayer } from './motion/layers/StanceLayer';
import { PoseComposer } from './motion/PoseComposer';
import { BodyGrip } from './slide/BodyGrip';
import { SlideController } from './slide/SlideController';
import { BalancedState } from './states/BalancedState';
import { CharacterStateMachine } from './states/CharacterStateMachine';
import { FallenState } from './states/FallenState';
import { GettingUpState } from './states/GettingUpState';
import { JumpingState } from './states/JumpingState';
import { SlidingState } from './states/SlidingState';
import { VelocityPlanner } from './VelocityPlanner';

export interface CharacterSpawn {
  readonly id: string;
  readonly team: Team;
  /** On the ground. */
  readonly position: Vec3;
  readonly yaw: number;
}

export const createFootballCharacter = (
  world: PhysicsWorld,
  config: GameConfig,
  { id, team, position, yaw }: CharacterSpawn,
): FootballCharacter => {
  const { ragdoll: ragdollTuning, locomotion, kick, dribble, ball, physics } = config;
  const ragdoll = world.createRagdoll(footballerSkeleton, { position, rotation: rotationY(yaw) });
  const sensors = new BodySensors(ragdoll, footballerLeg);
  const heading = new Heading(locomotion, yaw);
  const planner = new VelocityPlanner(locomotion);
  const gait = new GaitClock(locomotion);
  const ballPlan = new BallPlan(dribble, locomotion, new BallRoll(ball), planner);

  const stance = new StanceLayer(locomotion, footballerLeg, FOOTBALLER_PELVIS_HEIGHT);
  const gaitLayer = new GaitLayer(locomotion, footballerLeg);
  const kickLayer = new KickLayer(footballerLeg);
  const stagger = new StaggerLayer();
  const jump = new JumpController(config.jump, physics.gravity);
  const slide = new SlideController(config.slide);
  const states = new CharacterStateMachine(
    {
      balanced: new BalancedState(
        [stance, gaitLayer, new DribbleLayer(), kickLayer, stagger],
        ragdollTuning.fall,
        locomotion,
      ),
      jumping: new JumpingState(
        [stance, gaitLayer, new JumpLayer(config.jump, footballerLeg, jump), kickLayer, stagger],
        jump,
      ),
      sliding: new SlidingState([stance, new SlideLayer(slide)], slide, new BodyGrip(ragdoll, footballerSkeleton)),
      fallen: new FallenState([new FallenLayer()], ragdollTuning.fall),
      gettingUp: new GettingUpState([stance, new GetUpLayer(footballerLeg)], ragdollTuning.fall),
    },
    'balanced',
  );

  return new FootballCharacter(id, team, {
    ragdoll,
    sensors,
    balance: new BalanceMonitor(ragdollTuning.balance),
    heading,
    planner,
    gait,
    states,
    composer: new PoseComposer(footballerLeg, FOOTBALLER_PELVIS_HEIGHT),
    ballHandler: new BallHandler({
      ragdoll,
      sensors,
      heading,
      gait,
      kick: new KickController(kick),
      striker: new BallStriker(kick, ball.radius),
      plan: ballPlan,
      follower: new BallFollower(dribble, ballPlan, planner),
      dribble: new DribbleController(
        dribble,
        new TouchFootwork(footballerLeg, footballerBoot, ball.radius, FOOTBALLER_PELVIS_HEIGHT - locomotion.crouch),
      ),
      toucher: new BallToucher(dribble, footballerBoot, ball.radius),
      guard: new LegGuard(ragdoll),
      grip: new BootGrip(ragdoll, footballerSkeleton.parts.footL.friction),
    }),
  });
};
