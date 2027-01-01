import type { GameConfig } from '../../config/GameConfig';
import { rotationY, type Vec3 } from '../../shared/math';
import type { Team } from '../Team';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { BallFlight } from '../ball/BallFlight';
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
import { JumpController } from './jump/JumpController';
import { GaitClock } from './motion/GaitClock';
import { DribbleLayer } from './motion/layers/DribbleLayer';
import { FallenLayer } from './motion/layers/FallenLayer';
import { GaitLayer } from './motion/layers/GaitLayer';
import { GetUpLayer } from './motion/layers/GetUpLayer';
import { JumpLayer } from './motion/layers/JumpLayer';
import { SlideLayer } from './motion/layers/SlideLayer';
import { StaggerLayer } from './motion/layers/StaggerLayer';
import { StanceLayer } from './motion/layers/StanceLayer';
import { StrikeLayer } from './motion/layers/StrikeLayer';
import { PoseComposer } from './motion/PoseComposer';
import { BicycleKickMotion } from './motion/strikes/BicycleKickMotion';
import { GroundKickMotion } from './motion/strikes/GroundKickMotion';
import { HeaderMotion } from './motion/strikes/HeaderMotion';
import { SupportFoot } from './motion/strikes/SupportFoot';
import { VolleyMotion } from './motion/strikes/VolleyMotion';
import { BodyGrip } from './slide/BodyGrip';
import { SlideController } from './slide/SlideController';
import { RunUp } from './RunUp';
import { AcrobaticState } from './states/AcrobaticState';
import { BalancedState } from './states/BalancedState';
import { CharacterStateMachine } from './states/CharacterStateMachine';
import { FallenState } from './states/FallenState';
import { GettingUpState } from './states/GettingUpState';
import { JumpingState } from './states/JumpingState';
import { SlidingState } from './states/SlidingState';
import { BallStriker } from './strike/BallStriker';
import { BootGrip } from './strike/BootGrip';
import { StrikeController } from './strike/StrikeController';
import { StrikeForecast } from './strike/StrikeForecast';
import { StrikePlanner } from './strike/StrikePlanner';
import { BicycleKick } from './strike/techniques/BicycleKick';
import { GroundKick } from './strike/techniques/GroundKick';
import { Header } from './strike/techniques/Header';
import { Volley } from './strike/techniques/Volley';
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
  const standingHeight = FOOTBALLER_PELVIS_HEIGHT - locomotion.crouch;
  const sensors = new BodySensors(ragdoll, footballerLeg, standingHeight, new RunUp(config.ragdoll.balance));
  const heading = new Heading(locomotion, yaw);
  const planner = new VelocityPlanner(locomotion);
  const gait = new GaitClock(locomotion);
  const ballPlan = new BallPlan(dribble, locomotion, new BallRoll(ball), planner);

  const stance = new StanceLayer(locomotion, footballerLeg, FOOTBALLER_PELVIS_HEIGHT);
  const gaitLayer = new GaitLayer(locomotion, footballerLeg);
  const support = new SupportFoot(footballerLeg);
  const strikeLayer = new StrikeLayer({
    ground: new GroundKickMotion(support),
    volley: new VolleyMotion(footballerLeg, support),
    bicycle: new BicycleKickMotion(),
    header: new HeaderMotion(),
  });
  const stagger = new StaggerLayer();
  const jump = new JumpController(config.jump, physics.gravity);
  const slide = new SlideController(config.slide);

  const dt = 1 / physics.tickRate;
  // New ways to play the ball go here and into the `StrikeLayer`. The first one is used when there is no ball.
  const techniques = [
    new GroundKick(kick),
    new Volley(kick, footballerLeg),
    new BicycleKick(kick, physics.gravity),
    new Header(kick, config.jump, physics.gravity),
  ];
  const strikes = new StrikeController(kick, new StrikePlanner(techniques, kick, dt));
  const states = new CharacterStateMachine(
    {
      balanced: new BalancedState(
        [stance, gaitLayer, new DribbleLayer(), strikeLayer, stagger],
        ragdollTuning.fall,
        locomotion,
      ),
      jumping: new JumpingState(
        [stance, gaitLayer, new JumpLayer(config.jump, footballerLeg, jump), strikeLayer, stagger],
        jump,
      ),
      sliding: new SlidingState([stance, new SlideLayer(slide)], slide, new BodyGrip(ragdoll, footballerSkeleton)),
      fallen: new FallenState([new FallenLayer()], ragdollTuning.fall),
      acrobatic: new AcrobaticState([stance, strikeLayer], config.acrobatics),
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
    strikes,
    composer: new PoseComposer(footballerLeg, FOOTBALLER_PELVIS_HEIGHT),
    ballHandler: new BallHandler({
      ragdoll,
      sensors,
      heading,
      gait,
      jump,
      strikes,
      forecast: new StrikeForecast(
        new BallFlight(ball, physics.gravity, dt),
        sensors,
        heading,
        jump,
        physics.gravity,
        dt,
        kick.patience,
      ),
      striker: new BallStriker(kick, ball.radius),
      plan: ballPlan,
      follower: new BallFollower(dribble, ballPlan, planner),
      dribble: new DribbleController(
        dribble,
        new TouchFootwork(footballerLeg, footballerBoot, ball.radius, standingHeight),
      ),
      toucher: new BallToucher(dribble, footballerBoot, ball.radius),
      guard: new LegGuard(ragdoll),
      grip: new BootGrip(ragdoll, footballerSkeleton.parts.footL.friction),
    }),
  });
};
