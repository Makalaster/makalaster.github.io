/**
 * Objects acting on each other: pushes from blasts, beams, jets and ripples, white holes keeping their distance, and
 * the explosions of remnants. Pairs are in pairs.js.
 */
import { K } from '../constants.js';
import { H, W, gas, heat, shortest, shove, splat } from '../grid.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

// ---- Pushing objects ----

/** Width of a square of the lookup grid, in cells. */
const SQUARE = 16;

/** Everything a push can move, sorted into squares: each entry is an object and how light it is. */
let squares = [];
let columns = 0;
let rows = 0;
let sortedAt = -1;

/** Forget the lookup, such as when a new field starts or the grid changes size. */
export function resetEncounters() {
  sortedAt = -1;
}

/** Which square a coordinate falls in, held inside the grid. */
const squareOf = (v, count) => Math.min(count - 1, Math.max(0, (v / SQUARE) | 0));

/**
 * Sort every movable object into squares, so a push only has to look nearby. Lightness runs from 1 for a small star
 * down toward 0 for a heavy hole. Holes that are busy merging or colliding, and paired remnants, are left out.
 */
function sortMovables() {
  sortedAt = world.tick;
  columns = Math.ceil(W / SQUARE);
  rows = Math.ceil(H / SQUARE);
  squares = Array.from({ length: columns * rows }, () => []);
  const add = (o, light) => squares[squareOf(o.y, rows) * columns + squareOf(o.x, columns)].push(o, light);
  for (const s of world.stars) {
    if (!s.pair) {
      add(s, Math.min(1, 1.5 / (0.5 + s.m)));
    }
  }
  for (const d of world.whiteDwarfs) {
    if (!d.pair) {
      add(d, 0.8);
    }
  }
  // Neutron stars are so dense that little moves them; otherwise their beams would keep them from ever meeting
  for (const list of [world.pulsars, world.magnetars]) {
    for (const p of list) {
      if (!p.pair) {
        add(p, 0.08);
      }
    }
  }
  for (const n of world.nebulae) {
    add(n, 0.4);
  }
  for (const b of world.holes) {
    if (!b.gone && !b.into && !b.cw) {
      add(b, 1 / (1 + b.m / K.pushHoleM));
    }
  }
  for (const w of world.whites) {
    if (!w.gone && !w.cb) {
      add(w, 1 / (1 + w.m / K.pushHoleM));
    }
  }
}

/** Call fn(object, lightness, dx, dy) for movable objects within `reach` cells of a point, or a little beyond. */
export function eachMovableNear(x, y, reach, fn) {
  if (sortedAt !== world.tick) {
    sortMovables();
  }
  // One extra cell allows for objects having moved since they were sorted
  const r = reach + 1;
  const visit = (cx, cy) => {
    const c0 = squareOf(cx - r, columns);
    const c1 = squareOf(cx + r, columns);
    const r1 = squareOf(cy + r, rows);
    for (let row = squareOf(cy - r, rows); row <= r1; row++) {
      for (let c = c0; c <= c1; c++) {
        const list = squares[row * columns + c];
        for (let k = 0; k < list.length; k += 2) {
          const dx = list[k].x - cx;
          const dy = list[k].y - cy;
          if (dx <= r && dx >= -r && dy <= r && dy >= -r) {
            fn(list[k], list[k + 1], dx, dy);
          }
        }
      }
    }
  };
  // When wrapping, look again from the far side of any edge within reach
  const xs = [x];
  const ys = [y];
  if (settings.wrap) {
    if (x < r) {
      xs.push(x + W);
    } else if (x > W - r) {
      xs.push(x - W);
    }
    if (y < r) {
      ys.push(y + H);
    } else if (y > H - r) {
      ys.push(y - H);
    }
  }
  for (const cx of xs) {
    for (const cy of ys) {
      visit(cx, cy);
    }
  }
}

/** Add speed to an object. Holes keep it apart from their own drift (see the Hole notes in world.js), so it dies away. */
export function kick(o, ax, ay) {
  if ('ix' in o) {
    o.ix += ax;
    o.iy += ay;
  } else {
    o.vx = (o.vx || 0) + ax;
    o.vy = (o.vy || 0) + ay;
    const v = Math.hypot(o.vx, o.vy);
    if (v > K.pushVmax) {
      o.vx *= K.pushVmax / v;
      o.vy *= K.pushVmax / v;
    }
  }
}

/** A blast throws objects outward; the push fades to nothing at `reach` cells. */
export function pushFromBlast(x, y, reach, strength) {
  if (!settings.pushAll) {
    return;
  }
  eachMovableNear(x, y, reach, (o, light, dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d > reach || d < 0.5) {
      return;
    }
    const a = (strength * light * (1 - d / reach)) / d;
    kick(o, a * dx, a * dy);
  });
}

/** An expanding ring, such as a ripple or a nebula's shell, nudges the objects it is passing. */
export function pushFromRing(x, y, r, strength) {
  if (!settings.pushAll) {
    return;
  }
  eachMovableNear(x, y, r + 1.5, (o, light, dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (Math.abs(d - r) > 1.5 || d < 0.5) {
      return;
    }
    kick(o, (strength * light * dx) / d, (strength * light * dy) / d);
  });
}

/**
 * Twin beams push along whatever they shine on. They leave `source` in direction (c, s) and the opposite one, between
 * `from` and `to` cells out.
 */
export function pushFromBeams(source, c, s, from, to, strength) {
  if (!settings.pushAll) {
    return;
  }
  eachMovableNear(source.x, source.y, to, (o, light, dx, dy) => {
    if (o === source) {
      return;
    }
    const along = dx * c + dy * s;
    const out = Math.abs(along);
    if (out < from || out > to || Math.abs(dy * c - dx * s) > K.beamHalfWidth) {
      return;
    }
    const a = strength * light * Math.sign(along);
    kick(o, a * c, a * s);
  });
}

// ---- White holes ----

/** White holes push each other away, harder the closer they are. The lighter of two moves more. */
export function repelWhiteHoles() {
  const list = world.whites;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const A = list[i];
      const B = list[j];
      const dx = shortest(B.x - A.x, W);
      const dy = shortest(B.y - A.y, H);
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d > K.wwReach || A.cb || B.cb) {
        continue;
      }
      const f = 1 - d / K.wwReach;
      const a = (K.wwPush * Math.sqrt(A.m0 + B.m0) * f * f) / (d + 4) / d;
      const total = A.m + B.m || 1;
      kick(A, (-a * dx * B.m) / total, (-a * dy * B.m) / total);
      kick(B, (a * dx * A.m) / total, (a * dy * A.m) / total);
    }
  }
}

/** A white hole's outflow carries white dwarfs away with it. */
export function pushDwarfsFromWhiteHoles() {
  for (const w of world.whites) {
    for (const d of world.whiteDwarfs) {
      const dx = shortest(d.x - w.x, W);
      const dy = shortest(d.y - w.y, H);
      const r = Math.hypot(dx, dy) || 1e-6;
      if (r < K.wpReach && !d.pair) {
        const a = (K.wdPush * (1 - r / K.wpReach)) / r;
        kick(d, a * dx, a * dy);
      }
    }
  }
}

// ---- Explosions of remnants ----

/** The blast when a neutron star is torn apart, or two of them collide. */
export function kilonova(x, y) {
  world.kilonovas++;
  splat(heat, x, y, K.knR, K.knHeat);
  shove(x, y, K.knR * 2, 0.25);
  pushFromBlast(x, y, K.knR * 2, 0.25);
  world.ripples.push({ x, y, r: 2, amp: K.bmWave * 1.5, max: K.bmWaveR });
  world.flashes.push({ x, y, t: 0, r: 16, big: 1, kn: 1 });
}

/** A white dwarf supernova, returning mass `m` to the gas. */
export function supernova(x, y, m) {
  world.wdSNs++;
  world.lastWdSN = world.tick;
  splat(heat, x, y, K.wdR * 0.5, K.wdHeat);
  splat(gas, x, y, 4, m);
  shove(x, y, K.wdR, 0.35);
  pushFromBlast(x, y, K.wdR, 0.35);
  world.flashes.push({ x, y, t: 0, r: K.wdR, big: 1 });
  world.ripples.push({ x, y, r: 2, amp: K.bmWave, max: K.bmWaveR * 0.8 });
}
