/**
 * One tick of the simulation, in order.
 */
import { K, choosePhysics } from '../constants.js';
import { gas, scaleBy, sumOf } from '../grid.js';
import { ageHoles, feedHoles, spawnHole, stepQuasars } from './black-holes.js';
import { stepPairs } from './pairs.js';
import { coolAndSpread, densityScale, moveGas, pushGas, updateHeatPressure } from './gas.js';
import { moveHoles, stepHolePairs, stepRipples } from './hole-pairs.js';
import { stepJets } from './jets.js';
import { stepMagnetars, stepPulsars } from './pulsars.js';
import { stepNebulae, stepWhiteDwarfs } from './remnants.js';
import { formStars, stepStars } from './stars.js';
import { updateVortex } from './vortex.js';
import { stepWhiteHoles } from './white-holes.js';
import { settings } from '../settings.js';
import { holeMass, starGasTotal, world } from '../world.js';

/**
 * Advance the whole simulation by one tick. The order matters: forces are worked out from the current
 * field, then gas and heat are moved, then objects and stars act on the result.
 */
export function step() {
  choosePhysics();
  world.tick++;
  world.gasPerMass = settings.starGas;
  const ir = densityScale();
  updateHeatPressure();
  const vortex = updateVortex();
  pushGas(vortex, ir);
  moveGas(vortex.on);
  coolAndSpread();
  stepObjects();
  balanceMass();
  formStars(ir);
  stepStars();
  for (const f of world.flashes) {
    f.t++;
  }
  world.flashes = world.flashes.filter((f) => f.t < K.flashLife);
}

/** Let every special object act. Each kind is skipped when there are none, so unused features cost nothing. */
function stepObjects() {
  if (
    world.holes.length &&
    settings.bhMerge &&
    (world.holes.length > 1 || world.whites.length || world.holes.some((b) => b.ix || b.iy))
  ) {
    stepHolePairs();
  } else if (world.holes.length) {
    moveHoles();
  }
  if (world.ripples.length) {
    stepRipples();
  }
  if (world.holes.length) {
    feedHoles();
    ageHoles();
  }
  if (world.whites.length) {
    stepWhiteHoles();
  }
  stepPairs();
  if (world.pulsars.length) {
    stepPulsars();
  }
  if (world.magnetars.length) {
    stepMagnetars();
  }
  if (world.nebulae.length) {
    stepNebulae();
  }
  if (world.whiteDwarfs.length) {
    stepWhiteDwarfs();
  }
  if (world.jets.length) {
    stepJets();
  }
  if (settings.quasars && world.holes.length) {
    stepQuasars();
  }
  if (settings.bhSpont) {
    spawnHole();
  }
}

/** Hold the total mass steady (Conserve mass on), or keep track of it and burn off what new stars used up. */
function balanceMass() {
  const inStars = starGasTotal();
  if (settings.conserve) {
    world.pendingBurn = 0;
    if (world.tick % 4 === 0) {
      const g = sumOf(gas);
      world.gasNow = g;
      const target = Math.max(0, world.totalMass - inStars - holeMass());
      if (g > 0) {
        scaleBy(gas, target / g);
      }
    }
    return;
  }
  let g = sumOf(gas);
  if (world.pendingBurn > 0 && world.tick % 8 === 0 && g > 0) {
    const k = 1 - Math.min(0.5, world.pendingBurn / g);
    scaleBy(gas, k);
    g *= k;
    world.pendingBurn = 0;
  }
  world.gasNow = g;
  world.totalMass = g + inStars + holeMass();
}
