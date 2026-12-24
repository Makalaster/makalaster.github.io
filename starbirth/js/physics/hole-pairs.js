/**
 * What happens when holes meet: black holes merge, and black and white holes annihilate.
 */
import { K } from '../constants.js';
import { H, W, cellAt, heat, keepInField, shortest, splat, vx, vy, wrapXY } from '../grid.js';
import { holeBurst, holeRadius } from './black-holes.js';
import { pushFromRing } from './encounters.js';
import { whiteHoleRadius } from './white-holes.js';
import { world } from '../world.js';

/** Black holes attract each other and spiral in; those that touch start to merge. */
export function stepHolePairs() {
  const n = world.holes.length;
  if (world.whites.length) {
    stepBlackWhite();
  }
  for (let a = 0; a < n; a++) {
    for (let c = a + 1; c < n; c++) {
      const A = world.holes[a];
      const B = world.holes[c];
      if (A.gone || B.gone || A.into || B.into) {
        continue;
      }
      const dx = shortest(B.x - A.x, W);
      const dy = shortest(B.y - A.y, H);
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2) || 1e-6;
      const ra = holeRadius(A);
      const rb = holeRadius(B);
      if (d < (ra + rb) * 1.1 + 3) {
        startMerger(A, B, dx, dy);
        continue;
      }

      // Close in, they shed speed and spiral down instead of flying past
      if (d < K.bmClose) {
        const c = 1 - K.bmCloseDrag * (1 - d / K.bmClose);
        A.ix *= c;
        A.iy *= c;
        B.ix *= c;
        B.iy *= c;
      }
      if (d > K.bmReach) {
        continue;
      }
      const f = 1 - d / K.bmReach;
      const k = (K.bmG * f) / (d + K.bmSoft);
      const ux = dx / d;
      const uy = dy / d;
      const sa = Math.sqrt(A.m);
      const sb = Math.sqrt(B.m);

      // Pull plus a sideways part, so pairs orbit and slowly spiral together
      A.ix += k * sb * (ux - K.bmSpin * uy);
      A.iy += k * sb * (uy + K.bmSpin * ux);
      B.ix -= k * sa * (ux - K.bmSpin * uy);
      B.iy -= k * sa * (uy + K.bmSpin * ux);
    }
  }
  stepMergers();
  if (world.holes.some((b) => b.gone)) {
    world.holes = world.holes.filter((b) => !b.gone);
  }
  moveHoles();
}

/** Move holes by the speed that pulls and pushes have given them, which slowly dies away. */
export function moveHoles() {
  for (const b of world.holes) {
    if (b.into || b.cw || (!b.ix && !b.iy)) {
      continue;
    }
    b.ix *= K.bmDrag;
    b.iy *= K.bmDrag;
    const v = Math.hypot(b.ix, b.iy);
    if (v > K.bmVmax) {
      b.ix *= K.bmVmax / v;
      b.iy *= K.bmVmax / v;
    }
    b.x += b.ix;
    b.y += b.iy;
    keepInField(b, 1);
  }
}

/**
 * Gravity draws a black hole toward a white hole, but the outflow pushes back hard up close. So a small black
 * hole hovers, feeding on the outflow, while one heavy enough to push through collides.
 */
function stepBlackWhite() {
  stepCollisions();
  for (const b of world.holes) {
    if (b.gone || b.cw || b.into) {
      continue;
    }
    for (const w of world.whites) {
      if (w.gone || w.cb) {
        continue;
      }
      const dx = shortest(w.x - b.x, W);
      const dy = shortest(w.y - b.y, H);
      const d = Math.hypot(dx, dy) || 1e-6;
      const rb = holeRadius(b);
      const rw = whiteHoleRadius(w);
      if (d < rb + rw + 2) {
        const wm = Math.max(0, w.m);
        const qw = wm / (b.m + wm || 1);
        b.cw = w;
        w.cb = b;
        b.ct = 0;
        b.cr = d;
        b.cq = qw;
        b.ca = Math.atan2(-dy, -dx);
        b.cmx = b.x + dx * qw;
        b.cmy = b.y + dy * qw;
        b.cs = Math.min(1, Math.sqrt(2 * Math.min(b.m, wm)) / K.csRef);
        b.cdir = (b.ix + b.vx) * dy - (b.iy + b.vy) * dx < 0 ? 1 : -1;
        break;
      }
      if (d > K.bwReach) {
        continue;
      }
      const f = 1 - d / K.bwReach;
      const ux = dx / d;
      const uy = dy / d;
      const sw = Math.sqrt(Math.max(1, w.m0));
      const share = w.m / (w.m + b.m);

      // Pull from afar, shove back up close
      const a = (K.bwG * sw * f) / (d + K.bmSoft) - (K.bwPush * sw * share * f * f) / (d + 2);
      b.ix += a * (ux - K.bmSpin * 0.5 * uy);
      b.iy += a * (uy + K.bmSpin * 0.5 * ux);
      if (d < K.bmClose) {
        const c = 1 - K.bmCloseDrag * 0.5 * (1 - d / K.bmClose);
        b.ix *= c;
        b.iy *= c;
      }
    }
  }
  if (world.whites.some((w) => w.gone)) {
    world.whites = world.whites.filter((w) => !w.gone);
  }
}

/**
 * The lead-in to a collision: the pair circles its center of mass, faster and tighter, while light and heat
 * build up between them.
 */
function stepCollisions() {
  for (const b of world.holes) {
    const w = b.cw;
    if (!w) {
      continue;
    }
    if (b.gone || w.gone) {
      b.cw = null;
      if (w) {
        w.cb = null;
      }
      continue;
    }
    b.ct++;
    const k = b.ct / K.csT;
    b.cr *= K.csShrink;
    b.ca += b.cdir * (K.csW0 + K.csW1 / (b.cr + 1));

    // Each sits on its own side of the center of mass: a giant barely moves
    const c = Math.cos(b.ca) * b.cr;
    const sn = Math.sin(b.ca) * b.cr;
    const q = b.cq ?? 0.5;
    b.x = b.cmx + c * q;
    b.y = b.cmy + sn * q;
    w.x = b.cmx - c * (1 - q);
    w.y = b.cmy - sn * (1 - q);
    b.ix = b.iy = 0;
    w.vx = w.vy = w.ix = w.iy = 0;
    wrapXY(b);
    wrapXY(w);
    splat(heat, b.cmx, b.cmy, 2 + 3 * k, K.csHeat * k * k * (b.cs ?? 1));
    if (b.ct >= K.csT || b.cr < 1) {
      collide(b, w);
    }
  }
}

/**
 * Black meets white like matter meets antimatter: an equal mass vanishes from each, and the bigger one
 * survives with what is left. If too little would be left, both go. The burst is the size of what vanished.
 */
function collide(b, w) {
  b.cw = null;
  w.cb = null;
  const wm = Math.max(0, w.m);
  const a = Math.min(b.m, wm);
  const x = b.cmx ?? b.x + shortest(w.x - b.x, W) * 0.5;
  const y = b.cmy ?? b.y + shortest(w.y - b.y, H) * 0.5;
  world.clashes++;
  let M = 2 * a;
  if (b.m > wm && b.m - a > K.bwKeep * b.m) {
    b.m -= a;
    w.gone = 1;
    b.wt = 0;
    b.wa = Math.random() * 6.283;
    b.wA = 0;

    // The black hole survives, lighter, with a shudder
    b.wB = 0.18;
  } else if (wm > b.m && wm - a > K.bwKeep * wm) {
    w.m -= a;

    // The white hole survives and keeps pouring
    b.gone = 1;
  } else {
    M = b.m + wm;
    b.gone = w.gone = 1;
  }
  const big = Math.min(1, Math.sqrt(M) / K.csRef);
  holeBurst({ x, y, m: M });
  world.ripples.push({
    x,
    y,
    r: 2,
    amp: K.bmWave * 2 * (0.3 + 0.7 * big),
    max: K.bmWaveR * 1.3 * (0.4 + 0.6 * big),
  });
  world.flashes.push({ x, y, t: 0, r: Math.min(30, 4 + Math.sqrt(M) * 0.5 + 6 * big), big: 1 });
}

/** Two holes have touched: start their merger, remembering how fast and from which side they met. */
function startMerger(A, B, dx, dy) {
  const big = A.m >= B.m ? A : B;
  const sm = big === A ? B : A;
  const ox = big === A ? dx : -dx;
  const oy = big === A ? dy : -dy;
  const d = Math.hypot(ox, oy) || 1;

  // Current closing speed
  const close = -((sm.ix + sm.vx - (big.ix + big.vx)) * ox + (sm.iy + sm.vy - (big.iy + big.vy)) * oy) / d;

  // Sideways motion sets the swirl's way and strength
  const tang = ((sm.ix + sm.vx - (big.ix + big.vx)) * -oy + (sm.iy + sm.vy - (big.iy + big.vy)) * ox) / d;
  sm.into = big;
  sm.cv = Math.max(K.cv0, Math.min(K.cvMax, close));
  sm.m0i = sm.m;
  sm.it = 0;
  sm.d0 = d;
  sm.sdir = tang < 0 ? -1 : 1;
  sm.sw = Math.min(1, K.swMin + Math.abs(tang) / K.swV);
  sm.om = 0;
}

/**
 * Pull touching holes together like two drops of mercury: straight in, faster and faster, around their shared
 * center of mass. They become one while still stretched, and the new hole wobbles round.
 */
function stepMergers() {
  for (const sm of world.holes) {
    const big = sm.into;
    if (!big || sm.gone) {
      continue;
    }

    // Its partner died or vanished: carry on alone
    if (big.gone || big.dy > 0) {
      sm.into = null;
      continue;
    }
    sm.it++;
    const ox = shortest(sm.x - big.x, W);
    const oy = shortest(sm.y - big.y, H);
    const d = Math.hypot(ox, oy) || 1e-6;
    const M = big.m + sm.m;

    // The pair sweeps around its center, faster as it closes
    sm.om = sm.sdir * sm.sw * K.swirl * (0.3 + 0.7 * Math.min(1, 1 - d / (sm.d0 || d)));
    const ca = Math.cos(sm.om);
    const sa = Math.sin(sm.om);
    const ux = (ox * ca - oy * sa) / d;
    const uy = (ox * sa + oy * ca) / d;
    sm.cv = Math.min(K.cvMax, sm.cv + K.cAcc);
    const nd = Math.max(0, d - sm.cv);
    const cx = big.x + (ox * sm.m) / M;
    const cy = big.y + (oy * sm.m) / M;
    big.x = cx - (ux * nd * sm.m) / M;
    big.y = cy - (uy * nd * sm.m) / M;
    sm.x = cx + (ux * nd * big.m) / M;
    sm.y = cy + (uy * nd * big.m) / M;
    wrapXY(big);
    wrapXY(sm);
    sm.ix = big.ix;
    sm.iy = big.iy;
    sm.vx = big.vx;
    sm.vy = big.vy;
    const Rn = Math.hypot(big.rd ?? holeRadius(big), sm.rd ?? holeRadius(sm));
    if (nd < K.cEnd * Rn || sm.it > K.isMax) {
      // The new hole starts with exactly the joined blob's stretch, and the collision's momentum carries it
      // on into a wobble
      const ra = big.rd ?? holeRadius(big);
      const rb = sm.rd ?? holeRadius(sm);
      const pa = (sm.m / M) * nd;
      const pb = (big.m / M) * nd;
      const F = (x, y) =>
        (ra * ra) / ((x + pa) ** 2 + y * y + 1e-9) + (rb * rb) / ((x - pb) ** 2 + y * y + 1e-9);
      const edge = (dx, dy) => {
        let lo = 0;
        let hi = ra + rb + nd + 2;
        for (let i = 0; i < 24; i++) {
          const m = (lo + hi) / 2;
          if (F(dx * m, dy * m) >= 1) {
            lo = m;
          } else {
            hi = m;
          }
        }
        return lo;
      };
      const L = edge(1, 0) + edge(-1, 0);
      const Wd = 2 * edge(0, 1);
      const e0 = Math.sqrt(L / Wd) - 1;
      big.wa = Math.atan2(uy, ux);
      big.ws = sm.om * K.swKeep;
      big.wt = 0;
      big.wA = e0;
      const q = Math.min(sm.m, big.m) / Math.max(sm.m, big.m);

      // Evenly matched pairs wobble most; a small hole falling into a big one barely ruffles it
      big.wB = (-K.wKick * Math.min(1, sm.cv / K.cvMax) * 4 * q) / ((1 + q) * (1 + q));
      mergeHoles(big, sm);
    }
  }
}

/**
 * Combine two holes: masses add, a ripple rolls out through the gas, and the merged hole gets a recoil kick.
 */
function mergeHoles(A, B) {
  const big = A.m >= B.m ? A : B;
  const sm = big === A ? B : A;
  const M = A.m + B.m;
  big.x += (shortest(sm.x - big.x, W) * sm.m) / M;
  big.y += (shortest(sm.y - big.y, H) * sm.m) / M;
  wrapXY(big);
  big.ix = (big.ix * big.m + sm.ix * sm.m) / M;
  big.iy = (big.iy * big.m + sm.iy * sm.m) / M;
  big.vx = (big.vx * big.m + sm.vx * sm.m) / M;
  big.vy = (big.vy * big.m + sm.vy * sm.m) / M;
  big.m = M;
  big.feed += sm.feed + 5;
  sm.into = null;

  // Same size as the joined blob, then it settles
  if (big.rd != null && sm.rd != null) {
    big.rd = Math.hypot(big.rd, sm.rd);
  }
  big.age = Math.min(big.age, sm.age);
  big.rogue = big.rogue || sm.rogue;
  sm.gone = 1;
  world.mergers++;

  // Recoil: strongest for near-equal pairs; a hard enough kick turns the merged hole rogue
  const q0 = (B.m0i ?? sm.m) / Math.max(1e-6, M - (B.m0i ?? sm.m));
  const kick = ((K.bmKick * 4 * q0) / ((1 + q0) * (1 + q0))) * (0.4 + 0.6 * Math.random());
  const a = Math.random() * 6.283;
  if (kick > K.rogueV * 0.4) {
    big.kx = (Math.cos(a) * kick) / K.isKickT;
    big.ky = (Math.sin(a) * kick) / K.isKickT;
    big.kt = K.isKickT;
    big.rogue = 1;
  }
  world.ripples.push({
    x: big.x,
    y: big.y,
    r: 2,
    amp: K.bmWave * Math.min(2, Math.sqrt(M) / 6) * (0.5 + Math.min(1, q0)),
    max: K.bmWaveR,
  });
  world.flashes.push({ x: big.x, y: big.y, t: 0, r: Math.min(18, 6 + Math.sqrt(M) * 0.3), big: 1 });
}

/** Ripples nudge gas outward as they pass. */
export function stepRipples() {
  const keep = [];
  for (const w of world.ripples) {
    w.r += K.bmWaveV;
    const fade = 1 - w.r / w.max;
    if (fade <= 0) {
      continue;
    }
    const a = w.amp * fade;
    pushFromRing(w.x, w.y, w.r, a);
    const n = Math.ceil(6.283 * w.r);
    for (let k = 0; k < n; k++) {
      const t = (k / n) * 6.283;
      const c = Math.cos(t);
      const sn = Math.sin(t);
      for (let o = -1; o <= 1; o++) {
        const i = cellAt(w.x + c * (w.r + o), w.y + sn * (w.r + o));
        if (i >= 0) {
          const s = a * (o ? 0.5 : 1) * (1 + 0.5 * Math.sin(t * 2 + w.r * 0.3));
          vx[i] += c * s;
          vy[i] += sn * s;
        }
      }
    }
    keep.push(w);
  }
  world.ripples = keep;
}
