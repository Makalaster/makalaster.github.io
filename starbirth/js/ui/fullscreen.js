/**
 * Full screen: entering and leaving, fitting the grid to the screen, and keeping the screen awake.
 */
import { regrid } from '../physics/fields.js';
import { stage } from '../render/canvas.js';
import { settings } from '../settings.js';
import { barPage, goToPage } from './control-bar.js';
import { $ } from './dom.js';
import { readStored, writeStored } from './storage.js';

/** Is the field full screen? */
export let isFullscreen = false;

/** The lock that keeps the screen on, while held. */
let wakeLock = null;

/** Hold the screen awake only while full screen is on and the page is visible. */
export async function updateWakeLock() {
  const want =
    settings.keepAwake && isFullscreen && document.visibilityState === 'visible' && 'wakeLock' in navigator;
  if (want && !wakeLock) {
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
        wakeLock = null;
      });
    } catch {
      wakeLock = null;
    }
  } else if (!want && wakeLock) {
    const l = wakeLock;
    wakeLock = null;
    try {
      await l.release();
    } catch {
      // It was already released.
    }
  }
}

document.addEventListener('visibilitychange', updateWakeLock);

/** Enter or leave full screen. If the browser refuses, the field still fills the window. */
export function setFullscreen(on) {
  isFullscreen = on;
  queueMicrotask(updateWakeLock);
  stage.classList.toggle('fs', on);
  stage.classList.toggle('fsmin', on && barFolded);
  if (on) {
    const r = stage.requestFullscreen?.();

    // If the browser blocks it, the stage still fills the window
    if (r && r.catch) {
      r.catch(() => {});
    }
  } else if (document.fullscreenElement) {
    document.exitFullscreen?.().catch?.(() => {});
  }
  scheduleFit();
}

/** Switch full screen on or off. */
export function toggleFullscreen() {
  setFullscreen(!isFullscreen);
}

/**
 * Match the grid to the screen's shape, with at most about 1.5 times the usual number of cells so phones stay
 * quick.
 */
function fitGrid() {
  let nw = 200;
  let nh = 200;
  if (isFullscreen) {
    const a = innerWidth / Math.max(1, innerHeight);
    const tot = Math.min(46000, 40000 * Math.max(a, 1 / a));
    nw = Math.round(Math.sqrt(tot * a));
    nh = Math.round(tot / nw);
  }
  regrid(nw, nh);
}

let fitTimer = 0;

/** Refit the grid once the size has settled. */
const scheduleFit = () => {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(fitGrid, 120);
};

addEventListener('resize', () => {
  if (isFullscreen) {
    scheduleFit();
  }
});

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && isFullscreen) {
    setFullscreen(false);
  }
});

$('fsB').onclick = () => setFullscreen(true);

$('fsExit').onclick = () => setFullscreen(false);

$('fsTry').onclick = () => setFullscreen(true);

/** Is the bar folded into its small pill? */
let barFolded = readStored('starbirth-fsmin')
  ? readStored('starbirth-fsmin') === '1'
  : matchMedia('(max-width:600px)').matches;

/**
 * Fold the bar into a small pill, or open it. Phones start folded; after that the last choice is remembered.
 */
function foldBar(m) {
  barFolded = m;
  stage.classList.toggle('fsmin', m);
  writeStored('starbirth-fsmin', m ? '1' : '0');
  if (!m) {
    requestAnimationFrame(() => goToPage(barPage, true));
  }
}

$('fsHide').onclick = () => foldBar(true);

$('fsShow').onclick = () => foldBar(false);
