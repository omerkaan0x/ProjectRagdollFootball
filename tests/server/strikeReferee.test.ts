import { expect, test } from 'vitest';
import { createStrikeClaimTuning } from '../../src/config/StrikeClaimTuning';
import { StrikeReferee } from '../../src/server/StrikeReferee';
import { vec3, type Vec3 } from '../../src/shared/math';
import type { FootballCharacter } from '../../src/simulation/character/FootballCharacter';
import { IDLE_COMMAND, type PlayerCommand } from '../../src/simulation/PlayerCommand';
import type { Team } from '../../src/simulation/Team';

const tuning = createStrikeClaimTuning();
const SHOT: PlayerCommand = { ...IDLE_COMMAND, aimYaw: 1 };
const CLAIM: PlayerCommand = { ...SHOT, hasHitBall: true };

const playerAt = (id: string, team: Team, z: number, hasJustStruckBall = false): FootballCharacter =>
  ({ id, team, position: vec3(0, 0, z), hasJustStruckBall }) as FootballCharacter;

const judge = (ball: Vec3, ...others: FootballCharacter[]): boolean => judgeOwned(null, ball, ...others);

const judgeOwned = (ownerId: string | null, ball: Vec3, ...others: FootballCharacter[]): boolean => {
  const striker = playerAt('striker', 'home', 0);
  return new StrikeReferee(tuning).judge(CLAIM, striker, { players: [striker, ...others], ball, ownerId }).hasHitBall!;
};

test('a player who has the ball here as well is believed', () => {
  expect(judge(vec3(0, 0.1, 1.5))).toBe(true);
  expect(judge(vec3(0, 1.4, 0.4))).toBe(true);
});

test('nobody strikes a ball that is far away', () => {
  expect(judge(vec3(0, 0.1, tuning.range + 0.1))).toBe(false);
});

test('an opponent who was faster has the ball, but team mates and distant opponents do not', () => {
  const ball = vec3(0, 0.1, 1.5);
  expect(judge(ball, playerAt('opponent', 'away', 2))).toBe(false);
  expect(judge(ball, playerAt('mate', 'home', 2))).toBe(true);
  expect(judge(vec3(0, 0.1, 0.7), playerAt('opponent', 'away', 1.7))).toBe(true);
  expect(judge(vec3(0, 0.1, 2.2), playerAt('opponent', 'away', 3.6))).toBe(true);
});

test('an opponent who is closer does not matter as long as the player has the ball', () => {
  const opponent = playerAt('opponent', 'away', 1.2);
  expect(judgeOwned('striker', vec3(0, 0, 0.9), opponent)).toBe(true);
  expect(judgeOwned('opponent', vec3(0, 0, 0.9), opponent)).toBe(false);
});

test('a ball that both could play belongs to whoever strikes it', () => {
  const opponentWith = (gap: number) => playerAt('opponent', 'away', 0.9 + gap);
  expect(judge(vec3(0, 0, 0.9), opponentWith(0.9 - tuning.opponentLead + 0.05))).toBe(true);
  expect(judge(vec3(0, 0, 0.9), opponentWith(0.9 - tuning.opponentLead - 0.05))).toBe(false);
});

test('the claim stays open for a moment, until the strike has met the ball here', () => {
  const referee = new StrikeReferee(tuning);
  const ball = vec3(0, 0.1, 1);
  const judgeNext = (command: PlayerCommand, hasJustStruck = false): boolean => {
    const striker = playerAt('striker', 'home', 0, hasJustStruck);
    return referee.judge(command, striker, { players: [striker], ball, ownerId: null }).hasHitBall!;
  };
  expect(judgeNext(SHOT)).toBe(false);
  expect(judgeNext(CLAIM)).toBe(true);
  for (let tick = 1; tick < tuning.patience; tick++) expect(judgeNext(SHOT)).toBe(true);
  expect(judgeNext(SHOT)).toBe(false);
  expect(judgeNext(CLAIM)).toBe(true);
  expect(judgeNext(SHOT, true)).toBe(false);
  expect(judgeNext(SHOT)).toBe(false);
});

test('everything else in the command stays as it was', () => {
  const striker = playerAt('striker', 'home', 0);
  const command = { ...CLAIM, sprint: true, move: vec3(0, 0, 1) };
  const contest = { players: [striker], ball: vec3(0, 0, 9), ownerId: null };
  expect(new StrikeReferee(tuning).judge(command, striker, contest)).toEqual({ ...command, hasHitBall: false });
});
