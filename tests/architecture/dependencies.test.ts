import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';

const SOURCE = resolve('src');

const sourceFiles = (folder: string): string[] =>
  readdirSync(join(SOURCE, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => join(SOURCE, folder, file));

const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)].map(([, target]) =>
    target!.startsWith('.') ? relative(SOURCE, resolve(file, '..', target!)).replaceAll('\\', '/') : target!,
  );

const violations = (folder: string, isForbidden: (target: string) => boolean): string[] =>
  sourceFiles(folder).flatMap((file) =>
    importsOf(file)
      .filter(isForbidden)
      .map((target) => `${relative(SOURCE, file)} -> ${target}`),
  );

test('the simulation can run on a server: no rendering, input or app code', () => {
  expect(violations('simulation', (target) => /^(three|lil-gui|presentation|input|app|network|room|prediction|server|ws)/.test(target))).toEqual([]);
});

test('the prediction only builds on the simulation', () => {
  const isForeign = (target: string) => !/^(simulation|shared|config|prediction)\//.test(target);
  expect(violations('prediction', isForeign)).toEqual([]);
});

test('the rules of the room are the same for server and browser', () => {
  const isForeign = (target: string) => !/^(simulation|shared|config|room)\//.test(target);
  expect(violations('room', isForeign)).toEqual([]);
});

test('only the Jolt adapter knows the physics engine', () => {
  const offenders = violations('simulation', (target) => target === 'jolt-physics');
  expect(offenders.filter((line) => !line.replaceAll('\\', '/').startsWith('simulation/physics/jolt/'))).toEqual([]);
});

test('the server needs nothing that only exists in a browser', () => {
  const isBrowserOnly = (target: string) => /^(three|lil-gui|presentation|prediction|input|app)/.test(target);
  expect([...violations('server', isBrowserOnly), ...violations('network', isBrowserOnly)]).toEqual([]);
});

test('the lobby does not care how players are connected or where their rooms are computed', () => {
  const isForeign = (target: string) => !/^(server\/(lobby\/|PlayerConnection)|network\/|room\/|config\/|node:crypto$)/.test(target);
  expect(violations('server/lobby', isForeign)).toEqual([]);
});

test('the browser gets no server code', () => {
  const isServerOnly = (target: string) => /^(server|desktop|electron|ws|node:)/.test(target);
  const browserFolders = ['app', 'presentation', 'input', 'network'];
  expect(browserFolders.flatMap((folder) => violations(folder, isServerOnly))).toEqual([]);
});

test('only the exe knows Electron, and it has no game code of its own', () => {
  const isDesktopOnly = (target: string) => /^(desktop|electron)/.test(target);
  expect(['server', 'room', 'prediction', 'simulation'].flatMap((folder) => violations(folder, isDesktopOnly))).toEqual([]);
  const isForeign = (target: string) => !/^(electron$|node:|(desktop|server|network|room|config|shared)\/)/.test(target);
  expect(violations('desktop', isForeign)).toEqual([]);
});

test('only the Steam adapter knows Steam, and only the window knows Electron', () => {
  const steam = [...violations('desktop/rooms', (target) => !/^(desktop\/(rooms|peer|platform)|server|network|room|config|shared)\//.test(target))];
  const peer = violations('desktop/peer', (target) => !/^(desktop\/(peer|platform)|server|network|config)\//.test(target));
  expect([...steam, ...peer]).toEqual([]);
  const knowSteam = violations('desktop', (target) => target === 'node:ffi' || target.startsWith('desktop/steam/'));
  expect(knowSteam.filter((line) => !/^desktop.(steam|service.main\.ts)/.test(line))).toEqual([]);
  // The service runs without it.
  const knowElectron = violations('desktop', (target) => target === 'electron' || target.startsWith('desktop/page/'));
  expect(knowElectron.filter((line) => !/^desktop.(page|startDesktop\.ts)/.test(line))).toEqual([]);
});

test('shared code and config depend on nothing above them', () => {
  const isAbove = (target: string) => /^(simulation|room|prediction|presentation|input|app|network|server|desktop)\//.test(target);
  expect([...violations('shared', isAbove), ...violations('config', isAbove)]).toEqual([]);
});
