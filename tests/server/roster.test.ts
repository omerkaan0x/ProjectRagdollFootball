import { expect, test } from 'vitest';
import { Roster } from '../../src/server/Roster';

const rosterWith = (...names: readonly string[]): Roster => {
  const roster = new Roster();
  names.forEach((name, index) => roster.enter(String(index), name));
  return roster;
};

test('players with the same name can be told apart', () => {
  const names = rosterWith('Ali', 'Ali', 'Veli', 'Ali').members.map(({ name }) => name);
  expect(names).toEqual(['Ali', 'Ali (2)', 'Veli', 'Ali (3)']);
});

test('nobody enters twice or changes the name later', () => {
  const roster = rosterWith('Ali');
  roster.enter('0', 'Veli');
  expect(roster.members.map(({ name }) => name)).toEqual(['Ali']);
});

test('a full team takes nobody else', () => {
  const roster = rosterWith('Ali', 'Veli', 'Can');
  ['0', '1', '2'].forEach((id) => roster.chooseTeam(id, 'home', 2));
  expect(roster.members.map(({ team }) => team)).toEqual(['home', 'home', null]);
  roster.leave('0');
  roster.chooseTeam('2', 'home', 2);
  expect(roster.members.map(({ team }) => team)).toEqual(['home', 'home']);
});

test('only players with a team can be ready, and a new team asks again', () => {
  const roster = rosterWith('Ali');
  const isReady = () => roster.members[0]!.isReady;
  roster.setReady('0', true);
  expect(isReady()).toBe(false);
  roster.chooseTeam('0', 'home', 2);
  roster.setReady('0', true);
  expect(isReady()).toBe(true);
  roster.chooseTeam('0', 'away', 2);
  expect(isReady()).toBe(false);
});

test('strangers change nothing', () => {
  const roster = rosterWith('Ali');
  roster.chooseTeam('9', 'home', 2);
  roster.setReady('9', true);
  roster.setPing('9', 20);
  expect(roster.members).toHaveLength(1);
});
