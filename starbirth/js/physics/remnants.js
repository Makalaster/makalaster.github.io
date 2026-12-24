/**
 * What medium stars leave behind: planetary nebulae and white dwarfs.
 */
import { K } from '../constants.js';
import {
  H,
  W,
  cellAt,
  dropGas,
  gas,
  heat,
  sampleField,
  keepInField,
  shortest,
  splat,
  vx,
  vy,
} from '../grid.js';
import { drift, holeRadius } from './black-holes.js';
import { addStar, randomStarMass } from './stars.js';
import { pushFromRing, supernova } from './encounters.js';
import { settings } from '../settings.js';
import { gasOf, world } from '../world.js';

/** A medium star sheds its outer layers as a nebula and leaves a white dwarf. */
export function shedNebula(s) {
  const m = gasOf(s);
  const keep = Math.min(m * 0.3, m);
  splat(gas, s.x, s.y, 4, m - keep);
  splat(heat, s.x, s.y, 3, K.pnHeat);
  world.nebulae.push({
    x: s.x,
    y: s.y,
    t: 0,
    life: K.pnLife * (0.8 + 0.4 * Math.random()),
    hue: 150 + Math.random() * 80,
    r0: K.pnR * (0.7 + 0.6 * Math.random()),
  });
  if (world.whiteDwarfs.length >= K.wdMax) {
    const o = world.whiteDwarfs.shift();
    splat(gas, o.x, o.y, 2, o.m);
  }
  world.whiteDwarfs.push({ x: s.x, y: s.y, vx: s.vx || 0, vy: s.vy || 0, m: keep, acc: 0, age: 0 });
}

/** Radius of an undisturbed shell. */
export const shellRadius = (n) => n.r0 * (0.4 + 1.6 * Math.sqrt(Math.min(1, n.t / n.life)));

/** Radius of a shell in a given direction. */
function shellRadiusAt(n, a) {
  if (!n.rs) {
    return shellRadius(n);
  }
  const S = K.pnS;
  const f = ((((a / 6.2832) % 1) + 1) % 1) * S;
  const q = f | 0;
  const t = f - q;
  return n.rs[q % S] * (1 - t) + n.rs[(q + 1) % S] * t;
}

/** Set up the points around a new shell. */
function initShell(n) {
  n.kt = 0;
  n.rp = shellRadius(n);
  n.rs = new Float32Array(K.pnS).fill(n.rp);
  n.torn = new Array(K.pnS).fill(null);
}

/**
 * Shells that press against this one. Two overlapping circles cross along a straight line; each entry gives the
 * direction of that line and how far it is from this shell's center. Neither shell can grow past it.
 */
function touchingShells(n, r) {
  const walls = [];
  for (const o of world.nebulae) {
    if (o === n || o.t >= o.life) {
      continue;
    }
    const dx = shortest(o.x - n.x, W);
    const dy = shortest(o.y - n.y, H);
    const d = Math.hypot(dx, dy);
    const ro = shellRadius(o);

    // Too far apart to touch, or one started inside the other
    if (d > r + ro || d < Math.max(r, ro) * 0.7) {
      continue;
    }
    walls.push({ ux: dx / d, uy: dy / d, at: (d * d + r * r - ro * ro) / (2 * d) });
  }
  return walls;
}

/** Let holes and other shells stretch, flatten or tear a shell. */
function shapeShell(n, p) {
  const S = K.pnS;
  const base = shellRadius(n);
  const db = base - n.rp;
  const walls = settings.pnSeam ? touchingShells(n, base) : [];
  n.seam = [];
  for (let q = 0; q < S; q++) {
    n.rs[q] += db;
    if (n.torn[q] && n.torn[q].gone) {
      n.torn[q] = null;
    }
    const a = ((q + 0.5) / S) * 6.2832;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const px = n.x + ux * n.rs[q];
    const py = n.y + uy * n.rs[q];
    if (settings.pnBend || settings.pnFeed) {
      for (const h of world.holes) {
        if (h.gone) {
          continue;
        }
        const vx_ = shortest(h.x - px, W);
        const vy_ = shortest(h.y - py, H);
        const d = Math.hypot(vx_, vy_) || 1e-6;
        if (d > K.pnReach) {
          continue;
        }
        const toward = (ux * vx_ + uy * vy_) / d;

        // Pulled toward the hole
        if (settings.pnBend) {
          n.rs[q] += ((K.pnBendG * Math.sqrt(h.m)) / (d + 6)) * toward * p;
        }

        // Close enough to be torn off
        if (settings.pnFeed && !n.torn[q] && d < holeRadius(h) * 2.5 + 2) {
          n.torn[q] = h;
        }
      }
    }
    if (settings.pnWhite) {
      for (const w of world.whites) {
        if (w.gone) {
          continue;
        }
        const vx_ = shortest(w.x - px, W);
        const vy_ = shortest(w.y - py, H);
        const d = Math.hypot(vx_, vy_) || 1e-6;
        if (d > K.pnReach) {
          continue;
        }
        const toward = Math.max(0, (ux * vx_ + uy * vy_) / d);

        // Pushed back by the outflow
        n.rs[q] -= ((K.pnWhiteG * Math.sqrt(Math.max(1, w.m0 || w.m))) / (d + 6)) * toward * p;
      }
    }
    for (const wall of walls) {
      const facing = ux * wall.ux + uy * wall.uy;
      if (facing > 0.05 && n.rs[q] * facing > wall.at) {
        n.rs[q] = wall.at / facing;
        n.seam.push(q);
      }
    }
    n.rs[q] = Math.max(base * 0.3, n.rs[q]);
  }
}

/** Grow every nebula: sweep up gas, gather clumps and turn them into stars. */
export function stepNebulae() {
  const keep = [];
  for (const n of world.nebulae) {
    n.t++;
    if (!n.rs) {
      initShell(n);
    }

    // A faded shell leaves its clump as gas
    if (n.t > n.life) {
      const a = Math.random() * 6.2832;
      const r = shellRadiusAt(n, a);
      dropGas(n.x + Math.cos(a) * r, n.y + Math.sin(a) * r, n.kt);
      continue;
    }
    const p = 1 - n.t / n.life;

    // Pushed along by blasts and beams
    if (n.vx || n.vy) {
      n.vx *= 0.98;
      n.vy *= 0.98;
      n.x += n.vx;
      n.y += n.vy;
      keepInField(n);
    }
    shapeShell(n, p);
    const base = shellRadius(n);
    pushFromRing(n.x, n.y, base, K.pnPush * p);
    const M = Math.max(12, Math.ceil(6.2832 * base));
    let amb = 0;
    let na = 0;
    let torn = 0;
    const front = [];
    for (let k = 0; k < M; k++) {
      const a = ((k + 0.5) / M) * 6.2832;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const q = Math.min(K.pnS - 1, ((a / 6.2832) * K.pnS) | 0);
      const r = n.rs[q];
      const th = n.torn[q];
      const i = cellAt(n.x + c * (r - 1), n.y + sn * (r - 1));
      if (i < 0) {
        continue;
      }
      const t = gas[i] * K.pnSweep * p;
      gas[i] -= t;

      // The torn-off side streams into the hole
      if (th) {
        th.m += t;
        th.feed += t * K.pnFeedF;
        torn++;
        continue;
      }
      vx[i] += c * K.pnPush * p;
      vy[i] += sn * K.pnPush * p;
      const o = cellAt(n.x + c * (r + 0.8), n.y + sn * (r + 0.8));
      if (o >= 0) {
        gas[o] += t;
        front.push(o);
      } else {
        gas[i] += t;
      }
      const f = cellAt(n.x + c * (r + 3), n.y + sn * (r + 3));
      if (f >= 0) {
        amb += gas[f];
        na++;
      }
    }
    if (na && front.length && base > n.rp) {
      const want = K.pnKnotF * (amb / na) * 6.2832 * base * (base - n.rp) * (1 - torn / M);

      // Fresh gas taken in by the intact part of the shell
      let got = 0;
      for (const o of front) {
        const t = Math.min(gas[o] * 0.5, want / front.length);
        gas[o] -= t;
        got += t;
      }
      n.kt += got;
    }
    n.rp = base;
    while (n.kt >= K.pnKnot && world.stars.length < settings.maxStars) {
      let a = Math.random() * 6.2832;
      let tries = 0;
      while (n.torn[Math.min(K.pnS - 1, ((a / 6.2832) * K.pnS) | 0)] && tries++ < 8) {
        a = Math.random() * 6.2832;
      }

      // Gas is squeezed hardest where two shells meet, so most stars form there
      if (n.seam.length && Math.random() < 0.7) {
        a = ((n.seam[(Math.random() * n.seam.length) | 0] + Math.random()) / K.pnS) * 6.2832;
        world.seamBorn++;
      }
      const r = shellRadiusAt(n, a);
      const m = randomStarMass();
      const x = n.x + Math.cos(a) * (r + 0.5);
      const y = n.y + Math.sin(a) * (r + 0.5);
      n.kt -= K.pnKnot;
      world.pnBorn++;
      const g = Math.min(K.pnKnot, m * world.gasPerMass);
      addStar(x, y, m).g = g;

      // The star keeps its share (never more than the clump held), the rest stays as gas
      dropGas(x, y, K.pnKnot - g);
    }
    keep.push(n);
  }
  world.nebulae = keep;
}

/** Is this point on the rim of a nebula? */
export function onNebulaRim(x, y) {
  for (const n of world.nebulae) {
    const dx = shortest(x - n.x, W);
    const dy = shortest(y - n.y, H);
    const d = Math.hypot(dx, dy);
    const r = shellRadiusAt(n, Math.atan2(dy, dx) + 6.2832);
    if (Math.abs(d - r - 0.8) < 2.5) {
      return true;
    }
  }
  return false;
}

/** Move every white dwarf, let it gather gas, and set off the rare supernova. */
export function stepWhiteDwarfs() {
  const keep = [];
  for (const d of world.whiteDwarfs) {
    d.age++;

    // A pair moves together (see pairs.js)
    if (d.pair) {
      keep.push(d);
      continue;
    }
    const u = sampleField(vx, d.x, d.y);
    const v = sampleField(vy, d.x, d.y);
    d.vx = d.vx * 0.99 + u * 0.01;
    d.vy = d.vy * 0.99 + v * 0.01;
    if (settings.wdEat) {
      let eaten = null;
      for (const h of world.holes) {
        if (h.gone) {
          continue;
        }
        const dx = shortest(h.x - d.x, W);
        const dy = shortest(h.y - d.y, H);
        const dd = Math.hypot(dx, dy) || 1e-6;
        if (dd > K.wdReach) {
          continue;
        }
        if (dd < holeRadius(h) + 1) {
          eaten = h;
          break;
        }
        const g = (K.wdG * Math.sqrt(h.m)) / (dd + 6);
        d.vx += (dx / dd) * g;

        // Pulled toward the hole
        d.vy += (dy / dd) * g;
      }

      // Swallowed whole
      if (eaten) {
        eaten.m += d.m;
        eaten.feed += 2;
        world.wdEaten++;
        world.flashes.push({ x: d.x, y: d.y, t: 0, r: 4 });
        continue;
      }
    }
    drift(d);

    // Gathers gas from dense surroundings
    if (settings.wdSN) {
      const i = cellAt(d.x, d.y);
      if (i >= 0 && gas[i] > K.wdAccD) {
        const t = gas[i] * K.wdAcc;
        gas[i] -= t;
        d.m += t;
        d.acc += t;
      }
    }

    // Full: waits its turn
    if (settings.wdSN && d.acc >= K.wdLimit) {
      d.acc = K.wdLimit;
    }
    if (
      settings.wdSN &&
      d.acc >= K.wdLimit &&
      world.tick - world.lastWdSN > K.wdGap &&
      Math.random() < 0.01 * settings.wdChance
    ) {
      // Supernovae stay rare: at most one every few seconds
      supernova(d.x, d.y, d.m);
      continue;
    }
    keep.push(d);
  }
  world.whiteDwarfs = keep;
}
