/**
 * White holes: the reverse of a black hole. Nothing can get in; they push gas and stars away and pour out mass until empty.
 */
import { K } from '../constants.js';
import { H, W, cellAt, gas, heat, keepInField, shortest, splat, vx, vy } from '../grid.js';
import { drift } from './black-holes.js';
import { pushDwarfsFromWhiteHoles, repelWhiteHoles } from './encounters.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Radius of a white hole. */
export const whiteHoleRadius = (w) => (K.bhR0 + K.bhRg * Math.sqrt(Math.max(0, w.m))) * 1.15 + 0.6;

/** Pour out mass and push gas away around every white hole. */
export function stepWhiteHoles() {
  const keep = [];
  const vm = K.vmax;
  if (settings.whRepel && world.whites.length > 1) {
    repelWhiteHoles();
  }
  if (settings.pushAll && world.whiteDwarfs.length) {
    pushDwarfsFromWhiteHoles();
  }
  for (const w of world.whites) {
    w.age++;
    w.a += 0.006;
    drift(w);
    if ((w.ix || w.iy) && !w.cb) {
      const slow = Math.min(1, K.bmVmax / Math.hypot(w.ix, w.iy)) * K.bmDrag;
      w.ix *= slow;
      w.iy *= slow;
      w.x += w.ix;
      w.y += w.iy;
      keepInField(w, 1);
    }
    const re = whiteHoleRadius(w);
    const out = Math.min(w.m, (w.m0 / w.life) * settings.whPour * (1 + 0.4 * Math.sin(w.age * 0.07)));

    // Pour speed scales how fast it empties
    w.m -= out;
    if (out > 0) {
      splat(gas, w.x, w.y, re * 1.3, out);
      splat(heat, w.x, w.y, re * 2, out * K.whHeat);
    }
    const R = Math.min(45, K.whReach + re * 3);
    const st = K.whPush * Math.sqrt(w.m0);
    const cx = Math.round(w.x);
    const cy = Math.round(w.y);
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const ox = cx + dx - w.x;
        const oy = cy + dy - w.y;
        const d2 = ox * ox + oy * oy;
        if (d2 > R * R || d2 < 0.01) {
          continue;
        }
        const i = cellAt(cx + dx, cy + dy);
        if (i < 0) {
          continue;
        }
        const d = Math.sqrt(d2);
        const f = 1 - d / R;
        const a = (st * f * f) / (d2 + 4);
        let p = vx[i] + (a * ox) / d;
        let q = vy[i] + (a * oy) / d;
        const sp = p * p + q * q;
        if (sp > vm * vm) {
          const k = vm / Math.sqrt(sp);
          p *= k;
          q *= k;
        }
        vx[i] = p;
        vy[i] = q;
      }
    }
    if (w.m < 0.5 || w.age > (w.life * 1.3) / settings.whPour) {
      if (w.m > 0) {
        splat(gas, w.x, w.y, re * 2, w.m);
      }
      world.flashes.push({ x: w.x, y: w.y, t: 0, r: re * 3, big: 1 });
      continue;
    }
    keep.push(w);
  }
  world.whites = keep;
}

/** Push a star away from the white holes. */
export function whiteHoleActsOnStar(s) {
  for (const w of world.whites) {
    const dx = shortest(s.x - w.x, W);
    const dy = shortest(s.y - w.y, H);
    const d = Math.hypot(dx, dy) || 1e-6;
    const re = whiteHoleRadius(w);
    const R = Math.min(45, K.whReach + re * 3);
    if (d < R) {
      const v = Math.min(0.8, (K.whS * Math.sqrt(w.m0)) / (d + 2) + (d < re * 1.6 ? 0.5 : 0));
      s.x += (dx / d) * v;
      s.y += (dy / d) * v;
    }
  }
}
