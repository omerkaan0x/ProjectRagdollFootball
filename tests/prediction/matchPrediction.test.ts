import { expect, onTestFinished, test, vi } from 'vitest';
import { PredictedWorld } from '../../src/prediction/PredictedWorld';
import { ZERO, distance, horizontal, length, normalize, sub, vec3, type Vec3 } from '../../src/shared/math';
import { EMOTE_NAMES } from '../../src/simulation/character/emotes/Emote';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';
import type { CharacterSnapshot } from '../../src/simulation/SimulationSnapshot';
import { OnlineSession, type OnlineClient, type SessionOptions } from '../support/OnlineSession';

const FAR_AWAY = { ping: 150, jitter: 30 };
const USUAL = { ping: 60, jitter: 15 };
const FORWARD = vec3(0, 0, 1);
const LEFT = vec3(1, 0, 0);

const open = async (options: SessionOptions = {}): Promise<OnlineSession> => {
  const session = await OnlineSession.create({ conditions: FAR_AWAY, ...options });
  onTestFinished(() => session.dispose());
  session.run(2);
  return session;
};

const placeOf = ({ parts }: CharacterSnapshot): Vec3 => horizontal(parts[0]!.position);
const ballOf = (client: OnlineClient): Vec3 => client.screen!.ball.position;

/** Seconds until something is visible, at most two. */
const timeUntil = (session: OnlineSession, command: Partial<PlayerCommand>, check: () => boolean): number => {
  let frames = 0;
  let seenAt = Infinity;
  session.run(2, [command], () => {
    frames++;
    if (seenAt === Infinity && check()) seenAt = frames / 60;
  });
  return seenAt;
};

const reactionTime = async (options: SessionOptions): Promise<number> => {
  const session = await open(options);
  const [client] = session.clients as [OnlineClient];
  const start = placeOf(client.player);
  return timeUntil(session, { move: LEFT }, () => distance(placeOf(client.player), start) > 0.05);
};

test('the own player reacts as fast over a slow connection as over a fast one', async () => {
  const [near, far, without] = [
    await reactionTime({ conditions: {} }),
    await reactionTime({}),
    await reactionTime({ tuning: { enabled: false } }),
  ];
  expect(far).toBeLessThan(0.13);
  expect(far - near).toBeLessThan(0.02);
  expect(without).toBeGreaterThan(far + 0.15);
});

test('a jump is visible at once', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  let frames = 0;
  let jumpedAt = Infinity;
  const look = () => {
    frames++;
    if (client.player.state === 'jumping') jumpedAt = Math.min(jumpedAt, frames);
  };
  session.run(1 / 60, [{ jump: true }], look);
  session.run(1.5, [], look);
  expect(jumpedAt).toBeLessThan(5);
  expect(client.player.state).toBe('balanced');
});

test('a slide is visible at once and ends where the server says', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.run(1, [{ move: LEFT, sprint: true }]);
  let frames = 0;
  let slidAt = Infinity;
  const look = () => {
    frames++;
    if (client.player.state === 'sliding') slidAt = Math.min(slidAt, frames);
  };
  session.run(1 / 60, [{ move: LEFT, sprint: true, slide: true }], look);
  session.run(3, [], look);
  expect(slidAt).toBeLessThan(5);
  expect(client.player.state).toBe('balanced');
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.1);
});

test('after a run without the ball the player stands where the server says', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  for (const move of [LEFT, vec3(0.7, 0, -0.7), vec3(-1, 0, 0)]) session.run(1, [{ move, sprint: true }]);
  session.run(1.5);
  expect(client.prediction.error).toBeLessThan(0.1);
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.1);
});

/** Metres by which the predicted ball is moved by anything else than feet: added up, and the most at once. */
const watchCorrections = (client: OnlineClient): { sum: number; largest: number } => {
  const moved = { sum: 0, largest: 0 };
  const world = client.prediction['world'];
  const placeBall = world.placeBall.bind(world);
  vi.spyOn(world, 'placeBall').mockImplementation((position, velocity, spin) => {
    const way = distance(position, world.ball.position);
    moved.sum += way;
    moved.largest = Math.max(moved.largest, way);
    placeBall(position, velocity, spin);
  });
  return moved;
};

test.each([
  ['usual', USUAL, 0.05],
  ['very slow', FAR_AWAY, 0.2],
])('while the player has the ball, nearly nothing but the feet moves it over a %s connection', async (_name, conditions, allowed) => {
  const session = await open({ conditions });
  const [client] = session.clients as [OnlineClient];
  session.run(1.5, [{ move: FORWARD }]);
  const corrections = watchCorrections(client);
  let previous = ballOf(client);
  let longestStep = 0;
  let furthest = 0;
  for (const move of [FORWARD, vec3(0.8, 0, 0.6), vec3(0, 0, -1)]) {
    session.run(1.2, [{ move }], () => {
      longestStep = Math.max(longestStep, distance(ballOf(client), previous));
      furthest = Math.max(furthest, distance(horizontal(ballOf(client)), placeOf(client.player)));
      previous = ballOf(client);
    });
  }
  expect(corrections.sum).toBeLessThanOrEqual(allowed);
  expect(corrections.largest).toBeLessThan(0.02);
  expect(longestStep).toBeLessThan(0.2);
  expect(furthest).toBeLessThan(1.8);
});

test('a shot leaves the foot at once and ends in the same goal', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.run(1.3, [{ move: FORWARD }]);
  session.run(0.6, [{ move: FORWARD, shoot: true }]);
  let previous = ballOf(client);
  const leftAt = timeUntil(session, { move: FORWARD }, () => {
    const step = distance(ballOf(client), previous);
    previous = ballOf(client);
    return step > 0.2;
  });
  expect(leftAt).toBeLessThan(0.35);
  session.run(3);
  expect(client.screen!.score.home).toBe(1);
  expect(distance(ballOf(client), session.match.ball.body.position())).toBeLessThan(0.1);
});

/** Metres by which the ball on the screen comes back after it has left the foot. */
const shootAndWatch = (session: OnlineSession, client: OnlineClient, others: readonly Partial<PlayerCommand>[] = []): number => {
  const kickOff = placeOf(client.player).z;
  let furthest = -Infinity;
  let pulledBack = 0;
  const look = (): void => {
    const way = ballOf(client).z - kickOff;
    furthest = Math.max(furthest, way);
    if (furthest > 1.5) pulledBack = Math.max(pulledBack, furthest - way);
  };
  session.run(0.25, [{ shoot: true }, ...others], look);
  session.run(0.9, [{}, ...others], look);
  expect(furthest).toBeGreaterThan(4);
  return pulledBack;
};

test.each([
  ['beside', vec3(1.4, 0, 0.3)],
  ['ahead', vec3(0, 0, 1.1)],
])('a shot that the player has seen leave counts, although the ball of the server lies further %s', async (_, offset) => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.run(1.3, [{ move: FORWARD }]);
  session.run(0.6);
  const contacts = session.match.characters[0]!.ballContacts;
  session.run(0.2, [{ shoot: true }]);
  session.match.ball.body.shift(offset);
  expect(shootAndWatch(session, client)).toBeLessThan(0.3);
  expect(session.match.characters[0]!.ballContacts).toBeGreaterThan(contacts);
  expect(distance(ballOf(client), session.match.ball.body.position())).toBeLessThan(2.5);
});

test('a shot past an opponent is not pulled back', async () => {
  const session = await open({ players: 2 });
  const [client, opponent] = session.clients as [OnlineClient, OnlineClient];
  session.run(1.3, [{ move: FORWARD }]);
  session.run(0.6);
  const ball = session.match.ball.body.position();
  const rival = session.match.characters.find(({ id }) => id === opponent.id)!;
  rival.shift(sub(vec3(ball.x + 1.1, 0, ball.z + 2.2), rival.position));
  session.run(1);
  expect(shootAndWatch(session, client)).toBeLessThan(0.1);
});

test('a shot at an opponent who stands in the way is stopped there on the screen as well', async () => {
  const session = await open({ players: 2 });
  const [client, opponent] = session.clients as [OnlineClient, OnlineClient];
  session.run(1.3, [{ move: FORWARD }]);
  session.run(0.6);
  const ball = session.match.ball.body.position();
  const rival = session.match.characters.find(({ id }) => id === opponent.id)!;
  rival.shift(sub(vec3(ball.x, 0, ball.z + 2.5), rival.position));
  session.run(0.6);
  const furthest = { shown: -Infinity, real: -Infinity };
  let fastest = 0;
  const look = (): void => {
    furthest.shown = Math.max(furthest.shown, ballOf(client).z);
    furthest.real = Math.max(furthest.real, session.match.ball.body.position().z);
    fastest = Math.max(fastest, session.match.ball.body.linearVelocity().z);
  };
  session.run(0.25, [{ shoot: true }], look);
  session.run(1.2, [], look);
  expect(fastest).toBeGreaterThan(9);
  expect(furthest.real).toBeLessThan(ball.z + 3);
  expect(furthest.shown).toBeLessThan(furthest.real + 0.3);
});

test('juggling is visible at once and only the feet move the ball', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.run(1.5, [{ move: FORWARD }]);
  session.run(0.6);
  const risenAt = timeUntil(session, { juggle: true }, () => ballOf(client).y > 0.3);
  const placeBall = vi.spyOn(PredictedWorld.prototype, 'placeBall');
  onTestFinished(() => placeBall.mockRestore());
  let lowest = Infinity;
  session.run(3, [{ juggle: true }], () => (lowest = Math.min(lowest, ballOf(client).y)));
  expect(risenAt).toBeLessThan(0.3);
  expect(placeBall).not.toHaveBeenCalled();
  expect(lowest).toBeGreaterThan(0.25);
});

test.each(['roulette', 'rainbow'] as const)('a %s is visible at once and ends with the same ball', async (skill) => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.run(1.5, [{ move: FORWARD }]);
  const contacts = () => client.prediction['world'].player!.ballContacts;
  const before = contacts();
  let previous = ballOf(client);
  let longestStep = 0;
  const look = () => {
    longestStep = Math.max(longestStep, distance(ballOf(client), previous));
    previous = ballOf(client);
  };
  session.run(1 / 60, [{ move: FORWARD, [skill]: true }], look);
  session.run(0.4, [{ move: FORWARD }], look);
  expect(contacts()).toBeGreaterThan(before);
  session.run(1.5, [{ move: FORWARD }], look);
  session.run(1, [], look);
  expect(longestStep).toBeLessThan(0.3);
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.3);
  expect(distance(ballOf(client), session.match.ball.body.position())).toBeLessThan(1);
});

test('the defensive stance is visible at once and the player ends where the server says', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  const pelvis = () => client.player.parts[0]!.position.y;
  const upright = pelvis();
  expect(timeUntil(session, { defend: true }, () => pelvis() < upright - 0.08)).toBeLessThan(0.3);
  session.run(1, [{ defend: true, move: LEFT }]);
  session.run(1, [{ defend: true }]);
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.1);
  expect(client.player.heading).toBeCloseTo(session.onServer(client).heading, 1);
});

test.each(EMOTE_NAMES)('the emote %s is visible at once, the others see it too, and it ends where the server says', async (emote) => {
  const session = await open({ players: 2 });
  const [client, other] = session.clients as [OnlineClient, OnlineClient];
  let frames = 0;
  let seenAt = Infinity;
  let hasOtherSeen = false;
  const look = () => {
    frames++;
    if (client.player.state === 'emoting') seenAt = Math.min(seenAt, frames);
    hasOtherSeen ||= other.screen!.characters.find(({ id }) => id === client.id)!.state === 'emoting';
    expect(client.player.state).not.toBe('fallen');
    expect(session.onServer(client).state).not.toBe('fallen');
  };
  session.run(1 / 60, [{ emote }], look);
  session.run(2.5, [], look);
  session.run(0.4, [{ move: LEFT }], look);
  session.run(2, [], look);
  expect(seenAt).toBeLessThan(5);
  expect(hasOtherSeen).toBe(true);
  expect(client.player.state).toBe('balanced');
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.1);
});

test('a ball that somebody else has is not touched on the own screen either', async () => {
  const session = await open({ players: 2 });
  const [client, opponent] = session.clients as [OnlineClient, OnlineClient];
  const wayOf = ({ player, screen }: OnlineClient) => sub(horizontal(screen!.ball.position), placeOf(player));
  const press = (presser: OnlineClient): Partial<PlayerCommand> => {
    const way = wayOf(presser);
    return { move: length(way) > 0.15 ? normalize(way) : ZERO, sprint: length(way) > 1.2 };
  };
  for (let i = 0; i < 400 && session.match.possession.ownerId !== opponent.id; i++) session.run(1 / 60, [{}, press(opponent)]);
  session.run(0.4, [{}, { move: LEFT }]);
  const contacts = () => client.prediction['world'].player!.ballContacts;
  const before = contacts();
  let closest = Infinity;
  for (let i = 0; i < 300; i++) {
    session.run(1 / 60, [press(client), i < 150 ? { move: LEFT } : {}]);
    closest = Math.min(closest, length(wayOf(client)));
    expect(session.match.possession.ownerId).toBe(opponent.id);
    // What the screen shows is where the ball really was a moment ago, without any jumps to the own feet and back.
    expect(distance(ballOf(client), session.match.ball.body.position())).toBeLessThan(1.2);
  }
  expect(closest).toBeLessThan(0.8);
  expect(contacts()).toBe(before);
});

test('a tackle meets the ball at once on the screen and then on the server', async () => {
  const session = await open({ players: 2 });
  const [tackler, opponent] = session.clients as [OnlineClient, OnlineClient];
  const onServer = session.match.characters.find(({ id }) => id === tackler.id)!;
  const wayFrom = (client: OnlineClient) => sub(horizontal(ballOf(client)), placeOf(client.player));
  for (let i = 0; i < 400 && length(wayFrom(opponent)) > 0.8; i++) {
    session.run(1 / 60, [{ defend: true }, { move: normalize(wayFrom(opponent)) }]);
  }
  const attack = () => ({ move: normalize(sub(placeOf(tackler.player), placeOf(opponent.player))) });
  for (let i = 0; i < 400 && length(wayFrom(tackler)) > 1.4; i++) session.run(1 / 60, [{ defend: true }, attack()]);
  const contacts = () => tackler.prediction['world'].player!.ballContacts;
  const before = contacts();
  let seenAt = Infinity;
  let wonAt = Infinity;
  for (let frame = 1; frame <= 40; frame++) {
    session.run(1 / 60, [{ defend: true, tackle: frame === 1 }, attack()]);
    if (contacts() > before) seenAt = Math.min(seenAt, frame / 60);
    if (onServer.hasJustWonBall) wonAt = Math.min(wonAt, frame / 60);
  }
  expect(seenAt).toBeLessThan(0.25);
  expect(wonAt).toBeLessThan(0.45);
});

test('the server decides who falls; afterwards the player reacts at once again', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  const player = session.match.characters.find(({ id }) => id === client.id)!;
  player.ragdoll.part('chest').addImpulse(vec3(300, 0, 0));
  let sawFall = false;
  session.run(1, [], () => (sawFall ||= client.player.state === 'fallen'));
  expect(sawFall).toBe(true);
  expect(client.prediction.error).toBe(0);
  session.run(5);
  expect(client.player.state).toBe('balanced');
  const start = placeOf(client.player);
  const reaction = timeUntil(session, { move: LEFT }, () => distance(placeOf(client.player), start) > 0.05);
  expect(reaction).toBeLessThan(0.14);
});

test('after a goal the ball is back at the centre for everybody', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.match.ball.placeAt(vec3(0, 0.3, 18));
  session.match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  session.run(6);
  expect(client.screen!.score.home).toBe(1);
  expect(distance(ballOf(client), session.match.ball.body.position())).toBeLessThan(0.1);
  expect(length(horizontal(ballOf(client)))).toBeLessThan(1);
});

test('nobody can run through another player', async () => {
  const session = await open({ players: 2 });
  const [first, second] = session.clients as [OnlineClient, OnlineClient];
  let closest = Infinity;
  for (let i = 0; i < 180; i++) {
    const { x, z } = placeOf(first.player);
    const other = placeOf(first.screen!.characters.find(({ id }) => id === second.id)!);
    const gap = Math.hypot(other.x - x, other.z - z);
    closest = Math.min(closest, gap);
    session.run(1 / 60, [{ move: vec3((other.x - x) / gap, 0, (other.z - z) / gap) }]);
  }
  expect(closest).toBeLessThan(1);
  expect(closest).toBeGreaterThan(0.2);
});

test('with the prediction switched off, everything comes from the server', async () => {
  const session = await open({ tuning: { enabled: false } });
  const [client] = session.clients as [OnlineClient];
  session.run(2, [{ move: FORWARD }]);
  session.run(1.5);
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.02);
  expect(distance(ballOf(client), session.match.ball.body.position())).toBeLessThan(0.02);
});

test('at a kick-off everything on the screen changes places in the same frame', async () => {
  const session = await open({ players: 2 });
  const [client] = session.clients as [OnlineClient];
  session.run(1.5, [{ move: LEFT, sprint: true }]);
  session.match.ball.placeAt(vec3(0, 0.3, 18));
  session.match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  const before = client.screen!.kickOffs;
  let previous = client.screen!;
  let longestStep = 0;
  let after: typeof previous | null = null;
  session.run(4, [{ move: vec3(0, 0, -1) }], () => {
    const screen = client.screen!;
    const step = distance(placeOf(client.player), placeOf(previous.characters.find(({ id }) => id === client.id)!));
    if (screen.kickOffs === previous.kickOffs) longestStep = Math.max(longestStep, step);
    else after = screen;
    previous = screen;
  });
  expect(after!.kickOffs).toBe(before + 1);
  const [own, other] = after!.characters;
  expect(distance(placeOf(own!), vec3(0, 0, -4))).toBeLessThan(0.3);
  expect(distance(placeOf(other!), vec3(0, 0, 4))).toBeLessThan(0.3);
  expect(length(horizontal(after!.ball.position))).toBeLessThan(0.3);
  // Nobody glides to their place, neither before nor after.
  expect(longestStep).toBeLessThan(0.25);
});

test('soon after a kick-off the player reacts at once again', async () => {
  const session = await open();
  const [client] = session.clients as [OnlineClient];
  session.run(1, [{ move: LEFT }]);
  session.match.ball.placeAt(vec3(0, 0.3, 18));
  session.match.ball.body.setVelocity(vec3(0, 0, 15), ZERO);
  const { kickOffs } = client.screen!;
  for (let i = 0; i < 300 && client.screen!.kickOffs === kickOffs; i++) session.run(1 / 60);
  session.run(1);
  const start = placeOf(client.player);
  const reaction = timeUntil(session, { move: LEFT }, () => distance(placeOf(client.player), start) > 0.05);
  expect(reaction).toBeLessThan(0.14);
  session.run(1.5);
  expect(distance(placeOf(client.player), placeOf(session.onServer(client)))).toBeLessThan(0.1);
});
