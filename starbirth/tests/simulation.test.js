import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { gas, heat, sumOf, vx } from '../js/grid.js';
import { newHole } from '../js/physics/black-holes.js';
import { generate, regrid } from '../js/physics/fields.js';
import { addStar } from '../js/physics/stars.js';
import { step } from '../js/physics/step.js';
import { DEFAULTS, loadSettings, settings } from '../js/settings.js';
import { holeMass, recountMass, starGasTotal, world } from '../js/world.js';

/** Every special object switched on, and as likely as possible. */
const EVERYTHING = {
  bhSpont: true, bhChance: 1, rogue: 0.4, bhLife: 10, quasars: true, qFeed: 2,
  pulsars: true, pulChance: 1, magnetars: true, whites: true, whChance: 0.6,
  planetary: true, wdSN: true, wdChance: 1, jets: true, jetChance: 1,
}; // prettier-ignore

/** Replace Math.random with a repeatable generator, so every run is the same. */
function seedRandom(seed) {
  let a = seed;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Start a field with the given settings and run it. */
function run(changes, field, ticks) {
  Object.assign(settings, changes);
  generate(field);
  for (let i = 0; i < ticks; i++) {
    step();
  }
}

/** Fail if any cell or star holds a value that makes no sense. */
function assertHealthy() {
  for (let i = 0; i < gas.length; i++) {
    assert.ok(gas[i] >= 0 && gas[i] < Infinity, `gas in cell ${i}: ${gas[i]}`);
    assert.ok(heat[i] >= 0 && heat[i] < Infinity, `heat in cell ${i}: ${heat[i]}`);
    assert.ok(Number.isFinite(vx[i]), `velocity in cell ${i}: ${vx[i]}`);
  }
  for (const s of world.stars) {
    assert.ok(Number.isFinite(s.x + s.y + s.m), 'star position and mass');
  }
}

beforeEach(() => {
  regrid(200, 200);
  loadSettings(DEFAULTS);
  seedRandom(1);
});

for (const field of ['neb', 'star', 'bar', 'bang', 'flat']) {
  test(`the ${field} field stays healthy`, () => {
    run({}, field, 600);
    assertHealthy();
  });
}

test('a nebula forms stars, and flat gas stays calm', () => {
  run({}, 'neb', 900);
  assert.ok(world.stars.length > 100, `${world.stars.length} stars`);
  run({}, 'flat', 900);
  assert.equal(world.stars.length, 0);
});

for (const waves of [false, true]) {
  test(`a reset field stays calm until something touches it (waves ${waves})`, () => {
    run({ waves }, 'flat', 7200);
    assert.equal(world.stars.length, 0);
    assert.ok(Math.max(...gas) - Math.min(...gas) < 0.001, 'gas is still even');
  });
}

test('with drifting waves, one star sets a reset field going', () => {
  run({ waves: true }, 'flat', 600);
  addStar(100, 100, 5);
  for (let i = 0; i < 3600; i++) {
    step();
  }
  assert.ok(world.stars.length > 50, `${world.stars.length} stars`);
});

for (const waves of [false, true]) {
  for (const wrap of [false, true]) {
    test(`everything at once stays healthy (waves ${waves}, wrap ${wrap})`, () => {
      run({ ...EVERYTHING, waves, wrap }, 'neb', 1500);
      assertHealthy();
    });
  }
}

test('Conserve mass holds the total steady', () => {
  generate('neb');
  const before = world.totalMass;
  // Mass is corrected on every fourth tick, so check on one of those.
  for (let i = 0; i < 1200; i++) {
    step();
  }
  const after = sumOf(gas) + starGasTotal() + holeMass();
  assert.ok(Math.abs(after / before - 1) < 0.01, `${before} became ${after}`);
});

test('two nearby black holes merge into one with their combined mass', () => {
  run({ rogue: 0, gravity: 0 }, 'flat', 1);
  gas.fill(0);
  world.holes.push(newHole(95, 100, 30), newHole(105, 100, 20));
  recountMass();
  for (let i = 0; i < 600 && world.holes.length > 1; i++) {
    step();
  }
  assert.equal(world.holes.length, 1);
  assert.equal(world.mergers, 1);
  assert.ok(Math.abs(world.holes[0].m - 50) < 1, `mass ${world.holes[0].m}`);
});

test('a new grid size keeps the field and its stars', () => {
  run({}, 'neb', 900);
  const stars = world.stars.length;
  regrid(150, 260);
  assert.equal(gas.length, 150 * 260);
  assert.ok(world.stars.length > 0 && world.stars.length <= stars);
  for (let i = 0; i < 200; i++) {
    step();
  }
  assertHealthy();
});
