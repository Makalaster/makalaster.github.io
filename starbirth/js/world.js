/**
 * Everything in the simulation that is not a field: stars, special objects, counters and mass totals.
 */
import { gas, sumOf } from './grid.js';

/**
 * What the objects on the field look like. All have x and y (cells); most have vx and vy (cells per tick) and
 * age (ticks).
 *
 * Star: m mass in solar masses, g gas it holds, life, T surface temperature, giant.
 *
 * Hole (black): m mass, feed how hard it is feeding, dy how far into dying it is (0 to 1), doomAt age it must
 *   die at, lr random factor on its lifespan, food and hungry for starving, rogue. ix, iy: speed from the pull of
 *   other holes. kt, kx, ky: recoil still to come. rd: radius as drawn. qa, q: angle and strength of its beams.
 *   While touching another hole: into (the hole it is joining), cv closing speed, it ticks so far, d0 distance at
 *   first touch, om turning speed. After a merger: wt, wa, wA, wB, ws describe its wobble.
 *   While colliding with a white hole: cw (that hole), ct ticks so far, cr and ca distance and angle between them,
 *   cq share of the mass on the white side, cmx, cmy center of mass, cs size of the collision, cdir turning direction.
 *
 * White hole: m mass left, m0 mass at the start, life, a angle of its rays, cb black hole it is colliding with.
 *
 * Pair: a, b its members (whose pair field points back), kind, t ticks so far, turns ticks until they meet, d0 starting
 *   distance, ang angle between them, dir which way they turn. While a
 *   dwarf feeds: held gas piled up on it, fill how close it is to an outburst. White holes also have ix, iy: speed from pushes.
 *
 * Pulsar: a beam angle, w spin, life. missed: neutron stars it has met without merging (magnetars too). Magnetar: next age of its next flare, flare brightness, last age
 *   at its last flare, a angle of its field, life.
 *
 * Nebula: t age, life, r0 size, hue, rs radius at each tracked point, rp radius last tick, torn which hole has torn
 *   off each point, seam points pressed against another shell, kt gas gathered in clumps.
 *
 * White dwarf: m mass, acc gas gathered. Jet: s its star, a angle, life, k gas gathered at each tip.
 *
 * Ripple: r radius, max largest radius, amp strength. Flash: t age, r radius, big, mag and kn pick its look.
 */

/** All mutable simulation state other than the fields. Other modules read it, and replace its lists as things come and go. */
export const world = {
  /** Ticks since the field was created. */
  tick: 0,

  // Objects on the field. Each list holds plain objects with at least x and y.
  stars: [],
  holes: [],
  whites: [],
  pulsars: [],
  magnetars: [],
  nebulae: [],
  whiteDwarfs: [],
  jets: [],
  /** Expanding rings from mergers and collisions. */
  ripples: [],
  /** Short-lived flashes of light. */
  flashes: [],

  /** Gas, stars and compact objects together. */
  totalMass: 0,
  /** Total mass when the field was created, plus gas painted since. */
  baseMass: 0,
  /** Loose gas, as last counted. */
  gasNow: 0,
  /** Gas that new stars still have to burn off (Conserve mass off). */
  pendingBurn: 0,
  /** Gas a new star takes per solar mass; each star remembers what it took. */
  gasPerMass: 0.01,

  /** Is a Big Bang still under way? */
  bigBang: false,
  /** The web pattern worked into a Big Bang as it cools, one value per cell. */
  bangPattern: null,

  /**
   * Is this a reset field that nothing has touched yet? Gravity waits until something does; otherwise it would
   * slowly grow tiny rounding differences in the flat gas into clumps.
   */
  untouched: false,

  /** Objects locked into a pair, spiraling together (see pairs.js). */
  pairs: [],

  // Counts for the stats panel.
  mergers: 0,
  clashes: 0,
  kilonovas: 0,
  jetBorn: 0,
  pnBorn: 0,
  wdEaten: 0,
  wdSNs: 0,
  nsMerged: 0,
  wdMerged: 0,
  wdTorn: 0,
  starsMerged: 0,
  outbursts: 0,
  seamBorn: 0,
  /** Tick of the last white dwarf supernova. */
  lastWdSN: -1e9,
  /** Tick when a white dwarf last paired up. */
  lastDwarfPair: -1e9,
};

/** Remove every object and zero every counter. */
export function resetWorld() {
  world.stars = [];
  world.flashes = [];
  world.holes = [];
  world.whites = [];
  world.pulsars = [];
  world.ripples = [];
  world.magnetars = [];
  world.nebulae = [];
  world.whiteDwarfs = [];
  world.jets = [];
  world.pairs = [];
  world.nsMerged = 0;
  world.wdMerged = 0;
  world.wdTorn = 0;
  world.starsMerged = 0;
  world.outbursts = 0;
  world.seamBorn = 0;
  world.lastDwarfPair = -1e9;
  world.kilonovas = 0;
  world.wdSNs = 0;
  world.jetBorn = 0;
  world.pnBorn = 0;
  world.wdEaten = 0;
  world.lastWdSN = -1e9;
  world.mergers = 0;
  world.clashes = 0;
  world.tick = 0;
}

/** Mass held by compact objects; it still counts toward the total. */
export function holeMass() {
  let h = 0;
  for (const b of world.holes) {
    h += b.m;
  }
  for (const w of world.whites) {
    h += Math.max(0, w.m);
  }
  for (const d of world.whiteDwarfs) {
    h += d.m;
  }
  return h;
}

/** Gas a star will give back when it dies. */
export const gasOf = (s) => s.g ?? s.m * world.gasPerMass;

/** Total gas held by living stars. */
export function starGasTotal() {
  let sg = 0;
  for (const s of world.stars) {
    sg += gasOf(s);
  }
  return sg;
}

/** Recount the total mass from everything on the field. */
export function recountMass() {
  world.totalMass = sumOf(gas) + starGasTotal() + holeMass();
}
