/**
 * Twin jets from newborn stars. Each head sweeps gas out of its channel: part piles up around the tip, and part gathers into
 * a clump that rides along until it is heavy enough to become a new star.
 */
import { K } from '../constants.js';
import { cellAt, dropGas, gas, heat, vx, vy } from '../grid.js';
import { addStar, randomStarMass } from './stars.js';
import { pushFromBeams } from './encounters.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Position of a jet's tip on one side, and its distance from the star. */
function jetHead(j, side) {
  const h = Math.min(K.jetL, 1.5 + j.age * K.jetV);
  const a = j.a + side * Math.PI;
  return [j.s.x + Math.cos(a) * h, j.s.y + Math.sin(a) * h, h];
}

/** A newborn star sometimes fires a pair of jets. */
export function maybeLaunchJet(s) {
  if (settings.jets && s.m >= 0.5 && Math.random() < settings.jetChance && world.jets.length < 60) {
    world.jets.push({ s, a: Math.random() * 6.283, age: 0, life: K.jetLife * (0.6 + 0.8 * Math.random()) });
  }
}

/** Advance every jet: sweep gas to its tips and turn heavy clumps into stars. */
export function stepJets() {
  const keep = [];
  for (const j of world.jets) {
    j.age++;
    if (!j.k) {
      j.k = [0, 0];
    }

    // A spent jet leaves its clumps as gas
    if (j.age > j.life || !world.stars.includes(j.s)) {
      for (let sd = 0; sd < 2; sd++) {
        const [hx, hy] = jetHead(j, sd);
        dropGas(hx, hy, j.k[sd]);
      }
      continue;
    }
    const p = 1 - j.age / j.life;
    pushFromBeams(j.s, Math.cos(j.a), Math.sin(j.a), 1.5, jetHead(j, 0)[2] - 1, K.jetPush * p);
    for (let side = 0; side < 2; side++) {
      const [hx, hy, h] = jetHead(j, side);
      const a = j.a + side * Math.PI;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      let swept = 0;
      for (let r = 1.5; r < h - 1; r += 1) {
        const i = cellAt(j.s.x + c * r, j.s.y + sn * r);
        if (i < 0) {
          continue;
        }
        const t = gas[i] * K.jetSweep * p;
        gas[i] -= t;
        swept += t;
        vx[i] += c * K.jetPush * p;
        vy[i] += sn * K.jetPush * p;
        if (r < h - K.jetCool) {
          heat[i] += K.jetHeat * p;
        }
      }
      j.k[side] += swept * K.jetKnotF;
      dropGas(hx + c * 0.8, hy + sn * 0.8, swept * (1 - K.jetKnotF));
      if (j.k[side] >= K.jetKnot && world.stars.length < settings.maxStars) {
        const m = randomStarMass();
        j.k[side] -= K.jetKnot;
        world.jetBorn++;
        const g = Math.min(K.jetKnot, m * world.gasPerMass);
        const s = addStar(hx + Math.random() - 0.5, hy + Math.random() - 0.5, m);
        s.g = g;

        // The star keeps its share (never more than the clump held), the rest stays as gas
        dropGas(hx, hy, K.jetKnot - g);
        maybeLaunchJet(s);
      }
    }
    keep.push(j);
  }

  // Jets started this tick were visited in the same loop, so they are kept too
  world.jets = keep;
}
