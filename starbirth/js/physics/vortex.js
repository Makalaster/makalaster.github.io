/**
 * The two vortices. The center vortex spins gas around the middle of the field and draws it into spiral arms; star vortices
 * whirl gas around every star, which winds rings and outflows into curls.
 */
import { K } from '../constants.js';
import { H, N, W, cellAt, floats, onGridResize, swirlScratch, swirlX, swirlY } from '../grid.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Whether the swirl arrays hold anything. */
export let swirlActive = false;

/** Settings the current swirl was built for. */
let swirlKey = '';

/** Arm count the center vortex was built for. */
export let armsBuilt = null;

/** Shape of the center vortex: arm strength and phase, inward pull and sideways direction in every cell. */
let armStrength;
let armPhase;
export let armWave;
export let pullSize;
export let tangentX;
export let tangentY;
export let inwardX;
export let inwardY;

onGridResize(() => {
  armStrength = floats();
  armPhase = floats();
  armWave = floats();
  pullSize = floats();
  tangentX = floats();
  tangentY = floats();
  inwardX = floats();
  inwardY = floats();
  armsBuilt = null;
});

/** Spin direction of the center vortex: vortex pressure's sign, positive for clockwise. */
const spinDirection = () => (settings.vortexP < 0 ? -1 : 1);

/** Spin strength: grows with the size of vortex pressure, and 20 gives 1. */
const spinStrength = () => Math.sqrt(Math.abs(settings.vortexP) / 20);

/** The arm pattern split into cosine and sine parts, so turning it is cheap. */
let armCos = null;
let armSin = null;
let armsDirty = true;

/** Precompute the center vortex for the current grid, arm count and spin direction. */
export function buildCenter() {
  armsDirty = true;
  swirlKey = '';
  armsBuilt = settings.arms;
  builtDirection = spinDirection();
  const sg = spinDirection();
  const cx = W / 2;
  const cy = H / 2;
  const rs = K.crs;
  const ro = K.cro;
  const crT = K.crT;
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy) || 1e-6;
      const th = Math.atan2(dy, dx);
      const out = 1 / (1 + (r / ro) ** 4);
      const T = r / (r + K.crc) / (1 + r / crT);
      const F = ((2 * rs * r) / (r * r + rs * rs)) * out;
      armPhase[i] = settings.arms * th - sg * K.pitch * Math.log(r + 1);
      armStrength[i] = out * Math.min(1, r / 12);
      pullSize[i] = F;
      tangentX[i] = (-dy / r) * T * sg;
      tangentY[i] = (dx / r) * T * sg;
      inwardX[i] = (-dx / r) * F;
      inwardY[i] = (-dy / r) * F;
    }
  }
}

/** Precomputed whirl around one star: offsets and sideways weights. */
let whirlKernel = null;

/** Current angle of the arm pattern. */
let armAngle = 0;

/** Spin direction it was built for. */
let builtDirection = null;

/** Add up the whirl around every star. */
function addStarWhirls(strength) {
  const sumX = swirlX;
  const sumY = swirlY;
  const width = W;
  if (!whirlKernel || whirlKernel.R !== K.wR || whirlKernel.r0 !== K.wr0) {
    const R = K.wR;
    const r0 = K.wr0 * K.wr0;
    const kx = [];
    const ky = [];
    const ox = [];
    const oy = [];
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > R * R || !d2) {
          continue;
        }
        const d = Math.sqrt(d2);
        const f = 1 - d / R;
        const k = (f * f) / (d2 + r0);
        ox.push(dx);
        oy.push(dy);
        kx.push(-dy * k);
        ky.push(dx * k);
      }
    }
    whirlKernel = {
      R,
      r0: K.wr0,
      ox: Int16Array.from(ox),
      oy: Int16Array.from(oy),
      kx: Float32Array.from(kx),
      ky: Float32Array.from(ky),
    };
  }
  swirlX.fill(0);
  swirlY.fill(0);
  const { R, ox, oy, kx, ky } = whirlKernel;
  const n = ox.length;
  for (const s of world.stars) {
    const amp = strength * Math.sqrt(s.m);
    const cx = Math.round(s.x);
    const cy = Math.round(s.y);
    if (cx >= R && cy >= R && cx < W - R && cy < H - R) {
      const c = cy * width + cx;
      for (let k = 0; k < n; k++) {
        const i = c + oy[k] * width + ox[k];
        sumX[i] += amp * kx[k];
        sumY[i] += amp * ky[k];
      }
    } else {
      for (let k = 0; k < n; k++) {
        const i = cellAt(cx + ox[k], cy + oy[k]);
        if (i >= 0) {
          sumX[i] += amp * kx[k];
          sumY[i] += amp * ky[k];
        }
      }
    }
  }
}

/** Hold the swirl below one cell per tick. */
function capSwirl() {
  const a = swirlX;
  const b = swirlY;
  for (let i = 0, n = N; i < n; i++) {
    const q = a[i] * a[i] + b[i] * b[i];
    if (q > 0.81) {
      const k = 0.9 / Math.sqrt(q);
      a[i] *= k;
      b[i] *= k;
    }
  }
}

/** Smooth curve through four points (Catmull-Rom), at t between the middle two. */
function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** Reused by swirlGas near the edges. */
const columns = new Int32Array(4);
const rowStarts = new Int32Array(4);

/**
 * Turn a field by the swirl, by tracing each cell back to where its gas came from. The cubic sampling keeps
 * filaments sharp as they wind up, and is held between its neighbors so it never overshoots.
 */
export function swirlGas(f) {
  const w = settings.wrap;
  const nx = W;
  const ny = H;
  const sx = swirlX;
  const sy = swirlY;
  const out = swirlScratch;
  for (let y = 0, i = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++, i++) {
      const ux = sx[i];
      const uy = sy[i];
      if (ux * ux + uy * uy < 1e-6) {
        out[i] = f[i];
        continue;
      }
      let px = x - ux;
      let py = y - uy;
      if (w) {
        px = ((px % nx) + nx) % nx;
        py = ((py % ny) + ny) % ny;
      } else {
        px = px < 0 ? 0 : px > nx - 1 ? nx - 1 : px;
        py = py < 0 ? 0 : py > ny - 1 ? ny - 1 : py;
      }
      const x1 = px | 0;
      const y1 = py | 0;
      const fx = px - x1;
      const fy = py - y1;
      if (x1 > 0 && y1 > 0 && x1 < nx - 2 && y1 < ny - 2) {
        const c = y1 * nx + x1;
        const u = c - nx;
        const d = c + nx;
        const e = d + nx;
        const a1 = f[c];
        const b1 = f[c + 1];
        const a2 = f[d];
        const b2 = f[d + 1];
        let lo = a1 < b1 ? a1 : b1;
        let hi = a1 < b1 ? b1 : a1;
        if (a2 < lo) {
          lo = a2;
        }
        if (b2 < lo) {
          lo = b2;
        }
        if (a2 > hi) {
          hi = a2;
        }
        if (b2 > hi) {
          hi = b2;
        }
        const o = cubic(
          cubic(f[u - 1], f[u], f[u + 1], f[u + 2], fx),
          cubic(f[c - 1], a1, b1, f[c + 2], fx),
          cubic(f[d - 1], a2, b2, f[d + 2], fx),
          cubic(f[e - 1], f[e], f[e + 1], f[e + 2], fx),
          fy,
        );
        out[i] = o < lo ? lo : o > hi ? hi : o;
        continue;
      }
      for (let k = 0; k < 4; k++) {
        const a = x1 - 1 + k;
        const b = y1 - 1 + k;
        columns[k] = w ? (a + nx) % nx : a < 0 ? 0 : a >= nx ? nx - 1 : a;
        rowStarts[k] = (w ? (b + ny) % ny : b < 0 ? 0 : b >= ny ? ny - 1 : b) * nx;
      }
      const r0 = rowStarts[0];
      const r1 = rowStarts[1];
      const r2 = rowStarts[2];
      const r3 = rowStarts[3];
      const c0 = columns[0];
      const c1 = columns[1];
      const c2 = columns[2];
      const c3 = columns[3];
      const a1 = f[r1 + c1];
      const b1 = f[r1 + c2];
      const a2 = f[r2 + c1];
      const b2 = f[r2 + c2];
      const lo = Math.min(a1, b1, a2, b2);
      const hi = Math.max(a1, b1, a2, b2);
      const o = cubic(
        cubic(f[r0 + c0], f[r0 + c1], f[r0 + c2], f[r0 + c3], fx),
        cubic(f[r1 + c0], a1, b1, f[r1 + c3], fx),
        cubic(f[r2 + c0], a2, b2, f[r2 + c3], fx),
        cubic(f[r3 + c0], f[r3 + c1], f[r3 + c2], f[r3 + c3], fx),
        fy,
      );
      out[i] = o < lo ? lo : o > hi ? hi : o;
    }
  }
  f.set(out);
}

/**
 * Work out this tick's swirl from the center and star vortices.
 * Returns {on, pull, arm}: whether any vortex runs, and the center vortex's inward pull and spiral-arm strength.
 */
export function updateVortex() {
  const size = spinStrength();
  const center = settings.vortexG > 0 && settings.vortexP !== 0;
  const perStar = settings.vortexS > 0;
  const on = center || perStar;

  // The square root undoes the slider's squared curve, so strength rises evenly along it.
  const pull = center ? Math.sqrt(settings.vortexG) * K.cg * size : 0;
  if (on) {
    // Rebuild the swirl only when a setting changes, or every third tick while stars are moving it around.
    const key = [settings.vortexG, settings.vortexS, settings.vortexP, settings.arms, N].join('|');
    if (swirlKey !== key || (perStar && world.tick % 3 === 0)) {
      swirlKey = key;
      if (perStar) {
        addStarWhirls(Math.sqrt(settings.vortexS) * K.VGs);
      } else {
        swirlX.fill(0);
        swirlY.fill(0);
      }
      if (center) {
        const a = Math.sqrt(settings.vortexG) * K.ct * size;
        const p = swirlX;
        const q = swirlY;
        const tx = tangentX;
        const ty = tangentY;
        for (let i = 0, n = N; i < n; i++) {
          p[i] += a * tx[i];
          q[i] += a * ty[i];
        }
      }
      capSwirl();
    }
    swirlActive = true;
  } else if (swirlActive) {
    // Switched off: clear the swirl so nothing keeps drifting.
    swirlX.fill(0);
    swirlY.fill(0);
    swirlActive = false;
    swirlKey = '';
  }
  if (pull) {
    turnArms();
  }
  return { on, pull, arm: K.sa * size };
}

/** Turn the center vortex's spiral density wave a little: slowly rotating arms that draw gas toward them. */
function turnArms() {
  if (armsBuilt !== settings.arms || builtDirection !== spinDirection()) {
    buildCenter();
  }
  armAngle += K.cps * spinDirection();
  if (armsDirty) {
    armsDirty = false;
    armCos = new Float32Array(N);
    armSin = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      armCos[i] = armStrength[i] * Math.cos(armPhase[i]);
      armSin[i] = armStrength[i] * Math.sin(armPhase[i]);
    }
  }
  const m = armWave;
  const a = armCos;
  const b = armSin;
  const c = Math.cos(armAngle);
  const q = Math.sin(armAngle);
  for (let i = 0, n = N; i < n; i++) {
    m[i] = a[i] * c + b[i] * q;
  }
}
