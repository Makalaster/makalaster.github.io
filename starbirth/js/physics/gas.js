/**
 * Gas and heat: pressure, gravity, flow, spreading and cooling. These loops touch every cell every tick, so they copy shared
 * values into locals and reach neighbors by direct offsets; only edge cells use the neighbor tables.
 *
 * In those loops: o and e are the first and last cells of a row, i is the current cell, and u and d are the offsets
 * to the rows above and below.
 */
import { K } from '../constants.js';
import {
  N,
  W,
  blur,
  cellDown,
  cellLeft,
  cellRight,
  cellUp,
  floats,
  gas,
  heat,
  heatPressure,
  onGridResize,
  scratchA,
  scratchB,
  smooth,
  smoothGas,
  vx,
  vy,
} from '../grid.js';
import { pullTowardHoles } from './black-holes.js';
import { eddyX, eddyY, stirHeat } from './eddies.js';
import { stretch } from './fields.js';
import { armWave, inwardX, inwardY, pullSize, swirlGas, tangentX, tangentY } from './vortex.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Counts up to 1 for each tick that gravity acts (see Gravity frequency). */
let gravityClock = 0;

/** Flow across each cell's right and bottom faces. */
let flowX;
let flowY;

/** Limits outflow so no cell gives away more than it holds. */
let flowScale;

onGridResize(() => {
  flowX = floats();
  flowY = floats();
  flowScale = floats();
});

/** Work out the flow between neighboring cells from the velocities, plus any eddies. */
function measureFlow() {
  const w = W;
  const n = N;
  const R = cellRight;
  const D = cellDown;
  const u = vx;
  const v = vy;
  const X = flowX;
  const Y = flowY;
  const ed = settings.eddy > 0;
  const a = ed ? settings.eddy * K.edV : 0;
  const ex = eddyX;
  const ey = eddyY;
  const fr = Math.fround;
  for (let o = 0; o < n; o += w) {
    const e = o + w - 1;
    const d = D[o] - o;
    const r = R[e];
    const wall = d === 0;
    if (ed) {
      for (let i = o; i < e; i++) {
        X[i] = fr((u[i] + u[i + 1]) * 0.5) + ex[i] * a;
        Y[i] = wall ? 0 : fr((v[i] + v[i + d]) * 0.5) + ey[i] * a;
      }
      X[e] = r === e ? 0 : fr((u[e] + u[r]) * 0.5) + ex[e] * a;
      Y[e] = wall ? 0 : fr((v[e] + v[e + d]) * 0.5) + ey[e] * a;
    } else {
      for (let i = o; i < e; i++) {
        X[i] = (u[i] + u[i + 1]) * 0.5;
        Y[i] = wall ? 0 : (v[i] + v[i + d]) * 0.5;
      }
      X[e] = r === e ? 0 : (u[e] + u[r]) * 0.5;
      Y[e] = wall ? 0 : (v[e] + v[e + d]) * 0.5;
    }
  }
  limitOutflow(flowX, flowY, flowScale);
}

/** Find how far each cell's outflow must be scaled back so that it never goes negative. */
export function limitOutflow(X, Y, S) {
  const w = W;
  const n = N;
  const L = cellLeft;
  const U = cellUp;
  for (let o = 0; o < n; o += w) {
    const e = o + w;
    const u = U[o] - o;
    for (let i = o, l = L[o]; i < e; l = i++) {
      const x = X[i];
      const y = Y[i];
      let q = (x > 0 ? x : 0) + (y > 0 ? y : 0);
      if (l !== i && X[l] < 0) {
        q -= X[l];
      }
      if (u !== 0 && Y[i + u] < 0) {
        q -= Y[i + u];
      }
      S[i] = q > 1 ? 1 / q : 1;
    }
  }
}

/**
 * Move a field along the flow between cells. Whatever leaves one cell enters the next, so nothing is lost.
 */
export function advect(src, dst, X, Y, S, k = 1) {
  dst.set(src);
  const w = W;
  const n = N;
  const Rn = cellRight;
  const Dn = cellDown;
  for (let o = 0; o < n; o += w) {
    const e = o + w - 1;
    const d = Dn[o] - o;
    for (let i = o; i <= e; i++) {
      let f = X[i] * k;
      const R = i < e ? i + 1 : Rn[e];
      const g = src[i] * 1;
      const si = S[i];
      let q = f > 0 ? f * g * si : f * src[R] * S[R];
      dst[i] -= q;
      dst[R] += q;
      f = Y[i] * k;
      const D = i + d;
      q = f > 0 ? f * g * si : f * src[D] * S[D];
      dst[i] -= q;
      dst[D] += q;
    }
  }
}

/**
 * Push on the gas: gravity, gas and heat pressure, and the center vortex. `vm` is the square of the top speed.
 */
function applyForces(ir, G, PV, PH, dm, vm, VC, SA) {
  const w = W;
  const n = N;
  const L = cellLeft;
  const R = cellRight;
  const U = cellUp;
  const Dn = cellDown;
  const de = smoothGas;
  const p2 = scratchB;
  const h = heatPressure;
  const u = vx;
  const v = vy;
  const gs = gas;
  const gth = K.gth;
  const gw = K.gw;
  const capD = K.capD;
  const ctf = K.ctf;
  const vmax = K.vmax;
  const rx = inwardX;
  const ry = inwardY;
  const tx = tangentX;
  const ty = tangentY;
  const rm = pullSize;
  const sm = armWave;
  for (let o = 0; o < n; o += w) {
    const e = o + w - 1;
    const up = U[o] - o;
    const dn = Dn[o] - o;
    for (let i = o; i <= e; i++) {
      const l = i > o ? i - 1 : L[o];
      const r = i < e ? i + 1 : R[e];
      const a_ = i + up;
      const b_ = i + dn;
      const lu = l + up;
      const ld = l + dn;
      const ru = r + up;
      const rd = r + dn;

      // Isotropic (Sobel-weighted) gradient so swirls don't lock to the grid axes
      const nlu = de[lu];
      const nld = de[ld];
      const nru = de[ru];
      const nrd = de[rd];
      const dDx = (2 * (de[r] - de[l]) + nru - nlu + nrd - nld) * 0.125;
      const dDy = (2 * (de[b_] - de[a_]) + nld - nlu + nrd - nru) * 0.125;
      let gl = 1;

      // Gravity only bites where gas is denser than the background, so flat gas stays calm
      if (gw) {
        gl = (de[i] * ir - gth) / gw;
        gl = gl < 0 ? 0 : gl > 1 ? 1 : gl;
      }
      const Gl = G * gl * ir;
      let cx = 0;
      let cy = 0;
      if (VC) {
        let cf = 1 - gs[i] / capD;

        // The pull fades where gas has already piled up, so the disk grows outward
        if (cf < 0) {
          cf = 0;
        }
        cx = VC * (cf * (rx[i] + ctf * tx[i] * rm[i]) + SA * (sm[r] - sm[l]));
        cy = VC * (cf * (ry[i] + ctf * ty[i] * rm[i]) + SA * (sm[b_] - sm[a_]));
      }
      const fx = cx + Gl * dDx - PV * (p2[r] - p2[l]) * 0.5 - PH * (h[r] - h[l]) * 0.5;
      const fy = cy + Gl * dDy - PV * (p2[b_] - p2[a_]) * 0.5 - PH * (h[b_] - h[a_]) * 0.5;
      let a = (u[i] + fx) * dm;
      let b = (v[i] + fy) * dm;
      const sp = a * a + b * b;
      if (sp > vm) {
        const k = vmax / Math.sqrt(sp);
        a *= k;
        b *= k;
      }
      u[i] = a;
      v[i] = b;
    }
  }
}

/** Hot, expanding gas is not thinned out as it spreads, as in the original, so hot bubbles gain mass. */
function swellGas(lk) {
  const w = W;
  const n = N;
  const L = cellLeft;
  const U = cellUp;
  const X = flowX;
  const Y = flowY;
  const g = gas;
  const h = heat;
  const de = smoothGas;
  const out = scratchA;
  const mx = K.leakMax;
  const sT = K.swT;
  for (let o = 0; o < n; o += w) {
    const e = o + w;
    const u = U[o] - o;
    for (let i = o, l = L[o]; i < e; l = i++) {
      const dv = X[i] - X[l] + Y[i] - Y[i + u];
      if (dv > 0 && g[i] < mx) {
        const T = h[i] / (de[i] + 0.15);
        const k = h[i];
        let q = (lk * dv * (k < 1 ? k : 1) * T) / (T + sT);
        if (q > 0.05) {
          q = 0.05;
        }
        out[i] += g[i] * q;
      }
    }
  }
}

/**
 * Spread gas and heat to their neighbors, and cool the heat. Cooling follows temperature: hot gas radiates
 * strongly, so nothing runs away, while lukewarm gas holds on to its last warmth, so color lingers.
 */
function diffuse(gd, hd, cool, cl) {
  const w = W;
  const n = N;
  const L = cellLeft;
  const R = cellRight;
  const U = cellUp;
  const Dn = cellDown;
  const a = scratchA;
  const b = scratchB;
  const g = gas;
  const h = heat;
  const de = smoothGas;
  const cT = K.coolT;
  const rad = K.rad;
  const rT = K.radT;
  const ins = K.ins;
  for (let o = 0; o < n; o += w) {
    const e = o + w - 1;
    const u = U[o] - o;
    const d = Dn[o] - o;
    for (let i = o; i <= e; i++) {
      const l = i > o ? i - 1 : L[o];
      const r = i < e ? i + 1 : R[e];
      const p = a[i];
      const q = b[i];
      g[i] = p + gd * ((a[l] + a[r] + a[i + u] + a[i + d]) * 0.25 - p);

      // Cooling follows temperature: hot gas radiates strongly, so nothing runs away; lukewarm gas holds on
      // to its last warmth, so color lingers
      const T = q / (de[i] + 0.15);
      let ls = cl * (T / (T + cT)) + (rad * T * T) / (T + rT);
      if (ins) {
        const e_ = 1 - de[i];
        ls = e_ > 0 ? cl * (1 + ins * e_) : cl;
        if (T > rT) {
          ls += rad * (1 - rT / T);
        }
      }
      if (ls > 0.2) {
        ls = 0.2;
      }
      h[i] = (q + hd * ((b[l] + b[r] + b[i + u] + b[i + d]) * 0.25 - q)) * (cool - ls);
    }
  }
}

/** Refresh the smoothed gas that gravity uses, and turn heat into outward pressure. */
export function updateHeatPressure() {
  // A wide blur that changes slowly, so every other tick is enough
  if (world.tick & 1 || world.tick < 4) {
    blur(gas, smoothGas, K.gblur);
  }
  blur(heat, heatPressure, K.hblur);

  // Heat pressure levels off, so a hot pinpoint pushes little and spread-out heat pushes a wide front.
  const hs = K.oHs;
  const g = K.oPG * hs;
  const h = heatPressure;
  const n = N;
  for (let i = 0; i < n; i++) {
    const q = h[i];
    h[i] = q ? g * (1 - Math.exp(-q / hs)) : 0;
  }
}

/**
 * How strongly to scale density up when judging what is "dense". Normally 1. With "Thin gas keeps clumping" on
 * and the field thinned out, density is judged relative to how full the field is.
 */
export function densityScale() {
  return 1 / (settings.thinG ? Math.max(K.thinMin, Math.min(1, world.gasNow / N / K.thinRef)) : 1);
}

/** Update the gas velocity from gravity, pressure, the center vortex and black holes. */
export function pushGas(vortex, ir) {
  {
    const g = gas;
    const o = scratchB;
    const PL = K.PL;

    // Gas pressure climbs steeply with density
    for (let i = 0, n = N; i < n; i++) {
      const q = g[i] * ir;
      o[i] = q * (q + PL);
    }
  }
  blur(scratchB, scratchB, K.pblur);

  // "Gravity frequency" below 1 skips gravity on some ticks and makes it stronger on the rest.
  gravityClock += settings.gfreq;
  const pulls = gravityClock >= 1;
  if (pulls) {
    gravityClock -= 1;
  }

  // A reset field stays calm until it is painted on, a vortex stirs it, or an object appears.
  if (world.untouched && (vortex.on || world.stars.length || world.holes.length || world.whites.length)) {
    world.untouched = false;
  }

  // Big Bang: pressure and gravity fade in smoothly.
  const pressIn = world.bigBang ? smooth(0, K.bbP1, world.tick) : 1;
  const gravIn = world.bigBang ? smooth(K.bbG0, K.bbG1, world.tick) : 1;
  applyForces(
    ir,
    pulls && !world.untouched ? ((settings.gravity * K.G) / settings.gfreq) * gravIn : 0,
    K.PV * pressIn,
    K.PH * pressIn,
    K.damp,
    K.vmax * K.vmax,
    vortex.pull,
    vortex.arm,
  );
  if (world.holes.length) {
    pullTowardHoles();
  }
  blur(vx, vx, 1);
  blur(vy, vy, 1);
}

/** Carry gas (into t1) and heat (into t2) along with the flow. */
export function moveGas(swirling) {
  // Big Bang: space itself stretches, so the fireball fills the field evenly
  if (world.bigBang && world.tick < K.bbHubT) {
    stretch(1 + K.bbE * (1 - world.tick / K.bbHubT));
  }
  if (settings.eddy > 0) {
    stirHeat();
  } else {
    scratchB.set(heat);
  }
  measureFlow();
  advect(gas, scratchA, flowX, flowY, flowScale);

  // Drifting waves: gas carries some of its heat along
  if (K.hadv) {
    heat.set(scratchB);
    advect(heat, scratchB, flowX, flowY, flowScale, K.hadv);
  }
  if (settings.oGas && !settings.conserve) {
    // Levels off as the field fills, so the gas breathes instead of flooding.
    const cap = 1 + K.swCap * settings.swell;
    const room =
      world.baseMass > 0
        ? Math.max(0, Math.min(1, (cap - world.gasNow / world.baseMass) / (cap - 1 || 1)))
        : 1;
    swellGas(settings.swell * room);
  }
  if (swirling) {
    swirlGas(scratchA);
  }
}

/** Spread and cool what moveGas left in t1 and t2, writing the result back to gas and heat. */
export function coolAndSpread() {
  let keepHeat = 1;
  if (world.bigBang) {
    // The fireball cools fast while it expands
    if (world.tick < K.bbCoolT) {
      keepHeat -= K.bbCool * (1 - world.tick / K.bbCoolT);
    }

    // Then small ripples fade in, which gravity grows into a web
    if (world.bangPattern && world.bangPattern.length === N && world.tick > K.bbI0 && world.tick < K.bbI1) {
      const a = K.bbIA * Math.sin((Math.PI * (world.tick - K.bbI0)) / (K.bbI1 - K.bbI0));
      for (let i = 0; i < N; i++) {
        const v = scratchA[i] * (1 + a * world.bangPattern[i]);
        scratchA[i] = v > 0 ? v : 0;
      }
    }
    if (world.tick > K.bbEnd) {
      world.bigBang = false;
      world.bangPattern = null;
    }
  }

  // The square root keeps cooling useful along the whole slider.
  diffuse(
    Math.min(0.9, settings.gasDiss * K.gdS),
    Math.min(1, settings.heatDiss * K.oHS),
    keepHeat,
    K.oCS * Math.sqrt(settings.cooling),
  );
}
