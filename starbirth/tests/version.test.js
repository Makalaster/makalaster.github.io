import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { VERSION } from '../js/version.js';
import { importMap } from '../scripts/stamp.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the version is the same everywhere', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read('package.json')).version, VERSION);
  assert.equal(read('CHANGELOG.md').match(/^## (\S+)/m)[1], VERSION);
});

test('every file the page loads carries the version (if not, run npm run stamp)', () => {
  const html = read('index.html');
  assert.ok(html.includes(`href="style.css?v=${VERSION}"`), 'stylesheet');
  assert.ok(html.includes(`src="js/main.js?v=${VERSION}"`), 'entry point');
  const map = html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(map), importMap());
});
