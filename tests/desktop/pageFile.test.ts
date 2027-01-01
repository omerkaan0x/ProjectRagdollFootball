import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { pageFile } from '../../src/desktop/pageFile';
import { DESKTOP_PAGE } from '../../src/shared/desktopPage';

const ROOT = resolve('page');

test('the address of the game is its index page', () => {
  expect(pageFile(ROOT, DESKTOP_PAGE)).toBe(join(ROOT, 'index.html'));
});

test('files keep their folder, and what follows the question mark does not matter', () => {
  expect(pageFile(ROOT, `${DESKTOP_PAGE}assets/models/a%20b.glb?v=1`)).toBe(join(ROOT, 'assets', 'models', 'a b.glb'));
});

test('no address leads out of the folder of the page', () => {
  for (const path of ['../secret', '..%2Fsecret', '..%5Csecret', 'assets/..%2F..%2Fsecret', '..%2Fpage-2/secret'])
    expect(pageFile(ROOT, DESKTOP_PAGE + path) ?? ROOT).toContain(ROOT);
  expect(pageFile(ROOT, `${DESKTOP_PAGE}..%2Fsecret`)).toBeNull();
  expect(pageFile(ROOT, `${DESKTOP_PAGE}..%2Fpage-2/secret`)).toBeNull();
});

test('an address that cannot be read has no file', () => {
  expect(pageFile(ROOT, `${DESKTOP_PAGE}%E0%A4%A`)).toBeNull();
});
