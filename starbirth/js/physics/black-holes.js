/**
 * Black holes: they pull in gas and stars, grow as they feed, and finally burst.
 */
import { K } from '../constants.js';
import {
  H,
  N,
  W,
  blast,
  cellAt,
  gas,
  heat,
  sampleField,
  shortest,
  splat,
  takeGas,
  vx,
  vy,
  wrapXY,
} from '../grid.js';
import { pushFromBeams, pushFromBlast } from './encounters.js';
import { settings } from '../settings.js';
import { gasOf, world } from '../world.js';

/** Radius of a black hole; it shrinks as the hole dies. */
export const holeRadius = (b) => (K.bhR0 + K.bhRg * Math.sqrt(b.m)) * (1 - 0.6 * (b.dy || 0));

/** A new black hole. A few are rogues, born moving, that drift across the field eating a trail. */
export const newHole = (x, y, m) => {
  const b = { x, y, m, feed: 0, age: 0, lr: 0.9 + 0.2 * Math.random(), dy: 0, vx: 0, vy: 0, ix: 0, iy: 0 };
  if (Math.random() < settings.rogue) {
    const a = Math.random() * 6.283;
    const v = K.rogueV * (0.7 + 0.6 * Math.random());
    b.vx = Math.cos(a) * v;
    b.vy = Math.sin(a) * v;
    b.rogue = 1;
  }
  return b;
};

/** Move an object by its own velocity; it bounces off closed edges. */
export function drift(o) {
  if (!o.vx && !o.vy) {
    return;
  }
  o.x += o.vx;
  o.y += o.vy;
  if (settings.wrap) {
    wrapXY(o);
  } else {
    if (o.x < 1 || o.x > W - 1) {
      o.vx = -o.vx;
      o.x = Math.min(W - 1, Math.max(1, o.x));
    }
    if (o.y < 1 || o.y > H - 1) {
      o.vy = -o.vy;
      o.y = Math.min(H - 1, Math.max(1, o.y));
    }
  }
}

/** Age at which a hole dies. */
const holeLifespan = (b) =>
  b.doomAt != null ? b.doomAt : settings.bhLife >= 125 ? Infinity : settings.bhLife * 120 * b.lr;

/** A dying hole throws all its mass back out as a hot, fast shell that slams into the gas around it. */
export function holeBurst(b) {
  const e = b.m;
  const R = Math.min(K.bhBurstRmax, 6 + K.bhBurstGrow * Math.sqrt(e));
  splat(gas, b.x, b.y, R * 0.3, e);
  splat(heat, b.x, b.y, R * 0.45, e * K.bhBurstHeat);
  blast(b.x, b.y, R * 1.7, R * R, K.bhBurstPush, 3);
  pushFromBlast(b.x, b.y, R * 1.7, K.bhBurstPush);
  world.flashes.push({ x: b.x, y: b.y, t: 0, r: R * 1.6, big: 1 });
}

/** Age every hole, and end the ones that are starving, bloated or out of time. */
export function ageHoles() {
  const keep = [];
  for (const b of world.holes) {
    b.age++;

    // The wobble after a merger
    if (b.wt != null && ++b.wt > K.wTau * 5) {
      b.wt = null;
    }

    // A merger's recoil builds up over a moment
    if (b.kt > 0) {
      b.kt--;
      b.vx += b.kx;
      b.vy += b.ky;
    }

    // And its wobbling shape keeps turning a little
    if (b.ws) {
      b.wa += b.ws;
      b.ws *= K.swDecay;
      if (Math.abs(b.ws) < 1e-4) {
        b.ws = 0;
      }
    }
    drift(b);

    // A hole that has swallowed nearly everything can't last: it starts dying at once, even if set to live
    // forever
    if (b.doomAt == null && b.m >= K.bhGlut * world.totalMass && holeLifespan(b) - b.age > K.bhWarn) {
      b.doomAt = b.age + K.bhWarn;
    }

    // Starving: every half second a hole checks how much gas lies within its reach, discounted by its speed
    // (a fast hole can't feed); if that stays scarce for a few seconds, it starts dying
    if (b.doomAt == null && b.age % 60 === 0 && b.age >= K.bhStarveGrace) {
      let g = 0;
      let n = 0;
      const R = K.bhReach;
      for (let k = 0; k < 24; k++) {
        const a = k * 0.2618;
        const r = R * (0.35 + (0.65 * ((k * 7) % 24)) / 23);
        g += sampleField(gas, b.x + Math.cos(a) * r, b.y + Math.sin(a) * r);
        n++;
      }
      const v = Math.hypot((b.vx || 0) + (b.ix || 0), (b.vy || 0) + (b.iy || 0));
      const food = (g / n) * Math.max(0, 1 - v / K.bhVcrit);
      const mean = Math.max(1e-6, world.totalMass / N);
      b.food = food / mean;
      b.hungry = food < K.bhStarve * mean ? (b.hungry || 0) + 60 : 0;
      if (b.hungry >= K.bhStarveT && holeLifespan(b) - b.age > K.bhWarn) {
        b.doomAt = b.age + K.bhWarn;
      }
    }
    const L = holeLifespan(b);
    const left = L - b.age;
    b.dy = left < K.bhWarn ? Math.min(1, 1 - left / K.bhWarn) : 0;

    // At the end of its life a black hole either bursts or, by chance, turns into a white hole
    if (b.age >= L) {
      if (settings.whites && Math.random() < settings.whChance) {
        world.whites.push({
          x: b.x,
          y: b.y,
          m: b.m,
          m0: b.m,
          vx: b.vx,
          vy: b.vy,
          ix: 0,
          iy: 0,
          age: 0,
          a: Math.random() * 6.283,
          life: K.whLife * (0.9 + 0.2 * Math.random()) * (1 + Math.sqrt(b.m) / 40),
        });
        world.flashes.push({ x: b.x, y: b.y, t: 0, r: 8 + Math.sqrt(b.m) * 0.4, big: 1 });
      } else {
        holeBurst(b);
      }
      continue;
    }
    keep.push(b);
  }
  world.holes = keep;
}

/** Heat and push gas along the twin beams of holes that are feeding hard. */
export function stepQuasars() {
  for (const b of world.holes) {
    if (b.qa == null) {
      b.qa = Math.random() * 6.283;
    }
    b.qa += 0.0015;
    const on = Math.max(0, Math.min(1, (b.feed - settings.qFeed) / settings.qFeed));
    b.q = on;

    // Only while feeding hard
    if (!on) {
      continue;
    }
    pushFromBeams(b, Math.cos(b.qa), Math.sin(b.qa), holeRadius(b) + 2, K.qL, K.qPush * on);
    for (let side = 0; side < 2; side++) {
      const a = b.qa + side * Math.PI;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      for (let r = holeRadius(b) + 2; r <= K.qL; r += 1.5) {
        const i = cellAt(b.x + c * r, b.y + sn * r);
        if (i >= 0) {
          vx[i] += c * K.qPush * on;
          vy[i] += sn * K.qPush * on;
          heat[i] += K.qHeat * on * (1 - (0.6 * r) / K.qL);
        }
      }
    }
  }
}

/** Sometimes collapse the densest knot of gas into a new hole. */
export function spawnHole() {
  if (world.holes.length >= K.bhMax || world.tick % K.bhEvery) {
    return;
  }
  let best = -1;
  let bg = 0;
  for (let k = 0; k < K.bhTries; k++) {
    const i = (Math.random() * N) | 0;
    if (gas[i] > bg) {
      bg = gas[i];
      best = i;
    }
  }
  if (bg < K.bhDense || Math.random() > settings.bhChance * K.bhSpScale) {
    return;
  }
  const x = (best % W) + 0.5;
  const y = ((best / W) | 0) + 0.5;
  for (const b of world.holes) {
    if (Math.hypot(shortest(b.x - x, W), shortest(b.y - y, H)) < K.bhGap) {
      return;
    }
  }
  const m = takeGas(Math.round(x), Math.round(y), 3, K.bhM0);
  if (m > 1) {
    world.holes.push(newHole(x, y, m));
  }
}

/** Pull gas toward every hole, with a sideways part that makes it spiral in. */
export function pullTowardHoles() {
  const vm = K.vmax;
  const u = vx;
  const v = vy;
  const w = W;
  const hh = H;
  const wr = settings.wrap;
  const soft = K.bhSoft;
  const spin = K.bhSpin;
  for (const b of world.holes) {
    const re = holeRadius(b);
    const R = Math.min(60, K.bhReach + re * 3);
    const st = K.bhG * Math.sqrt(b.m);
    const cx = Math.round(b.x);
    const cy = Math.round(b.y);
    for (let dy = -R; dy <= R; dy++) {
      let Y = Math.round(cy + dy);
      if (Y < 0 || Y >= hh) {
        if (!wr) {
          continue;
        }
        Y = ((Y % hh) + hh) % hh;
      }
      for (let dx = -R; dx <= R; dx++) {
        const ox = cx + dx - b.x;
        const oy = cy + dy - b.y;
        const d2 = ox * ox + oy * oy;
        if (d2 > R * R || d2 < 0.01) {
          continue;
        }
        let X = Math.round(cx + dx);
        if (X < 0 || X >= w) {
          if (!wr) {
            continue;
          }
          X = ((X % w) + w) % w;
        }
        const i = Y * w + X;
        const d = Math.sqrt(d2);
        const f = 1 - d / R;
        const a = (st * f * f) / (d2 + soft);
        const ux = -ox / d;
        const uy = -oy / d;
        let p = u[i] + a * (ux - spin * uy);
        let q = v[i] + a * (uy + spin * ux);
        const sp = p * p + q * q;
        if (sp > vm * vm) {
          const k = vm / Math.sqrt(sp);
          p *= k;
          q *= k;
        }
        u[i] = p;
        v[i] = q;
      }
    }
  }
}

/** Swallow the gas inside each hole's edge and heat what is falling in. */
export function feedHoles() {
  for (const b of world.holes) {
    // Dying holes stop feeding
    if (b.dy > 0) {
      b.feed *= 0.95;
      continue;
    }
    const re = holeRadius(b);
    const R = Math.ceil(re);
    const cx = Math.round(b.x);
    const cy = Math.round(b.y);
    let took = 0;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const ox = cx + dx - b.x;
        const oy = cy + dy - b.y;
        if (ox * ox + oy * oy > re * re) {
          continue;
        }
        const i = cellAt(cx + dx, cy + dy);
        if (i < 0) {
          continue;
        }
        const t = gas[i] * K.bhEat;
        gas[i] -= t;
        took += t;
        heat[i] *= 1 - K.bhEat;
      }
    }
    b.m += took;
    b.feed = b.feed * 0.97 + took;
    if (took > 0) {
      splat(heat, b.x, b.y, re * 1.8, took * K.bhHeat);
    }
  }
}

/** Pull a star toward the holes. Returns true if one swallowed it. */
export function holeActsOnStar(s) {
  for (const b of world.holes) {
    const dx = shortest(b.x - s.x, W);
    const dy = shortest(b.y - s.y, H);
    const d = Math.hypot(dx, dy) || 1e-6;
    const re = holeRadius(b);
    if (d < re) {
      const g = gasOf(s);
      b.m += g;
      b.feed += g * 4;
      return true;
    }
    const R = Math.min(60, K.bhReach + re * 3);
    if (d < R) {
      const v = Math.min(0.6, (K.bhS * Math.sqrt(b.m)) / (d + 2));
      s.x += (dx / d - (K.bhSpin * dy) / d) * v * 0.6;
      s.y += (dy / d + (K.bhSpin * dx) / d) * v * 0.6;
    }
  }
  return false;
}

/** Start the dying sequence of a black hole on or near a point. Returns whether there was one. */
export function collapseAt(x, y) {
  let best = null;
  let bd = 1e9;
  for (const b of world.holes) {
    const d = Math.hypot(shortest(b.x - x, W), shortest(b.y - y, H));
    const reach = Math.max(4, holeRadius(b) * 2.5);
    if (d < reach && d < bd) {
      bd = d;
      best = b;
    }
  }
  if (!best) {
    return false;
  }
  if (best.doomAt == null && !(best.dy > 0)) {
    best.doomAt = best.age + K.bhWarn;
  }
  return true;
}
