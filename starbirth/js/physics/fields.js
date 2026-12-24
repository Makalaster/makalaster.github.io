/**
 * Starting fields, and moving the simulation onto a different grid size.
 */
import { GAS_MEAN } from '../config.js';
import { K } from '../constants.js';
import { H, N, W, blur, gas, heat, sampleField, scratchA, scratchB, setGridSize, vx, vy } from '../grid.js';
import { addStar, randomStarMass } from './stars.js';
import { buildCenter } from './vortex.js';
import { fineGrain, layeredNoise, reseed, seededRandom } from '../random.js';
import { resetEncounters } from './encounters.js';
import { resetPairs } from './pairs.js';
import { recountMass, resetWorld, world } from '../world.js';

/** Empty the field and forget every object and counter. */
function clearAll() {
  gas.fill(0);
  heat.fill(0);
  vx.fill(0);
  vy.fill(0);
  resetWorld();
}

/** Scale the gas to a given average. */
function setMeanGas(mean) {
  let g = 0;
  for (let i = 0; i < N; i++) {
    g += gas[i];
  }
  const k = (mean * N) / (g || 1);
  for (let i = 0; i < N; i++) {
    gas[i] *= k;
  }
}

/** The starting fields, by name. */
const generators = {
  flat() {
    gas.fill(GAS_MEAN);
  },
  neb() {
    const a = layeredNoise(4, 64);
    const f = fineGrain();
    for (let i = 0; i < N; i++) {
      gas[i] = Math.max(0, 1 + 1.5 * (a[i] - 0.5) + 0.9 * (f[i] - 0.5));
    }
    setMeanGas(GAS_MEAN);
  },
  star() {
    generators.neb();
    for (let i = 0; i < N; i++) {
      gas[i] *= 0.7;
    }
    for (let k = 0; k < 400; k++) {
      const s = addStar(seededRandom() * W, seededRandom() * H, randomStarMass());
      s.age = seededRandom() * s.life * 0.9;
    }
  },
  bang() {
    // The field starts as a small, lumpy, white-hot fireball; space then stretches it out (see step)
    const cx = W / 2;
    const cy = H / 2;
    const n = 4 + Math.floor(seededRandom() * 4);
    const bl = [];

    // Several off-center hot lumps of random size, weight and heat, so every Big Bang comes out lopsided
    for (let k = 0; k < n; k++) {
      const a = seededRandom() * 6.283;
      const r = seededRandom() * K.bbSpread;
      bl.push([
        cx + Math.cos(a) * r,
        cy + Math.sin(a) * r,
        3 + seededRandom() * 4,
        0.4 + seededRandom() * 1.2,
        0.5 + seededRandom(),
      ]);
    }
    const fine = layeredNoise(3, 8);
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i++) {
        let g = 0;
        let h = 0;
        for (const [bx, by, sg, wt, ht] of bl) {
          const d2 = (x + 0.5 - bx) ** 2 + (y + 0.5 - by) ** 2;
          const e = wt * Math.exp(-d2 / (2 * sg * sg));
          g += e;
          h += e * ht;
        }
        g *= 0.8 + 0.4 * fine[i];
        gas[i] = g;
        scratchB[i] = g > 1e-9 ? h / g : 1;
      }
    }
    setMeanGas(GAS_MEAN);
    for (let i = 0; i < N; i++) {
      heat[i] = gas[i] * K.bbT * scratchB[i];
    }

    // A veined, web-like seed pattern (ridged noise at two scales), worked into the gas gradually as it cools
    const a = layeredNoise(5, 56);
    const b = layeredNoise(4, 22);
    const rg = (v) => {
      const r = 1 - Math.abs(2 * v - 1);
      return r * r * r;
    };
    world.bangPattern = new Float32Array(N);
    let m = 0;
    let q = 0;
    for (let i = 0; i < N; i++) {
      world.bangPattern[i] = 0.65 * rg(a[i]) + 0.35 * rg(b[i]);
      m += world.bangPattern[i];
    }
    m /= N;
    for (let i = 0; i < N; i++) {
      world.bangPattern[i] -= m;
      q += world.bangPattern[i] * world.bangPattern[i];
    }
    q = Math.sqrt(q / N) || 1;
    for (let i = 0; i < N; i++) {
      world.bangPattern[i] /= q;
    }
  },
  bar() {
    const n = layeredNoise(4, 48);
    const f = fineGrain();
    const cx = W / 2;
    const cy = H / 2;
    const a = 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const u = dx * ca + dy * sa;
        const v = -dx * sa + dy * ca;
        const i = y * W + x;
        gas[i] =
          (Math.exp(-((u / (W * 0.33)) ** 2 + (v / (H * 0.08)) ** 2) * 1.6) * 1.3 + 0.12) *
          (0.6 + 0.8 * n[i]) *
          (0.8 + 0.4 * f[i]);
        vx[i] = -dy * 0.01;
        vy[i] = dx * 0.01;
      }
    }
    setMeanGas(GAS_MEAN);
  },
};

/** Stretch space outward from the center by a factor, keeping the total gas the same. */
export function stretch(f) {
  const cx = W / 2;
  const cy = H / 2;
  let g0 = 0;
  let g1 = 0;
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const px = cx + (x + 0.5 - cx) / f - 0.5;
      const py = cy + (y + 0.5 - cy) / f - 0.5;
      if (px < 0 || py < 0 || px > W - 1 || py > H - 1) {
        scratchA[i] = 0;
        scratchB[i] = 0;
      } else {
        scratchA[i] = sampleField(gas, px, py);
        scratchB[i] = sampleField(heat, px, py);
      }
      g0 += gas[i];
      g1 += scratchA[i];
    }
  }
  const k = g1 > 0 ? g0 / g1 : 1;
  for (let i = 0; i < N; i++) {
    gas[i] = scratchA[i] * k;
    heat[i] = scratchB[i] * k;
  }
}

/** Start a new field by name (see generators). */
export function generate(g) {
  world.bigBang = g === 'bang';
  world.untouched = g === 'flat';
  reseed();
  resetEncounters();
  resetPairs();
  clearAll();
  generators[g]();
  recountMass();
  world.baseMass = world.totalMass;
  world.gasNow = world.totalMass;
  world.pendingBurn = 0;
}

/**
 * Move the simulation onto a new grid size, keeping the old field centered. New area continues the existing
 * gas, tiled; shrinking crops the edges.
 */
export function regrid(nw, nh) {
  if (nw === W && nh === H) {
    return;
  }
  resetEncounters();
  resetPairs();
  const ow = W;
  const oh = H;
  const og = gas;
  const oht = heat;
  const ovx = vx;
  const ovy = vy;
  setGridSize(nw, nh);
  const ox = Math.floor((W - ow) / 2);
  const oy = Math.floor((H - oh) / 2);
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const sx = x - ox;
      const sy = y - oy;
      const inside = sx >= 0 && sy >= 0 && sx < ow && sy < oh;
      const j = (((sy % oh) + oh) % oh) * ow + (((sx % ow) + ow) % ow);
      gas[i] = og[j];
      heat[i] = inside ? oht[j] : 0;
      if (inside) {
        vx[i] = ovx[j];
        vy[i] = ovy[j];
      }
    }
  }

  // Soften seams where the copied gas meets
  blur(gas, gas, 1);
  const sh = (o) => {
    o.x += ox;
    o.y += oy;
    return o.x >= 0 && o.y >= 0 && o.x < W && o.y < H;
  };
  world.stars = world.stars.filter(sh);
  world.holes = world.holes.filter(sh);
  world.flashes = world.flashes.filter(sh);
  world.whites = world.whites.filter(sh);
  world.pulsars = world.pulsars.filter(sh);
  world.ripples = world.ripples.filter(sh);
  world.magnetars = world.magnetars.filter(sh);
  world.nebulae = world.nebulae.filter(sh);
  world.whiteDwarfs = world.whiteDwarfs.filter(sh);
  world.jets = world.jets.filter((o) => world.stars.includes(o.s));
  buildCenter();
  recountMass();
}
