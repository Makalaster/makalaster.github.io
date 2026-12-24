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

const whiteHole = (x, y, m) => ({ x, y, m, m0: m, vx: 0, vy: 0, ix: 0, iy: 0, age: 0, a: 0, life: 2400 });
const pulsar = (x, y) => ({ x, y, vx: 0, vy: 0, a: 1.5, w: 0.045, age: 0, life: 4800 });
const whiteDwarf = (x, y) => ({ x, y, vx: 0, vy: 0, m: 0.5, acc: 0, age: 0 });

/** Step until `done` returns true, or give up after `limit` ticks. Returns whether it happened. */
function runUntil(done, limit) {
  for (let i = 0; i < limit && !done(); i++) {
    step();
  }
  return done();
}

for (const on of [true, false]) {
  test(`white holes ${on ? 'push each other away' : 'ignore each other when switched off'}`, () => {
    run({ whRepel: on, pushAll: false }, 'flat', 1);
    world.whites.push(whiteHole(90, 100, 80), whiteHole(110, 100, 80));
    recountMass();
    for (let i = 0; i < 400; i++) {
      step();
    }
    const [a, b] = world.whites;
    assert.equal(b.x - a.x > 35, on, `${b.x - a.x} cells apart`);
  });

  test(`a nova ${on ? 'throws nearby stars outward' : 'leaves stars alone when switched off'}`, () => {
    run({ pushAll: on, nova: 0.3 }, 'flat', 1);
    const near = addStar(104, 100, 0.5);
    addStar(100, 100, 8).life = 1;
    for (let i = 0; i < 90; i++) {
      step();
    }
    assert.equal(near.x - 104 > 8, on, `moved ${near.x - 104} cells`);
  });
}

test('two pulsars spiral together, and can leave a black hole', () => {
  run({ pulsars: true, nsChance: 1, nsHole: 1, bhMerge: false }, 'flat', 1);
  world.pulsars.push(pulsar(88, 100), pulsar(112, 100));
  assert.ok(
    runUntil(() => world.nsMerged, 4000),
    'they merged',
  );
  assert.equal(world.kilonovas, 1);
  assert.equal(world.holes.length, 1);
});

test('two pulsars fly past each other when they miss their chance to merge', () => {
  run({ pulsars: true, nsChance: 0 }, 'flat', 1);
  world.pulsars.push(pulsar(88, 100), pulsar(112, 100));
  const [a, b] = world.pulsars;
  const apart = () => Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(
    runUntil(() => apart() < 10, 2000),
    'they met',
  );
  assert.ok(
    runUntil(() => apart() > 40, 2000),
    `they parted again, ${apart()} cells`,
  );
  assert.equal(world.nsMerged, 0);
});

test('two white dwarfs merge into one supernova without losing mass', () => {
  run({}, 'flat', 1);
  world.whiteDwarfs.push(whiteDwarf(100, 100), whiteDwarf(103, 100));
  recountMass();
  const before = world.totalMass;
  assert.ok(
    runUntil(() => world.wdMerged, 1500),
    'they merged',
  );
  assert.equal(world.wdSNs, 1);
  const after = sumOf(gas) + starGasTotal() + holeMass();
  assert.ok(Math.abs(after / before - 1) < 0.01);
});

test('a pulsar tears up a white dwarf and spins up', () => {
  run({ pulsars: true }, 'flat', 1);
  world.whiteDwarfs.push(whiteDwarf(100, 100));
  world.pulsars.push(pulsar(106, 100));
  const [p] = world.pulsars;
  assert.ok(
    runUntil(() => world.wdTorn, 1500),
    'it was torn apart',
  );
  assert.ok(Math.abs(p.w) > 0.1, `spin ${p.w}`);
});

for (const on of [true, false]) {
  test(`two touching stars ${on ? 'merge into one hotter star' : 'stay apart when switched off'}`, () => {
    run({ starMerge: on, smChance: 1, gravity: 0 }, 'flat', 1);
    const a = addStar(100, 100, 1);
    const b = addStar(100.8, 100, 0.8);
    a.life = b.life = 1e6;
    settings.maxStars = 2; // so no other pair can merge first
    world.tick = 118; // just before the next chance to merge, so they can't drift apart first
    const held = a.g + b.g;
    const T = a.T;
    assert.equal(
      runUntil(() => world.starsMerged === 1, 800),
      on,
    );
    if (on) {
      assert.ok(world.stars.includes(a) && !world.stars.includes(b));
      assert.ok(a.T > T && Math.abs(a.g - held) < 1e-9);
    }
  });

  test(`a white dwarf ${on ? 'feeds on a star and flares' : 'leaves stars alone when switched off'}`, () => {
    run({ wdSteal: on, stealChance: 1, wdMerge: false }, 'flat', 1);
    const s = addStar(103, 100, 1);
    s.life = 1e6;
    world.whiteDwarfs.push(whiteDwarf(100, 100));
    recountMass();
    const [d] = world.whiteDwarfs;
    for (let i = 0; i < 1500; i++) {
      step();
    }
    assert.equal(world.outbursts > 2, on, `${world.outbursts} outbursts`);
    assert.equal(s.m < 0.6, on, `star mass ${s.m}`);
    assert.equal(d.m > 0.6, on, `dwarf mass ${d.m}`);
  });

  test(`two nebula shells ${on ? 'flatten where they meet' : 'pass through each other when switched off'}`, () => {
    run({ pnSeam: on, bhMerge: false }, 'flat', 1);
    const nebula = (x) => ({ x, y: 100, t: 0, life: 900, hue: 200, r0: 10 });
    world.nebulae.push(nebula(92), nebula(108));
    for (let i = 0; i < 400; i++) {
      step();
    }
    const [a, b] = world.nebulae;
    const right = a.rs[0];
    const left = b.rs[a.rs.length / 2];
    assert.equal(right + left < 17.5, on, `shells reach ${right} and ${left}`);
    assert.equal(a.seam.length > 0, on);
  });
}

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
