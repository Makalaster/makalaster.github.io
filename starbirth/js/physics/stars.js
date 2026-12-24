/**
 * Star birth, movement, light and death.
 */
import { STAR_CLASSES } from '../config.js';
import { K } from '../constants.js';
import {
  N,
  W,
  blast,
  gas,
  heat,
  keepInField,
  sampleField,
  smooth,
  smoothGas,
  splat,
  swirlX,
  swirlY,
  takeGas,
  vx,
  vy,
} from '../grid.js';
import { holeActsOnStar } from './black-holes.js';
import { maybeLaunchJet } from './jets.js';
import { leaveNeutronStar } from './pulsars.js';
import { onNebulaRim, shedNebula } from './remnants.js';
import { swirlActive } from './vortex.js';
import { whiteHoleActsOnStar } from './white-holes.js';
import { seededRandom } from '../random.js';
import { pushFromBlast } from './encounters.js';
import { settings } from '../settings.js';
import { gasOf, world } from '../world.js';

/** Mass of a new star: pick a class by its share, then a mass within it. */
export function randomStarMass() {
  let tot = 0;
  for (const c of STAR_CLASSES) {
    tot += Math.max(0, settings['mix' + c.name]);
  }
  let c = STAR_CLASSES[6];
  if (tot > 0) {
    let r = seededRandom() * tot;
    for (const x of STAR_CLASSES) {
      r -= Math.max(0, settings['mix' + x.name]);
      if (r < 0) {
        c = x;
        break;
      }
    }
  }
  return randomMassWithin(c.min, c.max);
}

/**
 * Realistic mass within a class: the lognormal initial mass function (mean of ln m -1.3, sigma 0.8), limited
 * to the class and sampled by rejection.
 */
function randomMassWithin(lo, hi) {
  const za = (Math.log(lo) + 1.3) / 0.8;
  const zb = (Math.log(hi) + 1.3) / 0.8;
  const z0 = za > 0 ? za : zb < 0 ? zb : 0;
  for (let k = 0; k < 2000; k++) {
    const z = za + (zb - za) * seededRandom();
    if (seededRandom() < Math.exp((z0 * z0 - z * z) / 2)) {
      return Math.exp(z * 0.8 - 1.3);
    }
  }
  return lo;
}

/**
 * Lifetime of each class relative to red dwarfs, from how long each type survived in the original running
 * live. K, G and F stars die off soonest, so red dwarfs slowly take over; A stars hold on; B and O burn out
 * fast.
 */
const CLASS_LIFETIME = [0.15, 0.3, 1.5, 0.6, 0.5, 0.45, 1];

/** Lifetime of a new star, in ticks. The wide spread keeps stars born together from dying together. */
export function starLifetime(m) {
  let i = 6;
  for (let k = 0; k < STAR_CLASSES.length; k++) {
    if (m >= STAR_CLASSES[k].min) {
      i = k;
      break;
    }
  }

  // Wide spread, so stars born together don't all die together
  return settings.life * Math.max(300, K.lifeM * CLASS_LIFETIME[i]) * (0.5 + Math.random());
}

/** Surface temperature for a star's mass, in kelvin. */
export function starTemperature(m) {
  return Math.min(42000, Math.max(2600, 5800 * Math.pow(m, 0.55)));
}

/** Create a star and return it. */
export function addStar(x, y, m) {
  const s = {
    x,
    y,
    m,
    g: m * world.gasPerMass,
    age: 0,
    life: starLifetime(m),
    giant: false,
    T: starTemperature(m),
  };
  world.stars.push(s);
  return s;
}

/** Star birth: try random cells, and light stars in gas that is dense and not too hot. */
export function formStars(ir) {
  // Big Bang: star formation starts gradually
  const kindle = world.bigBang ? smooth(K.bbF0, K.bbF1, world.tick) : 1;
  if (kindle <= 0) {
    return;
  }
  for (let k = 0; k < 400 && world.stars.length < settings.maxStars; k++) {
    const i = (Math.random() * N) | 0;
    const g = gas[i] * ir;
    if (g < K.thr || heat[i] > K.hmax || heat[i] > K.tform * g) {
      continue;
    }
    const extra = g - K.thr;

    // Dense knots ignite fast
    if (Math.random() > kindle * K.rate * extra * 20 * (1 + K.boost * extra * extra)) {
      continue;
    }
    const x = i % W;
    const y = (i / W) | 0;
    const m = randomStarMass();
    if (world.nebulae.length && onNebulaRim(x, y)) {
      world.pnBorn++;
    }
    const got = takeGas(x, y, K.starTakeR, m * world.gasPerMass);
    if (!settings.conserve && settings.burn && world.baseMass > 0) {
      // Each new star also burns gas for good, from its own surroundings, so busy clusters thin out the gas
      // around them.
      const full = world.gasNow / world.baseMass;
      const burn = (settings.oGas ? K.oSink : K.cSink) * full * full * settings.burnRate;
      world.pendingBurn += burn - takeGas(x, y, K.burnR, burn, K.burnCap);
    }
    const s = addStar(x + Math.random() - 0.5, y + Math.random() - 0.5, m);
    s.g = got;
    maybeLaunchJet(s);
  }
}

/** Move, shine and age every star. */
export function stepStars() {
  const keep = [];
  for (const s of world.stars) {
    s.age++;

    // Swallowed
    if (world.holes.length && holeActsOnStar(s)) {
      continue;
    }
    if (world.whites.length) {
      whiteHoleActsOnStar(s);
      keepInField(s);
    }
    // A pair moves together (see pairs.js)
    if (!s.pair) {
      moveStar(s);
    }

    // Hotter stars shine far brighter
    const t = s.T / 5800;
    const lum = s.giant ? 0.5 : Math.min(30, K.lpow === 4 ? t * t * t * t : Math.pow(t, K.lpow));
    splat(heat, s.x, s.y, s.giant ? 2 : 1.3, K.lum * lum * settings.starTemp);
    if (s.age < s.life || endStar(s)) {
      keep.push(s);
    }
  }
  world.stars = keep;
}

/**
 * Stars move on their own, as in the original: gravity pulls them toward dense gas, they overshoot and swing back
 * through the filaments, and a light drag ties them loosely to the gas flowing around them.
 */
function moveStar(s) {
  const gx = sampleField(smoothGas, s.x + 1, s.y) - sampleField(smoothGas, s.x - 1, s.y);
  const gy = sampleField(smoothGas, s.x, s.y + 1) - sampleField(smoothGas, s.x, s.y - 1);
  const u0 = s.vx || 0;
  const v0 = s.vy || 0;
  let u = u0 * K.sDamp + K.sG * gx + K.sDrag * (sampleField(vx, s.x, s.y) - u0);
  let v = v0 * K.sDamp + K.sG * gy + K.sDrag * (sampleField(vy, s.x, s.y) - v0);
  const sp = Math.hypot(u, v);
  if (sp > K.sVmax) {
    u *= K.sVmax / sp;
    v *= K.sVmax / sp;
  }
  s.vx = u;
  s.vy = v;
  s.x += u;
  s.y += v;
  if (swirlActive) {
    s.x += sampleField(swirlX, s.x, s.y);
    s.y += sampleField(swirlY, s.x, s.y);
  }
  keepInField(s);
}

/** A star has reached the end of its life. Returns true if it lives on as a red giant. */
function endStar(s) {
  if (s.m >= 2) {
    nova(s);
    return false;
  }
  if (!s.giant && !settings.cull && s.m >= 0.6) {
    s.giant = true;
    s.T = 3300;
    s.life += s.life * 0.18 + 80;
    return true;
  }
  if (settings.planetary && s.m >= 0.6 && Math.random() < settings.pnChance) {
    shedNebula(s);
  } else {
    // Small stars just fade, giving their gas back
    splat(gas, s.x, s.y, 2, gasOf(s));
  }
  return false;
}

/** A massive star explodes: a burst of heat, a shell of pushed gas, and sometimes a neutron star left behind. */
function nova(s) {
  const e = settings.nova * Math.min(s.m, K.novaM);
  const r = Math.min(K.novaRmax, 3 * Math.sqrt(Math.max(1, e / 0.15)));
  splat(heat, s.x, s.y, r, e * K.novaHeat * (1 + Math.min(1, e)));

  // Stars only borrow gas: all of it comes back (burning is separate)
  splat(gas, s.x, s.y, 3, gasOf(s));

  // The flash shows the blast's reach
  if (e > 0) {
    world.flashes.push({ x: s.x, y: s.y, t: 0, r: r * 1.8 });
  }
  if (
    settings.pulsars &&
    world.pulsars.length + world.magnetars.length < K.pulMax &&
    Math.random() < settings.pulChance
  ) {
    leaveNeutronStar(s);
  }
  const push = Math.min(1, e * K.novaPush * 4);
  blast(s.x, s.y, r * 2.2, r * r * 1.3, push, 2.5);
  pushFromBlast(s.x, s.y, r * 2.2, push);
}
