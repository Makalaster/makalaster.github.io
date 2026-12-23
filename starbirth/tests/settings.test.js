import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { SLIDERS } from '../js/config.js';
import { DEFAULTS, SETTINGS_VERSION, loadSettings, settings, upgradeSettings } from '../js/settings.js';

beforeEach(() => loadSettings(DEFAULTS));

test('defaults survive a save and load unchanged', () => {
  loadSettings(JSON.parse(JSON.stringify(DEFAULTS)));
  assert.deepEqual(settings, DEFAULTS);
});

test('the oldest saves are upgraded', () => {
  const o = upgradeSettings({ vortexG: 2, vmode: 'stars', gasDiss: 0.15, cooling: 0.0003, vortexP: 1 });
  assert.equal(o.vortexS, 2);
  assert.equal(o.vortexG, 0);
  assert.equal(o.gasDiss, 100);
  assert.equal(o.cooling, 5);
  assert.equal(o.vortexP, 20);
  assert.equal(o.waves, false);
  assert.equal(o.sv, SETTINGS_VERSION);
});

test('current saves are not upgraded twice', () => {
  const o = upgradeSettings({ sv: SETTINGS_VERSION, vortexP: -50, gasDiss: 200, waves: true });
  assert.equal(o.vortexP, -50);
  assert.equal(o.gasDiss, 200);
  assert.equal(o.waves, true);
});

test('saved full-screen bars with paint tools gain the Remove button', () => {
  assert.deepEqual(upgradeSettings({ sv: 3, fsItems: ['tool:heat', 'step'] }).fsItems, [
    'tool:heat',
    'erase',
    'step',
  ]);
});

test('bad values cannot get into the settings', () => {
  loadSettings({
    sv: SETTINGS_VERSION,
    cooling: -5,
    nova: 1e9,
    gravity: 'x',
    cLow: 'javascript:alert(1)',
    mixM: -3,
    fsItems: ['tool:heat', 'nonsense'],
    unknown: 1,
  });
  assert.equal(settings.cooling, SLIDERS.cooling.min);
  assert.equal(settings.nova, SLIDERS.nova.max);
  assert.equal(settings.gravity, DEFAULTS.gravity);
  assert.equal(settings.cLow, DEFAULTS.cLow);
  assert.equal(settings.mixM, 0);
  assert.deepEqual(settings.fsItems, ['tool:heat']);
  assert.ok(!('unknown' in settings));
});
