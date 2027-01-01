import { describe, expect, test } from 'vitest';
import {
  UNIT_Y,
  UNIT_Z,
  add,
  degrees,
  dot,
  horizontal,
  length,
  normalize,
  rotate,
  rotationY,
  sub,
  vec3,
  type Vec3,
} from '../../src/shared/math';
import { EMOTE_NAMES, type EmoteName } from '../../src/simulation/character/emotes/Emote';
import { MatchDriver, PLAYER_ID } from '../support/matchDriver';

const TICK = 1 / 60;
const FORWARD = vec3(0, 0, 1);

const startEmote = async (emote: EmoteName, yaw = 0): Promise<MatchDriver> => {
  const driver = await MatchDriver.create({ yaw });
  driver.run(0.5);
  driver.run(TICK, { emote });
  expect(driver.player.state).toBe('emoting');
  return driver;
};

/** How far the chest points up: 1 = upright, -1 = upside down. */
const uprightness = (driver: MatchDriver): number => rotate(driver.part('chest').rotation, UNIT_Y).y;
const heightOf = (driver: MatchDriver, part: 'footL' | 'footR' | 'pelvis' | 'head'): number => driver.part(part).position.y;

const expectToStand = (driver: MatchDriver): void => {
  expect(driver.player.state).toBe('balanced');
  expect(heightOf(driver, 'head')).toBeGreaterThan(1.25);
  expect(uprightness(driver)).toBeGreaterThan(0.95);
};

test.each(['worm', 'ropePull', 'shadowBoxing'] as const)('%s goes on without a fall until the player moves', async (emote) => {
  const driver = await startEmote(emote);
  driver.run(8, {}, () => expect(driver.player.state).toBe('emoting'));
  expect(driver.player.balance).toBeGreaterThan(0.9);
  const start = driver.part('pelvis').position.z;
  driver.run(2, { move: FORWARD }, () => expect(driver.player.state).not.toBe('fallen'));
  expectToStand(driver);
  expect(driver.part('pelvis').position.z - start).toBeGreaterThan(1.5);
});

test.each([0, 2.1])('a backflip turns over once and lands on the feet (yaw %f)', async (yaw) => {
  const driver = await startEmote('backflip', yaw);
  let [highest, lowestUp, isOnHead] = [0, 1, false];
  const lookingUpFirst: boolean[] = [];
  driver.run(1.3, {}, () => {
    highest = Math.max(highest, Math.min(heightOf(driver, 'footL'), heightOf(driver, 'footR')));
    lowestUp = Math.min(lowestUp, uprightness(driver));
    isOnHead ||= uprightness(driver) < -0.8;
    // Backwards: the face turns to the sky before the head is at the bottom.
    if (!isOnHead && Math.abs(uprightness(driver)) < 0.3) {
      lookingUpFirst.push(rotate(driver.part('chest').rotation, UNIT_Z).y > 0);
    }
  });
  expect(highest).toBeGreaterThan(0.8);
  expect(lowestUp).toBeLessThan(-0.9);
  expect(lookingUpFirst.length).toBeGreaterThan(0);
  expect(lookingUpFirst.every(Boolean)).toBe(true);
  driver.run(0.7);
  expectToStand(driver);
  expect(length(horizontal(driver.part('pelvis').position))).toBeLessThan(0.6);
});

test('nobody breaks off a backflip in the air', async () => {
  const driver = await startEmote('backflip');
  driver.run(0.6);
  driver.run(0.1, { move: FORWARD, jump: true });
  expect(driver.player.state).toBe('emoting');
  driver.run(1.5);
  expectToStand(driver);
});

test('the worm gets down without standing up again, and every wave throws up the chest, the feet and the hips in turn', async () => {
  const driver = await startEmote('worm');
  let isDown = false;
  driver.run(0.7, {}, () => {
    isDown ||= heightOf(driver, 'pelvis') < 0.62;
    if (isDown) expect(heightOf(driver, 'pelvis')).toBeLessThan(0.68);
  });
  expect(isDown).toBe(true);
  const { waveTime } = driver.config.emotes.worm;
  for (let wave = 0; wave < 3; wave++) {
    const highest = { head: { height: 0, at: 0 }, footL: { height: 0, at: 0 }, pelvis: { height: 0, at: 0 } };
    const lowest = { head: 1, footL: 1, pelvis: 1 };
    let time = 0;
    driver.run(waveTime, {}, () => {
      time += TICK;
      for (const part of ['head', 'footL', 'pelvis'] as const) {
        const height = heightOf(driver, part);
        if (height > highest[part].height) highest[part] = { height, at: time };
        lowest[part] = Math.min(lowest[part], height);
      }
    });
    expect(highest.head.height).toBeGreaterThan(0.55);
    expect(highest.footL.height).toBeGreaterThan(0.95);
    expect(highest.pelvis.height).toBeGreaterThan(0.5);
    // Nothing hovers: each part comes down to the grass once per wave. The toes point down, so the ankle is higher.
    expect(lowest.head).toBeLessThan(0.15);
    expect(lowest.footL).toBeLessThan(0.23);
    expect(lowest.pelvis).toBeLessThan(0.17);
    const afterHead = ({ at }: { at: number }): number => (at - highest.head.at + waveTime) % waveTime;
    expect(afterHead(highest.footL)).toBeLessThan(afterHead(highest.pelvis));
  }
});

test.each(['worm', 'shadowBoxing'] as const)('%s stays on one spot, also after a run', async (emote) => {
  const driver = await MatchDriver.create();
  driver.run(1, { move: FORWARD, sprint: true });
  driver.run(TICK, { emote });
  driver.run(2);
  const spot = driver.part('pelvis').position;
  driver.run(12, {}, () => {
    expect(length(horizontal(sub(driver.part('pelvis').position, spot)))).toBeLessThan(0.35);
  });
});

test('the rope is pulled from far in front to the hips while the body leans back', async () => {
  const driver = await startEmote('ropePull');
  driver.run(1);
  const reaches: number[] = [];
  const leans: number[] = [];
  driver.run(1.6, {}, () => {
    const chest = driver.part('chest');
    reaches.push(dot(sub(driver.part('lowerArmL').position, chest.position), UNIT_Z));
    leans.push(rotate(chest.rotation, UNIT_Y).z);
  });
  // The elbows: in front of the chest, then behind it.
  expect(Math.max(...reaches)).toBeGreaterThan(0.15);
  expect(Math.min(...reaches)).toBeLessThan(-0.15);
  expect(Math.min(...leans)).toBeLessThan(-0.35);
  expect(Math.max(...leans)).toBeLessThan(0.25);
  expect(length(horizontal(driver.part('pelvis').position))).toBeLessThan(0.4);
});

/** By how much the front of a part points away from a direction over the ground. */
const degreesOff = (driver: MatchDriver, part: 'pelvis' | 'chest' | 'head', ahead: Vec3): number =>
  Math.acos(Math.min(1, dot(normalize(horizontal(rotate(driver.part(part).rotation, UNIT_Z))), ahead))) / degrees(1);

describe.each([0, 1.5, -2.5])('somebody who faced yaw %f before keeps facing there, whatever the camera does', (yaw) => {
  const ahead = rotate(rotationY(yaw), UNIT_Z);
  const command = { aimYaw: yaw + 2 };

  test('as a worm', async () => {
    const driver = await startEmote('worm', yaw);
    driver.run(1);
    // Lying down, it is the way from the hips to the head that points ahead.
    driver.run(4, command, () => {
      const body = sub(driver.part('head').position, driver.part('pelvis').position);
      expect(dot(normalize(horizontal(body)), ahead)).toBeGreaterThan(Math.cos(degrees(5)));
    });
    expect(driver.player.heading).toBeCloseTo(yaw, 2);
  });

  test('as a boxer', async () => {
    const driver = await startEmote('shadowBoxing', yaw);
    driver.run(5, command, () => {
      expect(degreesOff(driver, 'pelvis', ahead)).toBeLessThan(5);
      expect(degreesOff(driver, 'head', ahead)).toBeLessThan(12);
      expect(degreesOff(driver, 'chest', ahead)).toBeLessThan(45);
    });
    expect(driver.player.heading).toBeCloseTo(yaw, 2);
  });
});

test('the boxer throws two jabs, a cross and a hook, and ducks before the next round', async () => {
  const driver = await startEmote('shadowBoxing');
  driver.run(0.5);
  const fist = (side: 'L' | 'R'): Vec3 => {
    const arm = driver.part(`lowerArm${side}`);
    return add(arm.position, rotate(arm.rotation, vec3(side === 'L' ? 0.35 : -0.35, 0, 0)));
  };
  const punches: string[] = [];
  let isOut = { L: false, R: false };
  let lowestHead = 2;
  driver.run(2.1, {}, () => {
    expect(uprightness(driver)).toBeGreaterThan(0.7);
    lowestHead = Math.min(lowestHead, heightOf(driver, 'head'));
    for (const side of ['L', 'R'] as const) {
      const reach = fist(side).z - driver.part('pelvis').position.z;
      if (reach > 0.62 && !isOut[side]) punches.push(side);
      if (reach > 0.62 || reach < 0.55) isOut = { ...isOut, [side]: reach > 0.62 };
    }
  });
  expect(punches).toEqual(['L', 'L', 'R', 'L']);
  expect(lowestHead).toBeLessThan(1.15);
  expect(heightOf(driver, 'head')).toBeGreaterThan(1.25);
});

test('somebody who picks an emote while running stops for it, until the keys are pressed anew', async () => {
  const driver = await MatchDriver.create();
  driver.run(1.2, { move: FORWARD, sprint: true });
  driver.run(TICK, { move: FORWARD, sprint: true, emote: 'ropePull' });
  driver.run(1, { move: FORWARD, sprint: true });
  expect(driver.player.state).toBe('emoting');
  driver.run(TICK);
  driver.run(0.1, { move: FORWARD });
  expect(driver.player.state).toBe('balanced');
});

test.each(['worm', 'shadowBoxing'] as const)('a short press ends %s at every moment, without a fall', async (emote) => {
  const driver = await startEmote(emote);
  for (let moment = 0; moment < 1.2; moment += 0.15) {
    driver.run(0.9 + moment);
    expect(driver.player.state).toBe('emoting');
    driver.run(TICK, { move: FORWARD });
    driver.run(1.3, {}, () => expect(driver.player.state).not.toBe('fallen'));
    expectToStand(driver);
    driver.run(TICK, { emote });
  }
});

test('an emote that is picked during a backflip comes after it', async () => {
  const driver = await startEmote('backflip');
  driver.run(0.6);
  driver.run(TICK, { emote: 'worm' });
  driver.run(3, {}, () => expect(driver.player.state).toBe('emoting'));
  expect(heightOf(driver, 'head')).toBeLessThan(0.65);
});

test('one dance follows another without standing still in between', async () => {
  const driver = await startEmote('ropePull');
  driver.run(1);
  driver.run(TICK, { emote: 'backflip' });
  driver.run(0.7, {}, () => expect(driver.player.state).toBe('emoting'));
  expect(uprightness(driver)).toBeLessThan(0);
  driver.run(1.5);
  expectToStand(driver);
});

test.each(EMOTE_NAMES)('nobody starts %s in the air or on the ground', async (emote) => {
  const driver = await MatchDriver.create();
  driver.run(0.5);
  driver.run(TICK, { jump: true });
  driver.run(0.3);
  driver.run(TICK, { emote });
  expect(driver.player.state).toBe('jumping');
  driver.run(1);
  driver.run(TICK, { dive: true });
  driver.run(0.3);
  driver.run(TICK, { emote });
  expect(driver.player.state).toBe('fallen');
});

test.each(EMOTE_NAMES)('the legs have their grip back after %s', async (emote) => {
  const driver = await startEmote(emote);
  driver.run(1.8);
  driver.run(1.5, { jump: true });
  driver.run(1);
  const start = driver.part('pelvis').position;
  driver.run(1, { move: FORWARD });
  driver.run(0.6);
  const stop = driver.part('pelvis').position;
  expect(stop.z - start.z).toBeGreaterThan(1.5);
  driver.run(1);
  expect(length(horizontal(sub(driver.part('pelvis').position, stop)))).toBeLessThan(0.1);
});

test('a slide takes a dancer off their feet', async () => {
  const driver = await MatchDriver.create({ position: vec3(0, 0, -15) });
  driver.match.addCharacter({ id: 'other', team: 'away', position: vec3(0, 0, -7.5), yaw: Math.PI });
  const sprint = { move: FORWARD, sprint: true };
  driver.runAll(TICK, { [PLAYER_ID]: sprint, other: { emote: 'ropePull' } });
  driver.run(1, sprint);
  driver.run(TICK, { ...sprint, slide: true });
  const states = new Set<string>();
  driver.run(0.7, sprint, () => void states.add(driver.characterOf('other').state));
  expect([...states]).toEqual(['emoting', 'fallen']);
});
