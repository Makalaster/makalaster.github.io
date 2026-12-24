/**
 * Pairs: two objects that meet, circle each other and then merge, tear apart or feed. Each kind has its own rules for how
 * a pair forms and how it ends; in between they all move the same way.
 */
import { K } from '../constants.js';
import { H, W, dropGas, gas, heat, keepInField, scaleBy, shortest, shove, splat, sumOf } from '../grid.js';
import { settings } from '../settings.js';
import { world } from '../world.js';
import { newHole } from './black-holes.js';
import { eachMovableNear, kick, kilonova, pushFromBlast, supernova } from './encounters.js';
import { starLifetime, starTemperature } from './stars.js';

/** Let both members of a pair go their own way again, carrying the pair's drift. */
function release(p) {
  for (const o of [p.a, p.b]) {
    o.pair = null;
    o.vx = p.vx;
    o.vy = p.vy;
  }
}

/** Break up every pair, such as when a new field starts or the grid changes size. */
export function resetPairs() {
  world.pairs.forEach(release);
  world.pairs = [];
}

/** Lock two objects into a pair. `turns` is how long, in ticks, they circle before they meet. */
function makePair(a, b, kind, turns) {
  const dx = shortest(a.x - b.x, W);
  const dy = shortest(a.y - b.y, H);
  const avx = a.vx || 0;
  const avy = a.vy || 0;
  const bvx = b.vx || 0;
  const bvy = b.vy || 0;
  const p = {
    a,
    b,
    kind,
    t: 0,
    turns,
    d0: Math.max(1.5, Math.hypot(dx, dy)),
    ang: Math.atan2(dy, dx),
    // They keep circling the way they were already passing each other
    dir: (avx - bvx) * dy - (avy - bvy) * dx > 0 ? -1 : 1,
    x: b.x + dx / 2,
    y: b.y + dy / 2,
    vx: (avx + bvx) / 2,
    vy: (avy + bvy) / 2,
  };
  a.pair = b.pair = p;
  world.pairs.push(p);
}

/**
 * Neutron stars attract each other. When two meet, the Merge chance decides once whether they lock into a pair; if
 * not, they swing past and leave each other alone from then on.
 */
function pairNeutronStars() {
  const list = [...world.pulsars, ...world.magnetars].filter((o) => !o.pair);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const A = list[i];
      const B = list[j];
      if (A.pair || B.pair || A.missed?.has(B)) {
        continue;
      }
      const dx = shortest(B.x - A.x, W);
      const dy = shortest(B.y - A.y, H);
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d < K.nsLock) {
        if (Math.random() < settings.nsChance) {
          makePair(A, B, 'neutron', K.nsTurns);
        } else {
          (A.missed ??= new Set()).add(B);
          (B.missed ??= new Set()).add(A);
        }
      } else if (d < K.nsReach) {
        const a = (K.nsG * (1 - d / K.nsReach)) / (d + 6) / d;
        kick(A, a * dx, a * dy);
        kick(B, -a * dx, -a * dy);
      }
    }
  }
}

/** Find a white dwarf close enough to another remnant to pair up. At most one pair forms every few seconds. */
function pairWhiteDwarfs() {
  if (world.tick % 20 || world.tick - world.lastDwarfPair < K.wdPairGap) {
    return;
  }
  const near = (d, o, r) =>
    o !== d && !o.pair && Math.hypot(shortest(o.x - d.x, W), shortest(o.y - d.y, H)) < r;
  for (const d of world.whiteDwarfs) {
    if (d.pair) {
      continue;
    }
    const star =
      settings.wdPulsar && [...world.pulsars, ...world.magnetars].find((o) => near(d, o, K.wnLock));
    const dwarf = !star && settings.wdMerge && world.whiteDwarfs.find((o) => near(d, o, K.wdLock));
    if (star || dwarf) {
      makePair(d, star || dwarf, star ? 'torn' : 'dwarfs', star ? K.wnTurns : K.wdTurns);
      world.lastDwarfPair = world.tick;
      return;
    }
  }
}

/**
 * Now and then, let two stars that are nearly touching merge. The heaviest such pair is chosen, since those make the
 * most difference.
 */
function pairStars() {
  if (world.tick % K.meetEvery || Math.random() > settings.smChance) {
    return;
  }
  let best = null;
  let heaviest = K.smMass;
  for (const s of world.stars) {
    if (s.pair || s.giant || s.m * 2 < heaviest) {
      continue;
    }
    eachMovableNear(s.x, s.y, K.smLock, (o, light, dx, dy) => {
      // Only other stars have a temperature. Taking s as the heavier one finds each pair once
      if (o !== s && o.T && !o.giant && o.m <= s.m && s.m + o.m > heaviest && Math.hypot(dx, dy) < K.smLock) {
        heaviest = s.m + o.m;
        best = [s, o];
      }
    });
  }
  if (best) {
    makePair(best[0], best[1], 'stars', K.smTurns);
  }
}

/** Now and then, let a white dwarf capture a star that comes close, to feed on it. */
function pairDwarfWithStar() {
  if (
    world.tick % K.meetEvery ||
    Math.random() > settings.stealChance ||
    world.pairs.filter((p) => p.kind === 'steal').length >= K.stealMax
  ) {
    return;
  }
  // Newest first, since the oldest are the next to fade back into gas
  for (const d of world.whiteDwarfs.toReversed()) {
    if (d.pair) {
      continue;
    }
    let star = null;
    eachMovableNear(d.x, d.y, K.stealLock, (o, light, dx, dy) => {
      if (
        o.T &&
        !o.giant &&
        o.m > 0.4 &&
        o.m < 2 &&
        o.m > (star?.m ?? 0) &&
        Math.hypot(dx, dy) < K.stealLock
      ) {
        star = o;
      }
    });
    if (star) {
      makePair(d, star, 'steal', K.stealTurns);
      return;
    }
  }
}

/** Form new pairs, and bring existing ones together: slowly at first, then faster and faster. */
export function stepPairs() {
  if (settings.nsMerge && world.pulsars.length + world.magnetars.length > 1) {
    pairNeutronStars();
  }
  if (world.whiteDwarfs.length && (settings.wdMerge || settings.wdPulsar)) {
    pairWhiteDwarfs();
  }
  if (settings.starMerge) {
    pairStars();
  }
  if (settings.wdSteal && world.whiteDwarfs.length) {
    pairDwarfWithStar();
  }
  if (!world.pairs.length) {
    return;
  }
  const alive = (o) =>
    (o.T
      ? world.stars
      : 'w' in o
        ? world.pulsars
        : 'next' in o
          ? world.magnetars
          : world.whiteDwarfs
    ).includes(o);
  const keep = [];
  for (const p of world.pairs) {
    // A nearby hole pulls or pushes the pair apart, and one of the two may have faded or been swallowed
    const hole = [...world.holes, ...world.whites].some(
      (h) => Math.hypot(shortest(h.x - p.x, W), shortest(h.y - p.y, H)) < K.pairBreak,
    );
    if (hole || !alive(p.a) || !alive(p.b)) {
      release(p);
      continue;
    }
    p.t++;
    const left = 1 - p.t / p.turns;
    if (left <= 0) {
      finishPair(p);
      continue;
    }
    p.vx *= 0.99;
    p.vy *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    keepInField(p, 1);

    // The closer they get, the faster they turn. A feeding dwarf settles into a steady orbit instead
    const steady = p.kind === 'steal';
    const d = steady
      ? K.stealOrbit + (p.d0 - K.stealOrbit) * Math.exp(-p.t / 60)
      : 0.8 + (p.d0 - 0.8) * Math.pow(left, 0.4);
    p.ang += p.dir * (steady ? K.stealSpin : Math.min(0.5, K.pairSpin * Math.pow(K.nsLock / d, 1.5)));
    const ox = (Math.cos(p.ang) * d) / 2;
    const oy = (Math.sin(p.ang) * d) / 2;
    p.a.x = p.x + ox;
    p.a.y = p.y + oy;
    p.b.x = p.x - ox;
    p.b.y = p.y - oy;
    keepInField(p.a);
    keepInField(p.b);
    if (steady) {
      stealGas(p);
    } else {
      splat(heat, p.x, p.y, 1.5, K.pairHeat * (1 - left) * (1 - left));
    }
    if (p.kind === 'torn') {
      shredDwarf(p.a, left);
    }
    keep.push(p);
  }
  world.pairs = keep;
}

/** A white dwarf circling a neutron star sheds hot gas along its path, leaving a glowing spiral. */
function shredDwarf(d, left) {
  const lost = d.m * 0.02 * (1 - left);
  d.m -= lost;
  dropGas(d.x, d.y, lost);
  splat(heat, d.x, d.y, 1.3, K.wnHeat);
}

/**
 * A white dwarf (a) draws gas off a star (b), which shrinks, cools and reddens. The gas piles up on the dwarf until it
 * ignites; the outburst throws most of it off, but what stays brings the dwarf closer to a supernova.
 */
function stealGas(p) {
  const { a: dwarf, b: star } = p;
  const taken = star.g * K.stealRate;
  star.g -= taken;
  star.m = Math.max(0.1, star.m * (1 - K.stealRate));
  star.T = starTemperature(star.m);
  dwarf.m += taken;
  p.held = (p.held || 0) + taken;
  p.fill = (p.t % K.stealBurst) / K.stealBurst;
  if (p.t % K.stealBurst) {
    return;
  }
  const thrown = p.held * 0.7;
  dwarf.m -= thrown;
  dwarf.acc += p.held - thrown;
  p.held = 0;
  world.outbursts++;
  splat(gas, dwarf.x, dwarf.y, 3, thrown);
  splat(heat, dwarf.x, dwarf.y, 3, K.stealHeat);
  shove(dwarf.x, dwarf.y, K.stealR, 0.12);
  pushFromBlast(dwarf.x, dwarf.y, K.stealR, 0.12);
  world.flashes.push({ x: dwarf.x, y: dwarf.y, t: 0, r: K.stealR });
}

/** Two stars become one: heavier, hotter, bluer and young again. The heavier one lives on as the merged star. */
function mergeStars(p) {
  const [big, small] = p.a.m >= p.b.m ? [p.a, p.b] : [p.b, p.a];
  big.m += small.m;
  big.g += small.g;
  big.T = starTemperature(big.m);
  big.age = 12; // past the fade-in of a newborn star
  big.life = starLifetime(big.m);
  world.stars = world.stars.filter((s) => s !== small);
  world.starsMerged++;
  splat(heat, p.x, p.y, 2.5, K.smHeat);
  shove(p.x, p.y, 8, 0.12);
  pushFromBlast(p.x, p.y, 8, 0.12);
  world.flashes.push({ x: p.x, y: p.y, t: 0, r: 7 });
}

/** The two have met, or a feeding dwarf has had its fill. */
function finishPair(p) {
  release(p);
  if (p.kind === 'steal') {
    return;
  }
  if (p.kind === 'stars') {
    mergeStars(p);
    return;
  }
  const drop = (o) => {
    world.pulsars = world.pulsars.filter((q) => q !== o);
    world.magnetars = world.magnetars.filter((q) => q !== o);
    world.whiteDwarfs = world.whiteDwarfs.filter((q) => q !== o);
  };
  drop(p.a);
  if (p.kind === 'torn') {
    // The last of the dwarf falls in, spinning a pulsar back up or setting off a magnetar
    splat(gas, p.x, p.y, 3, p.a.m);
    world.wdTorn++;
    world.flashes.push({ x: p.x, y: p.y, t: 0, r: 8, big: 1 });
    p.b.age = 0;
    if ('w' in p.b) {
      p.b.w = Math.sign(p.b.w || 1) * K.wpMaxW;
      p.b.rev = 1;
    } else {
      p.b.next = 0;
    }
    return;
  }
  drop(p.b);
  if (p.kind === 'dwarfs') {
    world.wdMerged++;
    supernova(p.x, p.y, p.a.m + p.b.m);
    return;
  }
  world.nsMerged++;
  kilonova(p.x, p.y);

  // Their beams have blown the gas nearby away, so the new hole's mass is drawn evenly from the whole field
  const all = sumOf(gas);
  if (world.holes.length < K.bhMax && all > K.nsHoleM * 10 && Math.random() < settings.nsHole) {
    scaleBy(gas, 1 - K.nsHoleM / all);
    world.holes.push(newHole(p.x, p.y, K.nsHoleM));
  }
}
