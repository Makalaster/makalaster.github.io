/**
 * Paint tools, pointer input, and pause and step.
 */
import { countAction } from '../analytics.js';
import { K } from '../constants.js';
import { H, W, cellAt, gas, heat, shortest, splat, takeGas } from '../grid.js';
import { collapseAt, newHole } from '../physics/black-holes.js';
import { addStar, randomStarMass } from '../physics/stars.js';
import { step } from '../physics/step.js';
import { canvas, stage } from '../render/canvas.js';
import { settings } from '../settings.js';
import { refreshBar } from './control-bar.js';
import { $ } from './dom.js';
import { gasOf, world } from '../world.js';

/** The selected paint tool: heat, gas, star or hole. */
export let tool = 'heat';

/** Is the simulation paused? */
export let paused = false;

/** Does the brush remove instead of add? */
export let erase = false;

/** Choose between adding and removing. */
export function setErase(v) {
  erase = v;
  $('mAdd').setAttribute('aria-pressed', !v);
  $('mDel').setAttribute('aria-pressed', v);
  refreshBar();
}

$('mAdd').onclick = () => setErase(false);

$('mDel').onclick = () => setErase(true);

/** Choose a paint tool. */
export function setTool(t) {
  tool = t;
  for (const b of $('tools').children) {
    b.setAttribute('aria-pressed', b.dataset.t === t);
  }
  refreshBar();
}

$('tools').addEventListener('click', (e) => {
  const t = e.target.dataset?.t;
  if (t) {
    setTool(t);
  }
});

/** Pause or resume. */
export function setPause(p) {
  paused = p;
  $('pauseB').textContent = $('fsPause').textContent = $('fsPill2').textContent = p ? 'Resume' : 'Pause';
}

$('pauseB').onclick = () => setPause(!paused);

$('stepB').onclick = () => {
  setPause(true);
  step();
};

/** Pointer position on the grid while pressed, otherwise null. */
export let pointer = null;

/** How long the star tool has been held still. */
let heldTicks = 0;

/** Grid position of a pointer event. */
function pointerToGrid(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button,#fsbar,#fsPill,#stats,#errBox')) {
    return;
  }
  const g = pointerToGrid(e);
  if (settings.bhClick && collapseAt(g.x, g.y)) {
    countAction('black-hole');
    return;
  }
  stage.setPointerCapture(e.pointerId);
  pointer = g;
  if (tool === 'hole' && erase) {
    collapseAt(g.x, g.y);
  } else if (tool === 'hole') {
    world.holes.push(newHole(pointer.x, pointer.y, K.bhM0));
    world.totalMass += K.bhM0;
    countAction('black-hole');
  }
});

stage.addEventListener('pointermove', (e) => {
  if (pointer) {
    pointer = pointerToGrid(e);
  }
});

const releasePointer = () => (pointer = null);

stage.addEventListener('pointerup', releasePointer);

stage.addEventListener('pointercancel', releasePointer);

/** Where the current stroke got to last frame. */
let lastPoint = null;

/** Remove mode: take away heat, gas or stars under the brush. */
function eraseAt(cx, cy, r, f) {
  if (tool === 'star') {
    let g = 0;
    const hit = (o) => Math.hypot(shortest(o.x - cx, W), shortest(o.y - cy, H)) < r;
    world.stars = world.stars.filter((s) => {
      if (!hit(s)) {
        return true;
      }
      g += gasOf(s);
      return false;
    });
    world.whiteDwarfs = world.whiteDwarfs.filter((d) => {
      if (!hit(d)) {
        return true;
      }
      g += d.m;
      return false;
    });
    world.jets = world.jets.filter(
      (j) => world.stars.includes(j.s) || !((g += j.k ? j.k[0] + j.k[1] : 0), true),
    );
    world.totalMass = Math.max(0, world.totalMass - g);
    return;
  }
  const F = tool === 'gas' ? gas : heat;
  const q = tool === 'gas' ? K.eraseGas : K.eraseHeat;
  const R = Math.ceil(r);
  let out = 0;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const d = (x * x + y * y) / (r * r);
      if (d > 1) {
        continue;
      }
      const i = cellAt(cx + x, cy + y);
      if (i < 0) {
        continue;
      }
      const t = F[i] * Math.min(0.95, q * f * 2 * (1 - d * d));
      F[i] -= t;
      out += t;
    }
  }
  if (tool === 'gas') {
    world.totalMass = Math.max(0, world.totalMass - out);
    world.baseMass = Math.max(1, world.baseMass - out);
  }
}

/** Apply the selected tool along the pointer's path. `f` is the length of this frame in 60ths of a second. */
export function applyTool(f = 1) {
  if (!pointer || tool === 'hole') {
    lastPoint = null;
    return;
  }
  world.untouched = false;
  const r = settings.brush;
  const a = lastPoint || pointer;
  const dx = pointer.x - a.x;
  const dy = pointer.y - a.y;
  const L = Math.hypot(dx, dy);
  if (erase) {
    const n = Math.max(1, Math.ceil(L / Math.max(1, r * 0.4)));
    for (let k = 1; k <= n; k++) {
      eraseAt(a.x + (dx * k) / n, a.y + (dy * k) / n, r, f / n);
    }
    lastPoint = { x: pointer.x, y: pointer.y };
    return;
  }

  // Carves a cavity: strong heat along the stroke
  if (tool === 'heat') {
    const n = Math.max(1, Math.ceil(L / 2));
    const amt = ((r * r * K.heatTool * f) / n) * K.oTool;
    for (let k = 1; k <= n; k++) {
      const f = k / n;
      splat(heat, a.x + dx * f, a.y + dy * f, r * 0.55, amt);
    }
  } else // thin line of gas

  // Dotted line of single stars along the path, made from the gas where they're painted
  if (tool === 'gas') {
    const w = Math.max(0.6, r * 0.12);
    const per = (K.gasTool * r) / 6;
    const n = Math.max(1, Math.ceil(L / 0.8));
    let add = 0;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const q = L ? per : per * 1.5 * f;
      splat(gas, a.x + dx * t, a.y + dy * t, w, q);
      add += q;
    }
    world.totalMass += add;
    world.baseMass += add;
  } else {
    const j = r / 12;
    const put = (x0, y0) => {
      const m = randomStarMass();
      const x = x0 + (Math.random() - 0.5) * j;
      const y = y0 + (Math.random() - 0.5) * j;
      addStar(x, y, m).g = takeGas(Math.round(x), Math.round(y), K.starTakeR, m * world.gasPerMass);
    };
    if (L < 0.01) {
      // Held still: a star every few ticks
      if ((heldTicks += f) >= 4) {
        heldTicks -= 4;
        put(pointer.x, pointer.y);
      }
    } else {
      strokeLeft += L;
      while (strokeLeft >= 1.3) {
        strokeLeft -= 1.3;
        const t = 1 - strokeLeft / L;
        put(a.x + dx * t, a.y + dy * t);
      }
    }
  }
  lastPoint = { x: pointer.x, y: pointer.y };
}

/** Distance left over from the last star on a stroke. */
let strokeLeft = 0;
