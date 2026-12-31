import { onTestFinished } from 'vitest';
import { createGameConfig, type GameConfig } from '../../src/config/GameConfig';
import { vec3, type Transform, type Vec3 } from '../../src/shared/math';
import type { CharacterSpawn } from '../../src/simulation/character/createFootballCharacter';
import { createMatch } from '../../src/simulation/createMatch';
import type { MatchSimulation } from '../../src/simulation/MatchSimulation';
import { IDLE_COMMAND, type PlayerCommand } from '../../src/simulation/PlayerCommand';
import { PART_NAMES, type PartName } from '../../src/simulation/ragdoll/SkeletonDefinition';

export const PLAYER_ID = 'player';
export const FAR_AWAY = vec3(10, 0, 15);

/** Runs a match headless and reads the first player. */
export class MatchDriver {
  private constructor(
    readonly match: MatchSimulation,
    readonly config: GameConfig,
  ) {}

  static async create(spawn: Partial<CharacterSpawn> = {}, ball: Vec3 = FAR_AWAY): Promise<MatchDriver> {
    const config = createGameConfig();
    const match = await createMatch(config, [{ id: PLAYER_ID, team: 'home', position: vec3(0, 0, 0), yaw: 0, ...spawn }]);
    onTestFinished(() => match.dispose());
    match.resetBall(ball);
    return new MatchDriver(match, config);
  }

  run(seconds: number, command: Partial<PlayerCommand> = {}, onTick?: () => void): void {
    const commands = new Map([[PLAYER_ID, { ...IDLE_COMMAND, ...command }]]);
    const ticks = Math.round(seconds / this.match.dt);
    for (let i = 0; i < ticks; i++) {
      this.match.step(commands);
      onTick?.();
    }
  }

  get player() {
    return this.match.snapshot().characters[0]!;
  }

  part(name: PartName): Transform {
    return this.player.parts[PART_NAMES.indexOf(name)]!;
  }

  body(name: PartName) {
    return this.match.characters[0]!.ragdoll.part(name);
  }

  get ballVelocity(): Vec3 {
    return this.match.ball.body.linearVelocity();
  }
}
