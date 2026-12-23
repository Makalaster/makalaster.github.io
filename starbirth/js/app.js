/**
 * Starts everything and runs the animation loop.
 */
import { buildNeighbors } from './grid.js';
import { generate } from './physics/fields.js';
import { step } from './physics/step.js';
import { buildCenter } from './physics/vortex.js';
import { buildColorRamp } from './render/colors.js';
import { draw } from './render/draw.js';
import { loadSettings, settings } from './settings.js';
import { syncUI } from './ui/controls.js';
import { showError } from './ui/errors.js';
import './ui/keyboard.js';
import { markSaved, readRemembered, remember, showRemember } from './ui/saves.js';
import { countFrame, updateStats } from './ui/stats.js';
import { readStored } from './ui/storage.js';
import { setTab } from './ui/tabs.js';
import { applyTool, paused, pointer, setTool } from './ui/tools.js';

/** Start the app. `restored` ({P, tool, tab}, all optional) wins over settings remembered in this browser. */
export function start(restored) {
  const d = { ...(!restored?.P && remember && readRemembered()), ...restored };
  buildCenter();
  if (d.P) {
    loadSettings(d.P);
  }
  buildColorRamp();
  if (d.tool) {
    setTool(d.tool);
  }
  setTab(d.tab ?? readStored('starbirth-tab') ?? 'play');
  buildNeighbors();
  syncUI();
  showRemember();
  markSaved();
  generate('neb');
  requestAnimationFrame(loop);
}

/** Frames so far. */
let frame = 0;

/** Simulation steps still owed. */
let owedSteps = 0;

/** Time of the last frame. */
let lastFrameTime = 0;

/**
 * One animation frame: run the simulation steps that are due, draw, and refresh the stats now and then. The
 * simulation runs at 60 steps per second times the speed setting on any display, so timings mean the same
 * everywhere. A slow device catches up a little, then gives up rather than freezing.
 */
function loop(now) {
  requestAnimationFrame(loop);
  const dt = lastFrameTime ? Math.min(0.1, (now - lastFrameTime) / 1000) : 1 / 60;
  lastFrameTime = now;
  const f = dt * 60;
  try {
    applyTool(f);
    if (!paused) {
      owedSteps = Math.min(owedSteps + f * settings.speed, settings.speed + 0.999);
      let n = 0;
      while (owedSteps >= 1 && n < settings.speed) {
        step();
        owedSteps -= 1;
        n++;
      }
    }
  } catch (e) {
    showError('simulation', e);
  }
  try {
    // While paused and untouched, a few frames a second are enough to show changed colors, and save power.
    if (!paused || pointer || frame % 6 === 0) {
      draw();
      countFrame();
    }
  } catch (e) {
    showError('drawing', e);
  }
  try {
    if (++frame % 10 === 0) {
      updateStats();
    }
  } catch (e) {
    showError('stats', e);
  }
}
