/**
 * The grid: its size, the fields stored on it, and helpers for reading and changing them.
 */
import { settings } from './settings.js';

/** Grid width, in cells. 200 normally; full screen matches the screen's shape. */
export let W = 200;

/** Grid height, in cells. */
export let H = 200;

/** Number of cells. */
export let N = W * H;

/** Gas in each cell. */
export let gas;

/** Heat in each cell. */
export let heat;

/** Gas velocity, in cells per tick. */
export let vx;
export let vy;

/** Smoothed gas, which is what gravity acts on. */
export let smoothGas;

/** Outward pressure from heat. */
export let heatPressure;

/** Swirl from the vortices, in cells per tick. */
export let swirlX;
export let swirlY;

/** Scratch space for swirling. */
export let swirlScratch;

/** Scratch arrays, shared by the steps of a tick. */
export let scratchA;
export let scratchB;

/** For each cell, the index of its neighbor on each side, taking wrapping into account. */
export let cellLeft;
export let cellRight;
export let cellUp;
export let cellDown;
const resizers = [];

/** Register a function that allocates grid-sized arrays. It runs now, and again whenever the grid changes size. */
export function onGridResize(allocate) {
  resizers.push(allocate);
  allocate();
}

/** Change the grid's size. Every array starts out empty again; see regrid for keeping what was on the field. */
export function setGridSize(w, h) {
  W = w;
  H = h;
  N = w * h;
  for (const allocate of resizers) {
    allocate();
  }
}

/** A new array with one 32-bit float per grid cell. */
export const floats = () => new Float32Array(N);

onGridResize(() => {
  gas = floats();
  heat = floats();
  vx = floats();
  vy = floats();
  smoothGas = floats();
  heatPressure = floats();
  swirlX = floats();
  swirlY = floats();
  swirlScratch = floats();
  scratchA = floats();
  scratchB = floats();
  cellLeft = new Int32Array(N);
  cellRight = new Int32Array(N);
  cellUp = new Int32Array(N);
  cellDown = new Int32Array(N);
  buildNeighbors();
});

/** Rebuild the neighbor tables; needed when the grid or the wrap setting changes. */
export function buildNeighbors() {
  const w = settings.wrap;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      cellLeft[i] = y * W + (x > 0 ? x - 1 : w ? W - 1 : 0);
      cellRight[i] = y * W + (x < W - 1 ? x + 1 : w ? 0 : W - 1);
      cellUp[i] = (y > 0 ? y - 1 : w ? H - 1 : 0) * W + x;
      cellDown[i] = (y < H - 1 ? y + 1 : w ? 0 : H - 1) * W + x;
    }
  }
}

/** Value of a field between cells, blended from the four nearest. */
export function sampleField(f, px, py) {
  if (settings.wrap) {
    px = ((px % W) + W) % W;
    py = ((py % H) + H) % H;
  } else {
    px = px < 0 ? 0 : px > W - 1.001 ? W - 1.001 : px;
    py = py < 0 ? 0 : py > H - 1.001 ? H - 1.001 : py;
  }
  const x0 = px | 0;
  const y0 = py | 0;
  const fx = px - x0;
  const fy = py - y0;
  const x1 = x0 + 1 >= W ? (settings.wrap ? 0 : W - 1) : x0 + 1;
  const y1 = y0 + 1 >= H ? (settings.wrap ? 0 : H - 1) : y0 + 1;
  const a = f[y0 * W + x0];
  const b = f[y0 * W + x1];
  const c = f[y1 * W + x0];
  const d = f[y1 * W + x1];
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

/**
 * Index of the cell at a position, or -1 if it is off the field. Whole-number math, since this runs very
 * often.
 */
export function cellAt(x, y) {
  x = Math.round(x) | 0;
  y = Math.round(y) | 0;
  if (settings.wrap) {
    if (x < 0 || x >= W) {
      x %= W;
      if (x < 0) {
        x += W;
      }
    }
    if (y < 0 || y >= H) {
      y %= H;
      if (y < 0) {
        y += H;
      }
    }
  } else if (x < 0 || y < 0 || x >= W || y >= H) {
    return -1;
  }
  return y * W + x;
}

/** Brush shapes already worked out, by radius. */
const brushes = new Map();

/** A soft round brush: cell offsets and weights for a radius. */
function getBrush(r) {
  let b = brushes.get(r);
  if (b) {
    return b;
  }
  const R = Math.ceil(r * 2);
  const dx = [];
  const dy = [];
  const w = [];
  let sum = 0;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const d2 = x * x + y * y;
      if (d2 > R * R) {
        continue;
      }
      const q = Math.exp(-d2 / (r * r));
      dx.push(x);
      dy.push(y);
      w.push(q);
      sum += q;
    }
  }
  b = { R, dx: Int32Array.from(dx), dy: Int32Array.from(dy), w: Float64Array.from(w), sum };
  if (brushes.size > 60) {
    brushes.clear();
  }
  brushes.set(r, b);
  return b;
}

/** Add an amount to a field, spread softly around a point. */
export function splat(f, cx, cy, r, amt) {
  const b = getBrush(r);
  const { R, dx, dy, w } = b;
  const n = w.length;
  const X = Math.round(cx);
  const Y = Math.round(cy);
  if (X >= R && Y >= R && X < W - R && Y < H - R) {
    const c = Y * W + X;
    const W1 = W;
    const sum = b.sum;
    for (let k = 0; k < n; k++) {
      f[c + dy[k] * W1 + dx[k]] += (amt * w[k]) / sum;
    }
    return;
  }
  let sum = 0;
  for (let k = 0; k < n; k++) {
    if (cellAt(X + dx[k], Y + dy[k]) >= 0) {
      sum += w[k];
    }
  }
  if (!sum) {
    return;
  }
  for (let k = 0; k < n; k++) {
    const i = cellAt(X + dx[k], Y + dy[k]);
    if (i >= 0) {
      f[i] += (amt * w[k]) / sum;
    }
  }
}

/** Call fn(cell, dx, dy) for every on-field cell within r cells of a point. */
function eachInDisk(cx, cy, r, fn) {
  const R = Math.ceil(r);
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > r * r) {
        continue;
      }
      const i = cellAt(cx + dx, cy + dy);
      if (i >= 0) {
        fn(i, dx, dy);
      }
    }
  }
}

/** Take up to `need` gas from a disk, but never more than the share `cap` of what is there. Returns the amount taken. */
export function takeGas(cx, cy, r, need, cap = 1) {
  let there = 0;
  const cells = [];
  eachInDisk(cx, cy, r, (i) => {
    cells.push(i);
    there += gas[i];
  });
  if (there <= 0) {
    return 0;
  }
  const f = Math.min(cap, need / there);
  for (const i of cells) {
    gas[i] *= 1 - f;
  }
  return there * f;
}

/** How a small drop of gas is shared between a cell and its four neighbors: [dx, dy, share]. */
const DROP = [
  [0, 0, 0.6],
  [1, 0, 0.1],
  [-1, 0, 0.1],
  [0, 1, 0.1],
  [0, -1, 0.1],
];

/** Put down a small drop of gas. Positions past a closed edge are pulled back in, so no gas is lost. */
export function dropGas(x, y, amt) {
  if (!(amt > 0)) {
    return;
  }
  if (!settings.wrap) {
    x = Math.min(W - 1, Math.max(0, x));
    y = Math.min(H - 1, Math.max(0, y));
  }
  for (const [dx, dy, share] of DROP) {
    const i = cellAt(x + dx, y + dy);
    if (i >= 0) {
      gas[i] += amt * share;
    }
  }
}

/** Kick gas straight outward from a point; the kick fades to nothing at r cells. */
export function shove(x, y, r, strength) {
  eachInDisk(x, y, r, (i, dx, dy) => {
    const d2 = dx * dx + dy * dy;
    if (d2 < 1) {
      return;
    }
    const d = Math.sqrt(d2);
    const f = strength * (1 - d / r);
    vx[i] += (f * dx) / d;
    vy[i] += (f * dy) / d;
  });
}

/**
 * An explosion's push: strongest a little way out from the center, then fading like a bell curve.
 * `spread` is the square of its width, and `core` the radius inside which the push eases off to nothing.
 */
export function blast(x, y, reach, spread, strength, core) {
  const R = Math.ceil(reach);
  const cx = Math.round(x);
  const cy = Math.round(y);
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const ox = cx + dx - x;
      const oy = cy + dy - y;
      const d2 = ox * ox + oy * oy;
      if (d2 < 0.25 || d2 > R * R) {
        continue;
      }
      const i = cellAt(cx + dx, cy + dy);
      if (i < 0) {
        continue;
      }
      const d = Math.sqrt(d2);
      const push = (strength * Math.exp(-d2 / spread) * Math.min(1, d / core)) / d;
      vx[i] += ox * push;
      vy[i] += oy * push;
    }
  }
}

/** Carry a position across the edge when wrapping. */
export function wrapXY(o) {
  if (settings.wrap) {
    o.x = ((o.x % W) + W) % W;
    o.y = ((o.y % H) + H) % H;
  }
}

/** Keep a position on the field: carried across the edge when wrapping, held `margin` cells inside it otherwise. */
export function keepInField(o, margin = 0) {
  if (settings.wrap) {
    wrapXY(o);
  } else {
    o.x = Math.min(W - 1, Math.max(margin, o.x));
    o.y = Math.min(H - 1, Math.max(margin, o.y));
  }
}

/** Ease from 0 to 1 as t goes from a to b. */
export const smooth = (a, b, t) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/** Smooth a field by averaging each cell with its neighbors, `passes` times. Uses scratchA. */
export function blur(src, dst, passes) {
  const w = W;
  const n = N;
  const b = scratchA;
  const L = cellLeft;
  const R = cellRight;
  const U = cellUp;
  const D = cellDown;
  let a = src;
  for (let p = 0; p < passes; p++) {
    const s = a;
    for (let o = 0; o < n; o += w) {
      const e = o + w - 1;
      b[o] = (s[L[o]] + 2 * s[o] + s[o + 1]) * 0.25;
      for (let i = o + 1; i < e; i++) {
        b[i] = (s[i - 1] + 2 * s[i] + s[i + 1]) * 0.25;
      }
      b[e] = (s[e - 1] + 2 * s[e] + s[R[e]]) * 0.25;
    }
    for (let o = 0; o < n; o += w) {
      const e = o + w;
      const u = U[o] - o;
      const d = D[o] - o;
      for (let i = o; i < e; i++) {
        dst[i] = (b[i + u] + 2 * b[i] + b[i + d]) * 0.25;
      }
    }
    a = dst;
  }
}

/** Sum of an array. */
export function sumOf(f) {
  let q = 0;
  for (let i = 0, n = f.length; i < n; i++) {
    q += f[i];
  }
  return q;
}

/** Multiply a whole array by a number. */
export function scaleBy(f, k) {
  for (let i = 0, n = f.length; i < n; i++) {
    f[i] *= k;
  }
}

/** Shortest offset between two positions along an axis of length L, going across the edge when wrapping. */
export const shortest = (d, L) => (settings.wrap ? d - L * Math.round(d / L) : d);
