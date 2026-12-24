/** A handle on the running simulation for tests and for experimenting in the browser console. */
import { K } from './constants.js';
import { H, N, W, buildNeighbors, gas, heat, splat, vx, vy } from './grid.js';
import { collapseAt, newHole } from './physics/black-holes.js';
import { generate, regrid } from './physics/fields.js';
import { addStar } from './physics/stars.js';
import { step } from './physics/step.js';
import { draw } from './render/draw.js';
import { settings } from './settings.js';
import { measure } from './ui/stats.js';
import { setPause } from './ui/tools.js';
import { recountMass, world } from './world.js';

/** Create a black hole. */
function addHole(x, y, m = K.bhM0) {
  world.holes.push(newHole(x, y, m));
  recountMass();
}

/** Create a white hole. */
function addWhite(x, y, m) {
  world.whites.push({ x, y, m, m0: m, vx: 0, vy: 0, age: 0, a: 0, life: K.whLife, ix: 0, iy: 0 });
  world.totalMass += m;
}

/** Create a pulsar. */
function addPulsar(x, y) {
  world.pulsars.push({ x, y, a: 0, w: K.pulW0, age: 0, life: K.pulLife });
}

window.starbirth = {
  P: settings,
  K,
  world,
  step,
  draw,
  generate,
  regrid,
  measure,
  setPause,
  splat,
  collapseAt,
  buildNbr: buildNeighbors,
  recountMass,
  addStar,
  addHole,
  addWhite,
  addPulsar,
  fields: () => ({ gas, heat, vx, vy }),
  dims: () => [W, H, N],
  stars: () => world.stars,
  H: () => world.holes,
  wh: () => world.whites,
  pul: () => world.pulsars,
};
