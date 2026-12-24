/**
 * Neutron stars left by some novas: pulsars with sweeping beams, and magnetars with sudden flares.
 */
import { K } from '../constants.js';
import { H, W, cellAt, heat, shortest, splat, vx, vy } from '../grid.js';
import { drift, holeRadius } from './black-holes.js';
import { kilonova, pushFromBeams, pushFromBlast } from './encounters.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Turn every pulsar and heat the gas its beams sweep over. */
export function stepPulsars() {
  const keep = [];
  const L = K.pulL;
  for (const p of world.pulsars) {
    p.age++;
    if (p.vx == null) {
      p.vx = 0;
      p.vy = 0;
    }
    if (!moveCompact(p, true)) {
      continue;
    }
    p.a += p.w;
    p.w *= 1 - K.pulSpin;
    const pw = Math.max(0, 1 - p.age / p.life);
    if (pw <= 0 || p.w < K.pulWmin) {
      continue;
    }
    pushFromBeams(p, Math.cos(p.a), Math.sin(p.a), 2, L, K.pulPush * pw);
    for (let side = 0; side < 2; side++) {
      const ang = p.a + side * Math.PI;
      const cxd = Math.cos(ang);
      const syd = Math.sin(ang);
      for (let r = 2; r <= L; r += 1.6) {
        const x = p.x + cxd * r;
        const y = p.y + syd * r;
        splat(heat, x, y, 0.9, K.pulHeat * pw * (1 - (0.5 * r) / L));
        const i = cellAt(x, y);
        if (i >= 0) {
          vx[i] += cxd * K.pulPush * pw;
          vy[i] += syd * K.pulPush * pw;
        }
      }
    }
    keep.push(p);
  }
  world.pulsars = keep;
}

/**
 * Move a pulsar or magnetar. Black holes draw it into a spiral and devour it; white holes push it away and
 * spin it back up. Returns false if it was destroyed.
 */
function moveCompact(o, isPulsar) {
  // A pair moves together (see pairs.js)
  if (o.pair) {
    return true;
  }
  if (settings.bhPulsar) {
    for (const b of world.holes) {
      const dx = shortest(b.x - o.x, W);
      const dy = shortest(b.y - o.y, H);
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d < holeRadius(b) * 2 + 3) {
        kilonova(o.x, o.y);
        b.feed += 2;
        return false;
      }
      if (d < K.bpReach) {
        const f = 1 - d / K.bpReach;
        const a = (K.bpG * Math.sqrt(b.m) * f) / (d + 4);
        const ux = dx / d;
        const uy = dy / d;
        o.vx += a * ux;
        o.vy += a * uy;

        // A sideways nudge only until it's moving at about orbital speed; after that drag lets the orbit
        // decay into a spiral
        const vt = -o.vx * uy + o.vy * ux;
        const tgt = Math.sqrt(a * d) * 0.85;
        if (vt < tgt) {
          const k = Math.min(tgt - vt, a * K.bpSpin);
          o.vx += -uy * k;
          o.vy += ux * k;
        }
        const c = 1 - 0.006 * f - (d < 30 ? 0.05 * (1 - d / 30) : 0);
        o.vx *= c;

        // Close in, the orbit decays and the pulsar spirals down
        o.vy *= c;
      }
    }
  }
  if (settings.whPulsar) {
    for (const w of world.whites) {
      const dx = shortest(o.x - w.x, W);
      const dy = shortest(o.y - w.y, H);
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d < K.wpReach) {
        const f = 1 - d / K.wpReach;
        o.vx += (K.wpPush * f * dx) / d;
        o.vy += (K.wpPush * f * dy) / d;

        // Feeding spins a pulsar back up
        if (isPulsar) {
          o.w += Math.sign(o.w || 1) * K.wpSpin * f;
          if (Math.abs(o.w) > K.wpMaxW) {
            o.w = Math.sign(o.w) * K.wpMaxW;
          }
          o.age = Math.max(0, o.age - 2 * f);
          o.rev = 1;
        }
      }
    }
  }
  o.vx *= K.pulDrag;
  o.vy *= K.pulDrag;
  const sp = Math.hypot(o.vx, o.vy);
  if (sp > 0.5) {
    o.vx *= 0.5 / sp;
    o.vy *= 0.5 / sp;
  }
  drift(o);
  return true;
}

/** Age every magnetar and set off its sudden flares. */
export function stepMagnetars() {
  const keep = [];
  for (const g of world.magnetars) {
    g.age++;

    // Its field turns slowly. It starts at an angle picked from where it was born
    g.a = (g.a ?? g.x * 7 + g.y * 3) + 0.006;
    if (!moveCompact(g, false)) {
      continue;
    }
    const pw = Math.max(0, 1 - g.age / g.life);
    if (pw <= 0) {
      continue;
    }

    // Sudden flare
    if (g.age >= g.next) {
      g.next = g.age + 120 + Math.random() * 360;
      g.flare = 1;
      g.last = g.age;
      splat(heat, g.x, g.y, K.magR, K.magHeat * pw);
      pushFromBlast(g.x, g.y, K.magR * 2, K.magPush * pw);
      world.flashes.push({ x: g.x, y: g.y, t: 0, r: K.magR * 1.6, mag: 1 });
    }
    if (g.flare > 0) {
      g.flare -= 0.03;
    }
    keep.push(g);
  }
  world.magnetars = keep;
}

/** Leave a pulsar or a magnetar where a star went nova, moving with the star plus a random kick. */
export function leaveNeutronStar(s) {
  const a = Math.random() * 6.283;
  const kick = K.pulKick * Math.random();
  const nvx = (s.vx || 0) + Math.cos(a) * kick;
  const nvy = (s.vy || 0) + Math.sin(a) * kick;
  if (settings.magnetars && Math.random() < settings.magChance) {
    world.magnetars.push({
      x: s.x,
      y: s.y,
      vx: nvx,
      vy: nvy,
      age: 0,
      life: K.magLife * (0.8 + 0.4 * Math.random()),
      next: 60 + Math.random() * 240,
    });
  } else {
    world.pulsars.push({
      x: s.x,
      y: s.y,
      vx: nvx,
      vy: nvy,
      a: Math.random() * 6.283,
      w: K.pulW0 * (0.7 + 0.6 * Math.random()) * (Math.random() < 0.5 ? 1 : -1),
      age: 0,
      life: K.pulLife * (0.8 + 0.4 * Math.random()),
    });
  }
}
