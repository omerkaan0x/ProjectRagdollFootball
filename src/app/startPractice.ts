import { createGameConfig } from '../config/GameConfig';
import { KeyboardMouseInput } from '../input/KeyboardMouseInput';
import { SnapshotInterpolator } from '../presentation/playback/SnapshotInterpolator';
import { TuningPanel } from '../presentation/ui/TuningPanel';
import { UNIT_Z, add, rotate, rotationY, scale, vec3 } from '../shared/math';
import type { CharacterSpawn } from '../simulation/character/createFootballCharacter';
import type { FootballCharacter } from '../simulation/character/FootballCharacter';
import { createMatch } from '../simulation/createMatch';
import { CrossTrainer } from './CrossTrainer';
import { GameLoop } from './GameLoop';
import { GameScreen } from './GameScreen';

const PLAYER: CharacterSpawn = { id: 'player', team: 'home', position: vec3(0, 0, -4), yaw: 0 };
/** Stands still, to test hits against. */
const DUMMY: CharacterSpawn = { id: 'dummy', team: 'away', position: vec3(1.5, 0, 5), yaw: Math.PI };
const PUSH_IMPULSE = 300;

/** Single-player mode: the match runs in the browser and every value can be tuned. */
export const startPractice = async (container: HTMLElement): Promise<void> => {
  const config = createGameConfig();
  const [match, screen] = await Promise.all([
    createMatch(config, [PLAYER, DUMMY], ({ id }) => (id === PLAYER.id ? PLAYER : DUMMY)),
    GameScreen.create(container, config, [
      ['X', 'Topu ayağına getir'],
      ['T', 'Sana havadan top atar (vole, kafa, röveşata)'],
    ]),
  ]);
  const [player, dummy] = match.characters as [FootballCharacter, FootballCharacter];
  screen.follow(PLAYER.id);

  const bringBall = (): void => {
    const inFront = scale(rotate(rotationY(screen.aimYaw), UNIT_Z), 0.8);
    match.resetBall(add(player.ragdoll.part('pelvis').position(), inFront));
  };
  const trainer = new CrossTrainer(match, player, config);
  const push = (character: FootballCharacter) => (): void => {
    const angle = Math.random() * Math.PI * 2;
    character.ragdoll
      .part('chest')
      .addImpulse(vec3(Math.sin(angle) * PUSH_IMPULSE, 30, Math.cos(angle) * PUSH_IMPULSE));
  };
  new TuningPanel(config, {
    pushPlayer: push(player),
    pushDummy: push(dummy),
    toggleColliders: () => screen.toggleColliders(),
  });

  const input = new KeyboardMouseInput(screen.canvas, {
    KeyX: bringBall,
    KeyT: () => trainer.throwBall(screen.aimYaw),
    KeyH: () => screen.toggleControls(),
  });
  const interpolator = new SnapshotInterpolator(match.snapshot());
  bringBall();

  new GameLoop(match.dt, {
    tick: () => {
      match.step(new Map([[PLAYER.id, input.sample(screen.aimYaw)]]));
      interpolator.push(match.snapshot());
    },
    render: (alpha, frameTime) => {
      screen.askForMouse(input.isMouseMissing);
      screen.showEmotes(input.emoteChoice);
      screen.render(interpolator.sample(alpha), input.consumeLook(), frameTime);
    },
  }).start();
};
