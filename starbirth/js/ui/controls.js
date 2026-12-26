/**
 * Builds the panel's sliders, toggles and color pickers, and keeps them in line with the settings.
 */
import { countAction } from '../analytics.js';
import {
  COLORS,
  MIX_PRESETS,
  PALETTES,
  PERCENT,
  SLIDERS,
  SPECTRAL_CLASSES,
  STAR_CLASSES,
  TOGGLES,
} from '../config.js';
import { buildNeighbors } from '../grid.js';
import { generate } from '../physics/fields.js';
import { armsBuilt, buildCenter } from '../physics/vortex.js';
import { buildColorRamp } from '../render/colors.js';
import { settings } from '../settings.js';
import { buildBar, updateBarChooser, refreshBar } from './control-bar.js';
import { $ } from './dom.js';
import { updateWakeLock } from './fullscreen.js';

/** Is this a curved slider? */
export const isCurved = (k) => SLIDERS[k].curve === 'sq' || SLIDERS[k].curve === 'cb';

/** Exponent of a curved slider. */
const curvePower = (k) => (SLIDERS[k].curve === 'cb' ? 3 : 2);

/** Slider position (0 to 1000) for the current value of a curved setting. */
function toSliderPosition(k) {
  const { min, max } = SLIDERS[k];
  const share = Math.max(0, (settings[k] - min) / (max - min));
  return Math.round(Math.min(1, share ** (1 / curvePower(k))) * 1000);
}

/** Value of a curved setting at a slider position. */
const fromSliderPosition = (k, p) => {
  const v = SLIDERS[k].min + (SLIDERS[k].max - SLIDERS[k].min) * (p / 1000) ** curvePower(k);
  return v < 0.1 ? +v.toFixed(3) : v < 1 ? +v.toFixed(2) : +v.toFixed(1);
};

/** HTML for a list of sliders. */
const sliderHTML = (ks) =>
  ks
    .map(
      (k) =>
        `<label class="sl">${SLIDERS[k].label}<output id="o_${k}"></output><input type="range" id="s_${k}" ` +
        (isCurved(k)
          ? 'min="0" max="1000" step="1"'
          : `min="${SLIDERS[k].min}" max="${SLIDERS[k].max}" step="${SLIDERS[k].step}"`) +
        `></label>`,
    )
    .join('');

/** HTML for a list of toggles. */
const toggleHTML = (ks) =>
  ks
    .map(
      (k) => `<label class="ck" id="ck_${k}"><input type="checkbox" id="c_${k}">${TOGGLES[k].label}</label>`,
    )
    .join('');

/** A down arrow; CSS turns it over when its section is open. */
export const CHEVRON =
  '<svg class="chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" ' +
  'stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * HTML for one feature: a row with its toggle, and an arrow that unfolds what it does, its sliders and any features
 * that depend on it. Folded by default, so a long list of features stays short.
 */
const featureHTML = ([k, note, sliders = [], children = []]) => {
  const inside =
    (note ? `<p class="note">${note}</p>` : '') +
    (sliders.length ? `<div>${sliderHTML(sliders)}</div>` : '') +
    children.map(featureHTML).join('');
  const arrow =
    `<button class="unfold" aria-expanded="false" aria-controls="in_${k}" ` +
    `aria-label="${TOGGLES[k].label}: details and options">${CHEVRON}</button>`;
  return (
    `<div class="obj" data-ck="${k}"><div class="objrow">${toggleHTML([k])}${inside ? arrow : ''}</div>` +
    `${inside ? `<div class="kids" id="in_${k}" hidden>${inside}</div>` : ''}</div>`
  );
};

/** HTML for a folding group with a title but no toggle of its own. */
const groupHTML = (title, inside) =>
  `<details class="group"><summary>${title}${CHEVRON}</summary><div class="kids">${inside}</div></details>`;

// ---- Build the panel ----

$('brushBox').innerHTML = sliderHTML(['brush']);

$('speedBox').innerHTML = sliderHTML(['speed']);

$('gravSl').innerHTML =
  sliderHTML(['gravity']) +
  featureHTML([
    'thinG',
    'Off: as gas is used up, what is left gets too thin to clump, and star formation fades out. On: thin gas still gathers into new stars.',
  ]) +
  groupHTML('Vortices and spiral arms', sliderHTML(['vortexG', 'arms', 'vortexP', 'vortexS']));

$('gasSl').innerHTML =
  featureHTML([
    'waves',
    'Heat from young stars pushes long ribbons of gas across the field. The ribbons sweep up gas and light new stars as they go, so the waves keep themselves moving.',
  ]) + sliderHTML(['eddy', 'gasDiss', 'heatDiss', 'cooling']);

$('starSl').innerHTML = sliderHTML(['starTemp', 'life', 'nova', 'maxStars', 'starGas']);

$('starObj').innerHTML = [
  [
    'starMerge',
    'Two stars that nearly touch sometimes spiral into one heavier, hotter, bluer star.',
    ['smChance'],
  ],
  [
    'jets',
    'Some newborn stars fire twin jets that plough gas into clumps at their tips, which can collapse into new stars.',
    ['jetChance'],
  ],
]
  .map(featureHTML)
  .join('');

/** Features of black holes. */
const BLACK_HOLE_FEATURES = [
  ['bhSpont', 'The densest knots of gas sometimes collapse into a hole.', ['bhChance']],
  [
    'bhMerge',
    'Nearby holes spiral together and merge, and a hard recoil can fling one off as a rogue. A hole near a white hole hovers and feeds, or pushes through and both burst.',
  ],
  ['bhClick'],
  [
    'quasars',
    'A hole feeding hard fires twin beams across the field. A higher threshold makes them rarer.',
    ['qFeed'],
  ],
];

const WHITE_HOLES = [
  'whites',
  'Can form when a black hole dies, pouring its mass back out until empty.',
  ['whChance', 'whPour'],
  [['whRepel', 'They spread out, and gas squeezed between them can light new stars.']],
];

const PULSARS = [
  'pulsars',
  'Some massive stars leave one when they go nova; its sweeping beams heat the gas.',
  ['pulChance'],
  [
    [
      'magnetars',
      'Throw sudden flares instead of sweeping beams. Their field lines wind up tight just before one.',
      ['magChance'],
    ],
    ['bhPulsar', 'Pulsars spiral in and are torn apart in a kilonova.'],
    ['whPulsar', 'White holes push pulsars away and spin them back up.'],
    [
      'nsMerge',
      'Two that meet may spiral together into a kilonova. Otherwise they fly past each other.',
      ['nsChance', 'nsHole'],
    ],
  ],
];

const NEBULAE = [
  'planetary',
  'Medium stars blow off an expanding shell that sweeps gas into a dense rim, where new stars can form, and leave a tiny white dwarf.',
  ['pnChance'],
  [
    [
      'pnBend',
      "A black hole's pull stretches the side of a shell facing it, moving where its new stars form.",
    ],
    [
      'pnFeed',
      'A black hole that comes close tears off that side of the shell and swallows the gas and would-be stars on it.',
    ],
    ['pnWhite', "A white hole's outflow flattens the side of a shell facing it."],
    [
      'pnSeam',
      'Shells flatten where they meet instead of passing through, and most of their new stars form there.',
    ],
  ],
];

/** Features of white dwarfs. */
const WHITE_DWARF_FEATURES = [
  ['wdSN', 'A white dwarf drifting through dense gas slowly fills up, then blows.', ['wdChance']],
  [
    'wdSteal',
    'A white dwarf captures a passing star and feeds on it. The star shrinks and reddens, and the dwarf flares up each time the stolen gas ignites.',
    ['stealChance'],
  ],
  ['wdMerge', 'Two that meet circle each other, then go off together as a supernova.'],
  [
    'wdEat',
    'Black holes pull in nearby white dwarfs and swallow them, along with any supernova they were building toward.',
  ],
  [
    'wdPulsar',
    'A white dwarf that strays close is shredded into a hot spiral, and the pulsar spins back up.',
  ],
];

$('objList').innerHTML =
  groupHTML(
    'Black holes',
    '<p class="note">Holes swallow nearby gas and stars. One bursts back out as a hot shell when its lifespan runs out, when it has eaten 90% of all matter, or when it goes hungry for a few seconds. Rogue holes are born moving and drift across the field.</p>' +
      sliderHTML(['bhLife', 'rogue']) +
      BLACK_HOLE_FEATURES.map(featureHTML).join(''),
  ) +
  [WHITE_HOLES, PULSARS, NEBULAE].map(featureHTML).join('') +
  groupHTML(
    'White dwarfs',
    '<p class="note">The tiny, hot cores that planetary nebulae leave behind, so new ones need that switched on.</p>' +
      WHITE_DWARF_FEATURES.map(featureHTML).join(''),
  ) +
  featureHTML([
    'pushAll',
    'Explosions, beams, jets and ripples push stars and other objects, not just gas. Light things move the most.',
  ]);

/** Dim the options of objects that are switched off. */
function dimUnusedObjects() {
  for (const o of document.querySelectorAll('.obj')) {
    o.classList.toggle('off', !settings[o.dataset.ck]);
  }
}

$('dispSl').innerHTML = sliderHTML(['opacity']);

const subNote = (id, text) => `<p class="note sub" id="${id}">${text}</p>`;
const subSlider = (id, k) => `<div class="sub" id="${id}">${sliderHTML([k])}</div>`;
$('fieldCks').innerHTML =
  toggleHTML(['conserve', 'oGas']) +
  subNote(
    'oGasNote',
    'Expanding hot gas gains mass as it spreads, as in the original. It levels off as the field fills; a higher rate lets it fill further.',
  ) +
  subSlider('swellSl', 'swell') +
  toggleHTML(['burn']) +
  subNote(
    'burnNote',
    'Each new star burns some of the gas around it for good, so the field slowly thins. With hot gas swelling too, the total rises and falls with the heat, as in the original.',
  ) +
  subSlider('burnSl', 'burnRate') +
  toggleHTML(['cull', 'wrap']);
$('ck_oGas').classList.add('sub');
$('ck_burn').classList.add('sub');

$('dispCks').innerHTML = toggleHTML(['showStats', 'glow', 'showVec', 'showQuad', 'showContour', 'keepAwake']);

$('dispCol').innerHTML = Object.keys(COLORS)
  .map((k) => `<label><input type="color" id="k_${k}">${COLORS[k].label}</label>`)
  .join('');

$('pals').innerHTML = Object.keys(PALETTES)
  .map((n) => {
    const c = PALETTES[n];
    return `<button data-p="${n}" style="background:linear-gradient(90deg,${c[0]},${c[1]} 40%,${c[2]} 72%,${c[3]})">${n}</button>`;
  })
  .join('');

/** Text shown beside a slider for a value. */
export function formatValue(k, v) {
  if (k === 'whPour') {
    return (+v).toFixed(2) + '×';
  }
  if (PERCENT.has(k)) {
    return (v < 0.01 && v > 0 ? (v * 100).toFixed(1) : Math.round(v * 100)) + '%';
  }
  if (k === 'bhLife') {
    return v >= 125 ? 'Forever' : v + ' s';
  }
  if (isCurved(k)) {
    return (+v).toFixed(v < 0.1 ? 3 : v < 1 ? 2 : 1);
  }
  const st = SLIDERS[k].step;
  return st >= 1 ? String(v | 0) : (+v).toFixed(st < 0.001 ? 4 : st < 0.01 ? 3 : 2);
}

/** When each dependent slider is usable; any slider not listed always is. */
const ENABLED_WHEN = {
  arms: () => settings.vortexG > 0,
  swell: () => settings.oGas,
  burnRate: () => settings.burn,
  bhChance: () => settings.bhSpont,
  qFeed: () => settings.quasars,
  pulChance: () => settings.pulsars,
  magChance: () => settings.pulsars && settings.magnetars,
  smChance: () => settings.starMerge,
  stealChance: () => settings.planetary && settings.wdSteal,
  nsChance: () => settings.pulsars && settings.nsMerge,
  nsHole: () => settings.pulsars && settings.nsMerge,
  whChance: () => settings.whites,
  whPour: () => settings.whites,
  pnChance: () => settings.planetary,
  wdChance: () => settings.planetary && settings.wdSN,
  jetChance: () => settings.jets,
};

/** Grey out sliders whose feature is off. */
function updateControls() {
  for (const k in ENABLED_WHEN) {
    $('s_' + k).disabled = !ENABLED_WHEN[k]();
  }
  refreshBar();
}

/** Swelling and burning only apply when mass isn't conserved, so hide them otherwise. */
function updateGasOptions() {
  for (const id of ['ck_oGas', 'oGasNote', 'swellSl', 'ck_burn', 'burnNote', 'burnSl']) {
    $(id).style.display = settings.conserve ? 'none' : '';
  }
}

/** Put the current settings in the Save tab's text box. */
export function showSettingsText() {
  $('preset').value = JSON.stringify(settings, null, 1);
}

/** Bring every control on the page in line with the current settings. */
export function syncUI() {
  dimUnusedObjects();
  updateGasOptions();
  updateControls();
  for (const k in SLIDERS) {
    $('s_' + k).value = isCurved(k) ? toSliderPosition(k) : settings[k];
    $('o_' + k).textContent = formatValue(k, settings[k]);
  }
  for (const k in TOGGLES) {
    $('c_' + k).checked = settings[k];
  }
  for (const k in COLORS) {
    $('k_' + k).value = settings[k];
  }
  updateMix();
  if (armsBuilt !== settings.arms) {
    buildCenter();
  }
  showSettingsText();
  updateBarChooser();
  buildBar();
}

// ---- React to the panel ----

// Arrows beside toggles fold their details in and out. (Groups are <details>, which the browser handles.)
document.querySelector('aside').addEventListener('click', (e) => {
  const arrow = e.target.closest('.unfold');
  if (!arrow) {
    return;
  }
  const open = arrow.getAttribute('aria-expanded') !== 'true';
  arrow.setAttribute('aria-expanded', open);
  $(arrow.getAttribute('aria-controls')).hidden = !open;
});

for (const k in SLIDERS) {
  $('s_' + k).addEventListener('input', (e) => {
    settings[k] = isCurved(k) ? fromSliderPosition(k, +e.target.value) : +e.target.value;
    $('o_' + k).textContent = formatValue(k, settings[k]);
    if (k === 'arms') {
      buildCenter();
    }
    updateControls();
  });
}

for (const k in TOGGLES) {
  $('c_' + k).addEventListener('change', (e) => {
    settings[k] = e.target.checked;
    if (k === 'waves' && settings.waves) {
      countAction('drifting-waves');
    }
    if (k === 'keepAwake') {
      updateWakeLock();
    }
    if (k === 'wrap') {
      buildNeighbors();
    }
    dimUnusedObjects();
    updateGasOptions();
    updateControls();
  });
}

for (const k in COLORS) {
  $('k_' + k).addEventListener('input', (e) => {
    settings[k] = e.target.value;
    buildColorRamp();
    showSettingsText();
  });
}

/** Apply one of the named palettes. */
export function usePalette(name) {
  const colors = PALETTES[name];
  if (!colors) {
    return;
  }
  Object.keys(COLORS).forEach((k, i) => (settings[k] = colors[i]));
  buildColorRamp();
  syncUI();
}

$('pals').addEventListener('click', (e) => usePalette(e.target.dataset?.p));

// ---- Star mix ----

$('mixBox').innerHTML = STAR_CLASSES.map(
  (c, i) =>
    `<label class="mx"><span>${c.name}</span><i style="background:${SPECTRAL_CLASSES[i].color}"></i><input type="range" id="x_${c.name}" min="0" max="100" step="0.5" aria-label="${c.name} share"><output id="xo_${c.name}"></output></label>`,
).join('');

$('mixPre').innerHTML = Object.keys(MIX_PRESETS)
  .map((n) => `<button data-m="${n}">${n}</button>`)
  .join('');

/**
 * Update the star mix sliders. A slider's position is the square root of the share, so small shares are easy
 * to set.
 */
function updateMix() {
  let tot = 0;
  for (const c of STAR_CLASSES) {
    tot += settings['mix' + c.name];
  }
  for (const c of STAR_CLASSES) {
    const w = settings['mix' + c.name];
    $('x_' + c.name).value = Math.sqrt(Math.max(0, w)) * 10;
    const pc = tot > 0 ? (w / tot) * 100 : c.name === 'M' ? 100 : 0;
    $('xo_' + c.name).textContent =
      pc >= 10 ? pc.toFixed(0) + '%' : pc >= 1 ? pc.toFixed(1) + '%' : pc > 0 ? pc.toFixed(2) + '%' : '0%';
  }
}

for (const c of STAR_CLASSES) {
  $('x_' + c.name).addEventListener('input', (e) => {
    const v = +e.target.value;
    settings['mix' + c.name] = +((v * v) / 100).toFixed(3);
    updateMix();
    showSettingsText();
  });
}

$('mixPre').addEventListener('click', (e) => {
  const w = MIX_PRESETS[e.target.dataset?.m];
  if (!w) {
    return;
  }
  STAR_CLASSES.forEach((c, i) => (settings['mix' + c.name] = w[i]));
  updateMix();
  showSettingsText();
});

// ---- New field buttons ----

$('gNeb').onclick = () => generate('neb');

$('gStar').onclick = () => generate('star');

$('gBar').onclick = () => generate('bar');

$('gBang').onclick = () => generate('bang');

$('reset').onclick = () => generate('flat');
