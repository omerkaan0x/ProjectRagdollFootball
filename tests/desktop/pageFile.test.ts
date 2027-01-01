import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { pageFile } from '../../src/desktop/page/pageFile';
import { PAGE } from '../../src/desktop/page/address';

const ROOT = resolve('page');

test('the address of the game is its index page', () => {
  expect(pageFile(ROOT, PAGE)).toBe(join(ROOT, 'index.html'));
});

test('files keep their folder, and what follows the question mark does not matter', () => {
  expect(pageFile(ROOT, `${PAGE}assets/models/a%20b.glb?v=1`)).toBe(join(ROOT, 'assets', 'models', 'a b.glb'));
});

test('no address leads out of the folder of the page', () => {
  for (const path of ['../secret', '..%2Fsecret', '..%5Csecret', 'assets/..%2F..%2Fsecret', '..%2Fpage-2/secret'])
    expect(pageFile(ROOT, PAGE + path) ?? ROOT).toContain(ROOT);
  expect(pageFile(ROOT, `${PAGE}..%2Fsecret`)).toBeNull();
  expect(pageFile(ROOT, `${PAGE}..%2Fpage-2/secret`)).toBeNull();
});

test('an address that cannot be read has no file', () => {
  expect(pageFile(ROOT, `${PAGE}%E0%A4%A`)).toBeNull();
});
