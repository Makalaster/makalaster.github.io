/**
 * Repeatable random numbers and noise for building fields.
 */
import { H, N, W, cellDown, cellRight, scratchA } from './grid.js';

/** State of the seeded generator. */
let seed = 1;

/** Repeatable random number from 0 to 1, used to build fields. */
export const seededRandom = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** Start the seeded generator from a new random point. */
export function reseed() {
  seed = (Math.random() * 4294967296) >>> 0;
}

/** Layered noise from 0 to 1: `oct` layers, each half the size of the last, starting at `base` cells. */
export function layeredNoise(oct, base) {
  const out = new Float32Array(N);
  let amp = 1;
  let tot = 0;
  for (let o = 0; o < oct; o++) {
    const cs = Math.max(2, base >> o);
    const gw = Math.ceil(W / cs) + 2;
    const gh = Math.ceil(H / cs) + 2;
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) {
      g[i] = seededRandom();
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const gx = x / cs;
        const gy = y / cs;
        const x0 = gx | 0;
        const y0 = gy | 0;
        let fx = gx - x0;
        let fy = gy - y0;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const a = g[y0 * gw + x0];
        const b = g[y0 * gw + x0 + 1];
        const c = g[(y0 + 1) * gw + x0];
        const d = g[(y0 + 1) * gw + x0 + 1];
        out[y * W + x] += amp * ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy);
      }
    }
    tot += amp;
    amp *= 0.6;
  }
  for (let i = 0; i < N; i++) {
    out[i] /= tot;
  }
  return out;
}

/** Fine cell-to-cell grain. Returns scratchA. */
export function fineGrain() {
  const g = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    g[i] = seededRandom();
  }
  for (let i = 0; i < N; i++) {
    scratchA[i] = (g[i] * 2 + g[cellRight[i]] + g[cellDown[i]]) / 4;
  }
  return scratchA;
}
