/**
 * Eddies: big slow whirls that drift, merge and fade, stirring gas and heat together so colors fold into swirls instead of
 * evening out. They come from a stream function, so they only stir: they never pile gas up or thin it out by themselves.
 */
import { K } from '../constants.js';
import { H, N, W, cellDown, cellLeft, cellRight, cellUp, heat, scratchB } from '../grid.js';
import { advect, limitOutflow } from './gas.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** The same, scaled by the Eddies slider. */
let eddyFlowX = null;
let eddyFlowY = null;
let eddyScale = null;
let builtStrength = -1;

/** The overlapping whirl patterns. */
let eddyModes = null;

/** Stream function the eddies are built from. */
let eddyStream = null;

/** Eddy flow across each cell face. */
export let eddyX = null;
export let eddyY = null;
let eddyGrid = 0;
let eddyWrap = null;
let patternTick = -1e9;

/**
 * Stir the heat with the eddies, writing the result to scratchB. The pattern itself is refreshed every eight
 * ticks.
 */
export function stirHeat() {
  if (!eddyModes || eddyGrid !== W + 'x' + H || eddyWrap !== settings.wrap) {
    eddyGrid = W + 'x' + H;
    eddyWrap = settings.wrap;
    eddyStream = new Float32Array(N);
    eddyX = new Float32Array(N);
    eddyY = new Float32Array(N);
    eddyFlowX = new Float32Array(N);
    eddyFlowY = new Float32Array(N);
    eddyScale = new Float32Array(N);
    builtStrength = -1;
    eddyModes = [];
    for (let m = 0; m < K.edModes; m++) {
      const L = K.edL0 * Math.pow(K.edL1 / K.edL0, m / (K.edModes - 1));
      const a = Math.random() * 6.283;
      let nx = Math.round((W / L) * Math.cos(a));
      const ny = Math.round((H / L) * Math.sin(a));
      if (!nx && !ny) {
        nx = 1;
      }
      const kx = (nx * 6.2832) / W;
      const ky = (ny * 6.2832) / H;
      eddyModes.push({
        kx,
        ky,
        k: Math.hypot(kx, ky),
        ph: Math.random() * 6.283,
        om: (Math.random() < 0.5 ? -1 : 1) * K.edOm * (0.5 + Math.random()),
        pa: Math.random() * 6.283,
        wa: K.edOm * (0.4 + 0.6 * Math.random()),
      });
    }
    patternTick = -1e9;
  }
  if (world.tick - patternTick >= 8 || world.tick < patternTick) {
    patternTick = world.tick;
    builtStrength = -1;
    eddyStream.fill(0);
    const c = new Float32Array(W);
    const q = new Float32Array(W);
    for (const m of eddyModes) {
      const A = (0.6 + 0.4 * Math.sin(m.pa + m.wa * world.tick)) / m.k / Math.sqrt(eddyModes.length);
      for (let x = 0; x < W; x++) {
        c[x] = Math.cos(m.kx * (x + 1));
        q[x] = Math.sin(m.kx * (x + 1));
      }
      for (let y = 0, i = 0; y < H; y++) {
        const p = m.ky * (y + 1) + m.ph + m.om * world.tick;
        const cy = Math.cos(p) * A;
        const sy = Math.sin(p) * A;
        for (let x = 0; x < W; x++, i++) {
          eddyStream[i] += c[x] * cy - q[x] * sy;
        }
      }
    }

    // Die away at closed edges
    if (!settings.wrap) {
      const ed = (d) => (d <= 0 ? 0 : d >= K.edEdge ? 1 : ((d /= K.edEdge), d * d * (3 - 2 * d)));
      for (let y = 0, i = 0; y < H; y++) {
        const ey = ed(Math.min(y + 1, H - 1 - y));
        for (let x = 0; x < W; x++, i++) {
          eddyStream[i] *= ey * ed(Math.min(x + 1, W - 1 - x));
        }
      }
    }
    for (let i = 0; i < N; i++) {
      const x = i % W;
      const y = (i / W) | 0;
      eddyX[i] = eddyStream[i] - (y || settings.wrap ? eddyStream[cellUp[i]] : 0);
      eddyY[i] = -(eddyStream[i] - (x || settings.wrap ? eddyStream[cellLeft[i]] : 0));
    }
  }
  const a = settings.eddy * K.edV;
  if (builtStrength !== a) {
    builtStrength = a;
    for (let i = 0; i < N; i++) {
      eddyFlowX[i] = cellRight[i] === i ? 0 : eddyX[i] * a;
      eddyFlowY[i] = cellDown[i] === i ? 0 : eddyY[i] * a;
    }
    limitOutflow(eddyFlowX, eddyFlowY, eddyScale);
  }
  advect(heat, scratchB, eddyFlowX, eddyFlowY, eddyScale);
}
