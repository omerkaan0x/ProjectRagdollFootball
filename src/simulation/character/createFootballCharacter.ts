import type { GameConfig } from '../../config/GameConfig';
import { rotationY } from '../../shared/math';
import type { Team } from '../Team';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { StartingPlace } from '../pitch/startingPlace';
import { BallFlight } from '../ball/BallFlight';
import { BallRoll } from '../ball/BallRoll';
import { FOOTBALLER_PELVIS_HEIGHT, footballerBoot, footballerLeg, footballerSkeleton } from '../ragdoll/footballerSkeleton';
import { BallHandler } from './BallHandler';
import { BalanceMonitor } from './BalanceMonitor';
import { BallAccess } from './BallAccess';
import { BodySensors } from './BodySensors';
import { DefensiveStance } from './defence/DefensiveStance';
import { BallFollower } from './dribble/BallFollower';
import { BallPlan } from './dribble/BallPlan';
import { BallToucher } from './dribble/BallToucher';
import { DribbleController } from './dribble/DribbleController';
import { Dribbling } from './dribble/Dribbling';
import { LegGuard } from './dribble/LegGuard';
import { TouchFootwork } from './dribble/TouchFootwork';
import { EmoteController } from './emotes/EmoteController';
import { Backflip } from './emotes/moves/Backflip';
import { RopePull } from './emotes/moves/RopePull';
import { ShadowBoxing } from './emotes/moves/ShadowBoxing';
import { Worm } from './emotes/moves/Worm';
import { FootballCharacter, type CharacterParts } from './FootballCharacter';
import { Heading } from './Heading';
import { JumpController } from './jump/JumpController';
import { BackflipMotion } from './motion/emotes/BackflipMotion';
import { RopePullMotion } from './motion/emotes/RopePullMotion';
import { ShadowBoxingMotion } from './motion/emotes/ShadowBoxingMotion';
import { WormMotion } from './motion/emotes/WormMotion';
import { GaitClock } from './motion/GaitClock';
import { DefenceLayer } from './motion/layers/DefenceLayer';
import { DribbleLayer } from './motion/layers/DribbleLayer';
import { EmoteLayer } from './motion/layers/EmoteLayer';
import { FallenLayer } from './motion/layers/FallenLayer';
import { GaitLayer } from './motion/layers/GaitLayer';
import { GetUpLayer } from './motion/layers/GetUpLayer';
import { JumpLayer } from './motion/layers/JumpLayer';
import { SkillLayer } from './motion/layers/SkillLayer';
import { SlideLayer } from './motion/layers/SlideLayer';
import { StaggerLayer } from './motion/layers/StaggerLayer';
import { StanceLayer } from './motion/layers/StanceLayer';
import { StrikeLayer } from './motion/layers/StrikeLayer';
import { PoseComposer } from './motion/PoseComposer';
import { takeStance } from './motion/takeStance';
import { RainbowFlickMotion } from './motion/skills/RainbowFlickMotion';
import { RouletteMotion } from './motion/skills/RouletteMotion';
import { BicycleKickMotion } from './motion/strikes/BicycleKickMotion';
import { FlickUpMotion } from './motion/strikes/FlickUpMotion';
import { FootJuggleMotion } from './motion/strikes/FootJuggleMotion';
import { GroundKickMotion } from './motion/strikes/GroundKickMotion';
import { HeaderMotion } from './motion/strikes/HeaderMotion';
import { KneeJuggleMotion } from './motion/strikes/KneeJuggleMotion';
import { StandingTackleMotion } from './motion/strikes/StandingTackleMotion';
import { SupportFoot } from './motion/strikes/SupportFoot';
import { VolleyMotion } from './motion/strikes/VolleyMotion';
import { RainbowFlick } from './skills/moves/RainbowFlick';
import { Roulette } from './skills/moves/Roulette';
import { SkillController } from './skills/SkillController';
import { SkillPerformer } from './skills/SkillPerformer';
import { BodyGrip } from './slide/BodyGrip';
import { SlideController } from './slide/SlideController';
import { RunUp } from './RunUp';
import { AcrobaticState } from './states/AcrobaticState';
import { BalancedState } from './states/BalancedState';
import { CharacterStateMachine } from './states/CharacterStateMachine';
import { EmotingState } from './states/EmotingState';
import { FallenState } from './states/FallenState';
import { GettingUpState } from './states/GettingUpState';
import { JumpingState } from './states/JumpingState';
import { SlidingState } from './states/SlidingState';
import { AimForecast } from './strike/AimForecast';
import { BallStriker } from './strike/BallStriker';
import { BallTosser } from './strike/BallTosser';
import { BallWinner } from './strike/BallWinner';
import { BootGrip } from './strike/BootGrip';
import { StrikeController } from './strike/StrikeController';
import { StrikeForecast } from './strike/StrikeForecast';
import { StrikePlanner } from './strike/StrikePlanner';
import { Striking } from './strike/Striking';
import { BicycleKick } from './strike/techniques/BicycleKick';
import { FlickUp } from './strike/techniques/FlickUp';
import { FootJuggle } from './strike/techniques/FootJuggle';
import { GroundKick } from './strike/techniques/GroundKick';
import { Header } from './strike/techniques/Header';
import { KneeJuggle } from './strike/techniques/KneeJuggle';
import { StandingTackle } from './strike/techniques/StandingTackle';
import { Volley } from './strike/techniques/Volley';
import { VelocityPlanner } from './VelocityPlanner';

export interface CharacterSpawn extends StartingPlace {
  readonly id: string;
  readonly team: Team;
}

export const createFootballCharacter = (
  world: PhysicsWorld,
  config: GameConfig,
  { id, team, ...place }: CharacterSpawn,
): FootballCharacter => new FootballCharacter(id, team, place, (start) => createParts(world, config, start));

/** A body that stands at its place and has done nothing yet. */
const createParts = (world: PhysicsWorld, config: GameConfig, { position, yaw }: StartingPlace): CharacterParts => {
  const { ragdoll: ragdollTuning, locomotion, kick, dribble, defence, ball, physics } = config;
  const ragdoll = world.createRagdoll(footballerSkeleton, { position, rotation: rotationY(yaw) });
  const standingHeight = FOOTBALLER_PELVIS_HEIGHT - locomotion.crouch;
  const composer = new PoseComposer(footballerLeg, FOOTBALLER_PELVIS_HEIGHT);
  const stance = new StanceLayer(locomotion, footballerLeg, FOOTBALLER_PELVIS_HEIGHT);
  takeStance(ragdoll, composer, stance, yaw, standingHeight);
  const sensors = new BodySensors(ragdoll, footballerLeg, standingHeight, new RunUp(config.ragdoll.balance));
  const heading = new Heading(locomotion, yaw);
  const planner = new VelocityPlanner(locomotion, defence.stance);
  const defensiveStance = new DefensiveStance(defence.stance);
  const gait = new GaitClock(locomotion);
  const dt = 1 / physics.tickRate;
  const roll = new BallRoll(ball);
  const flight = new BallFlight(ball, physics.gravity, dt);
  const ballPlan = new BallPlan(dribble, locomotion, roll, planner);
  const footwork = new TouchFootwork(footballerLeg, footballerBoot, ball.radius, standingHeight);

  const gaitLayer = new GaitLayer(locomotion, footballerLeg);
  const support = new SupportFoot(footballerLeg);
  const strikeLayer = new StrikeLayer({
    ground: new GroundKickMotion(support),
    volley: new VolleyMotion(footballerLeg, support),
    bicycle: new BicycleKickMotion(),
    header: new HeaderMotion(),
    flickUp: new FlickUpMotion(support),
    footJuggle: new FootJuggleMotion(support),
    kneeJuggle: new KneeJuggleMotion(footballerLeg, support),
    standingTackle: new StandingTackleMotion(footballerLeg, footwork, support, standingHeight),
  });
  const skillLayer = new SkillLayer({
    roulette: new RouletteMotion(config.skill.roulette, footwork),
    rainbow: new RainbowFlickMotion(config.skill.rainbow, footballerLeg, footwork),
  });
  const stagger = new StaggerLayer();
  const jump = new JumpController(config.jump, physics.gravity);
  const slide = new SlideController(config.slide);
  const bodyGrip = new BodyGrip(ragdoll, footballerSkeleton);

  // New emotes go here and into the `EmoteLayer`.
  const worm = new Worm(config.emotes.worm);
  const backflip = new Backflip(config.emotes.backflip, physics.gravity);
  const ropePull = new RopePull(config.emotes.ropePull);
  const shadowBoxing = new ShadowBoxing(config.emotes.shadowBoxing);
  const emotes = new EmoteController({ worm, backflip, ropePull, shadowBoxing });
  const emoteLayer = new EmoteLayer(
    {
      worm: new WormMotion(config.emotes.worm, worm),
      backflip: new BackflipMotion(backflip),
      ropePull: new RopePullMotion(ropePull),
      shadowBoxing: new ShadowBoxingMotion(shadowBoxing, footballerLeg),
    },
    emotes,
  );

  // New ways to play the ball go here and into the `StrikeLayer`. The first one is used when there is no ball.
  const techniques = [
    new GroundKick(kick),
    new Volley(kick, footballerLeg),
    new BicycleKick(kick, physics.gravity),
    new Header(kick, config.jump, physics.gravity),
    new FlickUp(config.juggle),
    new FootJuggle(config.juggle),
    new KneeJuggle(config.juggle),
    new StandingTackle(defence.tackle),
  ];
  // New moves with several touches go here and into the `SkillLayer`.
  const skills = [new Roulette(config.skill.roulette), new RainbowFlick(config.skill.rainbow)];
  const access = new BallAccess(config.possession);
  const strikes = new StrikeController(kick, new StrikePlanner(techniques, kick, dt));
  const states = new CharacterStateMachine(
    {
      balanced: new BalancedState(
        [
          stance,
          gaitLayer,
          new DefenceLayer(defence.stance, defensiveStance),
          new DribbleLayer(),
          skillLayer,
          strikeLayer,
          stagger,
        ],
        ragdollTuning.fall,
        locomotion,
      ),
      jumping: new JumpingState(
        [stance, gaitLayer, new JumpLayer(config.jump, footballerLeg, jump), strikeLayer, stagger],
        jump,
      ),
      sliding: new SlidingState([stance, new SlideLayer(slide)], slide, bodyGrip),
      fallen: new FallenState([new FallenLayer()], ragdollTuning.fall),
      acrobatic: new AcrobaticState([stance, strikeLayer], config.acrobatics),
      emoting: new EmotingState([stance, emoteLayer], emotes, bodyGrip),
      gettingUp: new GettingUpState([stance, new GetUpLayer(footballerLeg)], ragdollTuning.fall),
    },
    'balanced',
  );

  const striker = new BallStriker(kick, ball.radius);
  const toucher = new BallToucher(dribble, footballerBoot, ball.radius);
  return {
    ragdoll,
    sensors,
    balance: new BalanceMonitor(ragdollTuning.balance),
    heading,
    planner,
    gait,
    states,
    stance: defensiveStance,
    strikes,
    composer,
    ballHandler: new BallHandler({
      sensors,
      heading,
      jump,
      access,
      dribbling: new Dribbling({
        ragdoll,
        sensors,
        heading,
        gait,
        plan: ballPlan,
        follower: new BallFollower(dribble, ballPlan, planner),
        controller: new DribbleController(dribble, footwork),
        toucher,
        shotPause: dribble.shotPause,
      }),
      striking: new Striking({
        ragdoll,
        sensors,
        heading,
        planner,
        jump,
        access,
        controller: strikes,
        forecast: new StrikeForecast(flight, sensors, heading, jump, physics.gravity, dt, kick.patience),
        aim: new AimForecast(),
        striker,
        tosser: new BallTosser(flight),
        winner: new BallWinner(ball.radius),
      }),
      skills: new SkillPerformer({
        ragdoll,
        sensors,
        heading,
        planner,
        controller: new SkillController(config.skill, skills),
        striker,
        toucher,
        roll,
        flight,
      }),
      guard: new LegGuard(ragdoll),
      grip: new BootGrip(ragdoll, footballerSkeleton.parts.footL.friction),
    }),
  };
};
