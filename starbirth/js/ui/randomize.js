/**
 * The settings randomizer.
 */
import { COLORS, PALETTES, SLIDERS, STAR_CLASSES } from '../config.js';
import { generate } from '../physics/fields.js';
import { buildColorRamp } from '../render/colors.js';
import { settings } from '../settings.js';
import { syncUI } from './controls.js';
import { $ } from './dom.js';
import { applySettings } from './saves.js';

/** Settings from before the last roll, for Undo. */
let beforeRandom = null;

/** Roll new settings. Each is spread around its default, so results vary a lot but rarely break. */
export function randomize() {
  beforeRandom = structuredClone(settings);
  $('undoRand').disabled = false;
  const U = (a, b) => a + (b - a) * Math.random();
  const L = (d, f) => d * Math.exp(U(-1, 1) * Math.log(f));
  const ch = (p) => Math.random() < p;
  const put = (k, v) => {
    const { min: lo, max: hi, step: st } = SLIDERS[k];
    v = Math.min(hi, Math.max(lo, v));
    settings[k] = +(Math.round(v / st) * st).toFixed(4);
  };
  put('gravity', L(1, 2));
  put('gfreq', U(0.3, 1));
  put('vortexG', ch(0.45) ? U(0.3, 6) : 0);
  put('vortexS', ch(0.3) ? U(0.2, 4) : 0);
  put('arms', U(2, 6.4));
  put('vortexP', Math.random() < 0.25 ? U(-120, -10) : U(10, 120));
  put('gasDiss', L(100, 4));
  put('heatDiss', U(0.15, 1));
  put('eddy', U(0.3, 2.2));
  put('cooling', L(5, 4));
  put('nova', L(0.05, 4));
  put('starTemp', L(1, 2.5));
  put('life', L(1, 3));
  put('maxStars', L(750, 2));
  for (const c of STAR_CLASSES) {
    settings['mix' + c.name] = +(c.share * L(1, 3)).toFixed(2);
  }
  settings.bhSpont = ch(0.3);
  put('bhChance', L(0.1, 3));
  put('bhLife', U(15, 125));
  put('rogue', L(0.05, 3));
  settings.bhMerge = ch(0.85);
  settings.pulsars = ch(0.4);
  put('pulChance', U(0.2, 1));
  settings.whites = ch(0.8);
  put('whChance', U(0.1, 0.8));
  put('whPour', L(1, 2.5));
  settings.conserve = ch(0.8);
  settings.oGas = ch(0.3);
  settings.burn = ch(0.8);
  settings.thinG = ch(0.5);
  settings.waves = ch(0.35);
  put('swell', L(1, 3));
  put('burnRate', L(1, 3));
  for (const k of [
    'planetary',
    'wdSN',
    'jets',
    'quasars',
    'magnetars',
    'bhPulsar',
    'whPulsar',
    'pnBend',
    'pnFeed',
    'pnWhite',
    'wdEat',
    'pushAll',
    'whRepel',
    'nsMerge',
    'wdMerge',
    'wdPulsar',
    'starMerge',
    'wdSteal',
    'pnSeam',
  ]) {
    settings[k] = ch(0.75);
  }
  put('pnChance', U(0.3, 1));
  put('wdChance', L(0.4, 3));
  put('jetChance', L(0.12, 3));
  put('qFeed', L(20, 3));
  put('magChance', U(0.1, 0.6));
  put('smChance', U(0.1, 0.8));
  put('stealChance', U(0.1, 0.8));
  put('nsChance', U(0.1, 0.8));
  put('nsHole', U(0, 0.7));
  if ($('randCol').checked) {
    const n = Object.keys(PALETTES);
    if (ch(0.4)) {
      const c = PALETTES[n[(Math.random() * n.length) | 0]];
      Object.keys(COLORS).forEach((k, i) => (settings[k] = c[i]));
    } else {
      const h = Math.random() * 360;
      const hx = (hh, sl, l) => {
        const a = sl * Math.min(l, 1 - l);
        const f = (x) => {
          const k = (x + hh / 30) % 12;
          return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
            .toString(16)
            .padStart(2, '0');
        };
        return '#' + f(0) + f(8) + f(4);
      };
      const c = [
        hx(h, 0.6, 0.03),
        hx(h + U(0, 60), 0.9, 0.5),
        hx(h + U(90, 200), 0.9, 0.6),
        hx(h + U(200, 320), 0.95, 0.62),
      ];
      Object.keys(COLORS).forEach((k, i) => (settings[k] = c[i]));
    }
  }
  buildColorRamp();
  syncUI();
  generate('neb');
}

$('randP').onclick = randomize;

$('undoRand').onclick = () => {
  if (!beforeRandom) {
    return;
  }
  applySettings(beforeRandom);
  beforeRandom = null;
  $('undoRand').disabled = true;
};
