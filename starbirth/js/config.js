/**
 * Tables that describe the controls, colors and star classes.
 */

/** Average gas per cell in a new field. */
export const GAS_MEAN = 0.41;

/**
 * Every slider: its label, range, step and starting value. Curved sliders ("sq" squared, "cb" cubed) give fine
 * control near zero.
 */
export const SLIDERS = {
  brush: { label: 'Brush size', min: 2, max: 20, step: 1, initial: 6 },
  gravity: { label: 'Gravity strength', min: 0, max: 3, step: 0.05, initial: 1 },
  gfreq: { label: 'Gravity frequency', min: 0.1, max: 1, step: 0.05, initial: 1 },
  vortexG: { label: 'Center vortex', min: 0, max: 10, step: 0.01, initial: 0, curve: 'sq' },
  vortexS: { label: 'Star vortices', min: 0, max: 10, step: 0.01, initial: 0, curve: 'sq' },
  arms: { label: 'Spiral arms', min: 1, max: 8, step: 1, initial: 4 },
  vortexP: { label: 'Vortex pressure constant', min: -150, max: 150, step: 1, initial: 20 },
  gasDiss: { label: 'Gas spreading', min: 0, max: 1000, step: 1, initial: 100, curve: 'sq' },
  swell: { label: 'Swell rate', min: 0, max: 4, step: 0.01, initial: 1, curve: 'sq' },
  burnRate: { label: 'Burn rate', min: 0, max: 4, step: 0.01, initial: 1, curve: 'sq' },
  starGas: { label: 'Gas per star', min: 0.01, max: 30, step: 0.01, initial: 10, curve: 'sq' },
  eddy: { label: 'Eddies', min: 0, max: 3, step: 0.05, initial: 1 },
  heatDiss: { label: 'Heat dissipation', min: 0, max: 1, step: 0.01, initial: 0.5 },
  cooling: { label: 'Global cooling rate', min: 0, max: 1000, step: 0.1, initial: 5, curve: 'sq' },
  nova: { label: 'Nova energy', min: 0, max: 1, step: 0.005, initial: 0.05, curve: 'cb' },
  starTemp: { label: 'Star temperature', min: 0, max: 3, step: 0.05, initial: 1 },
  life: { label: 'Star lifespan', min: 0.1, max: 5, step: 0.1, initial: 1 },
  maxStars: { label: 'Max star count', min: 50, max: 3000, step: 10, initial: 750 },
  bhLife: { label: 'Black hole lifespan', min: 5, max: 125, step: 5, initial: 60 },
  bhChance: { label: 'Collapse chance', min: 0, max: 1, step: 0.01, initial: 0.1, curve: 'sq' },
  rogue: { label: 'Rogue chance', min: 0, max: 1, step: 0.01, initial: 0.05, curve: 'sq' },
  pulChance: { label: 'Pulsar chance', min: 0, max: 1, step: 0.01, initial: 0.5, curve: 'sq' },
  whChance: { label: 'White hole chance', min: 0, max: 1, step: 0.01, initial: 0.3, curve: 'sq' },
  whPour: { label: 'White hole pour speed', min: 0.25, max: 4, step: 0.05, initial: 1 },
  pnChance: { label: 'Nebula chance', min: 0, max: 1, step: 0.01, initial: 1 },
  wdChance: { label: 'Supernova chance', min: 0, max: 1, step: 0.01, initial: 0.4, curve: 'sq' },
  jetChance: { label: 'Jet chance', min: 0, max: 1, step: 0.01, initial: 0.12, curve: 'sq' },
  magChance: { label: 'Magnetar chance', min: 0, max: 1, step: 0.01, initial: 0.3 },
  smChance: { label: 'Star merge chance', min: 0, max: 1, step: 0.01, initial: 0.3 },
  stealChance: { label: 'Capture chance', min: 0, max: 1, step: 0.01, initial: 0.3 },
  nsChance: { label: 'Merge chance', min: 0, max: 1, step: 0.01, initial: 0.3 },
  nsHole: { label: 'Leaves a black hole', min: 0, max: 1, step: 0.01, initial: 0.3 },
  qFeed: { label: 'Feeding threshold', min: 1, max: 200, step: 1, initial: 20, curve: 'sq' },
  speed: { label: 'Sim speed', min: 1, max: 6, step: 1, initial: 2 },
  opacity: { label: 'Gas opacity', min: 0, max: 1, step: 0.01, initial: 0.85 },
};

/** Every on/off setting, with its label and default. */
export const TOGGLES = {
  waves: { label: 'Drifting waves', on: false },
  pulsars: { label: 'Pulsars', on: false },
  whites: { label: 'White holes', on: true },
  bhSpont: { label: 'Spontaneous black holes', on: false },
  bhMerge: { label: 'Holes attract, merge and collide', on: true },
  bhClick: { label: 'Click a black hole to collapse it', on: false },
  pnBend: { label: 'Black holes bend nebula shells', on: true },
  pnFeed: { label: 'Black holes tear off and eat nebula shells', on: true },
  pnWhite: { label: 'White holes flatten nebula shells', on: true },
  wdEat: { label: 'Black holes swallow white dwarfs', on: true },
  planetary: { label: 'Planetary nebulae and white dwarfs', on: true },
  wdSN: { label: 'White dwarf supernovae', on: true },
  jets: { label: 'Jets from newborn stars', on: true },
  quasars: { label: 'Quasar jets from feeding black holes', on: true },
  magnetars: { label: 'Magnetars', on: true },
  bhPulsar: { label: 'Black holes devour pulsars', on: true },
  whPulsar: { label: 'White holes revive pulsars', on: true },
  pushAll: { label: 'Blasts and beams push objects', on: true },
  whRepel: { label: 'White holes push each other away', on: true },
  nsMerge: { label: 'Pulsars and magnetars merge', on: true },
  wdMerge: { label: 'White dwarfs merge', on: true },
  starMerge: { label: 'Close stars merge', on: true },
  wdSteal: { label: 'White dwarfs steal gas from stars', on: true },
  pnSeam: { label: 'Nebula shells press together', on: true },
  wdPulsar: { label: 'Pulsars tear white dwarfs apart', on: true },
  conserve: { label: 'Conserve mass', on: true },
  oGas: { label: 'Hot gas swells', on: false },
  burn: { label: 'Stars burn gas', on: true },
  thinG: { label: 'Thin gas keeps clumping', on: false },
  cull: { label: 'Cull red giants', on: true },
  wrap: { label: 'Wrap edges', on: false },
  showStats: { label: 'Stats', on: true },
  glow: { label: 'Star glow', on: true },
  keepAwake: { label: 'Keep screen on in full screen', on: true },
  showVec: { label: 'Vortex vectors', on: false },
  showQuad: { label: 'Quad tree', on: false },
  showContour: { label: 'Contours', on: false },
};

/** The four field colors. */
export const COLORS = {
  cVoid: { label: 'Space', initial: '#00000a' },
  cLow: { label: 'Cool gas', initial: '#2a38ff' },
  cHigh: { label: 'Warm gas', initial: '#ff26c8' },
  cHeat: { label: 'Hot gas', initial: '#ffb21f' },
};

/** Named palettes, in the same order as COLORS. */
export const PALETTES = {
  Original: ['#00000a', '#2a38ff', '#ff26c8', '#ffb21f'],
  Emerald: ['#010806', '#0fa36a', '#d4ff4a', '#fff3b0'],
  Crimson: ['#080104', '#b0103a', '#ff7a2a', '#ffe9a0'],
  Violet: ['#05020c', '#6a2cff', '#ff4fd8', '#c9fbff'],
  Ice: ['#01040a', '#1f6fd6', '#7fe6ff', '#ffffff'],
  Mono: ['#000000', '#4a4f5c', '#b8bcc6', '#ffffff'],
};

/**
 * Star classes: mass range in solar masses, and default share of births (measured from the original running
 * live).
 */
export const STAR_CLASSES = [
  { name: 'O', min: 20, max: 40, share: 0.05 },
  { name: 'B', min: 2.75, max: 19.6, share: 0.15 },
  { name: 'A', min: 1.62, max: 2.67, share: 2 },
  { name: 'F', min: 1.075, max: 1.58, share: 6.5 },
  { name: 'G', min: 0.83, max: 1.05, share: 11 },
  { name: 'K', min: 0.45, max: 0.81, share: 13 },
  { name: 'M', min: 0.08, max: 0.435, share: 67.3 },
];

/** Named star mixes, in class order. */
export const MIX_PRESETS = {
  Original: STAR_CLASSES.map((c) => c.share),
  Even: [1, 1, 1, 1, 1, 1, 1],
  'Hot & young': [2, 10, 15, 18, 20, 20, 15],
  'Sun-like': [0, 0, 0, 20, 60, 20, 0],
  'Red dwarfs': [0, 0, 0, 0, 0, 0, 100],
};

/** Pages of the full-screen bar. */
export const BAR_PAGES = ['Paint', 'New field', 'Settings', 'View'];

/**
 * Everything the full-screen bar can show. Sliders ("sl:") and toggles ("tg:") without a label take it from
 * the panel.
 */
export const BAR_ITEMS = [
  { id: 'tool:heat', page: 'Paint', label: 'Heat' },
  { id: 'tool:gas', page: 'Paint', label: 'Gas' },
  { id: 'tool:star', page: 'Paint', label: 'Stars' },
  { id: 'tool:hole', page: 'Paint', label: 'Black hole' },
  { id: 'erase', page: 'Paint', label: 'Remove' },
  { id: 'sl:brush', page: 'Paint' },
  { id: 'step', page: 'Paint', label: 'Step' },
  { id: 'gen:neb', page: 'New field', label: 'Nebula' },
  { id: 'gen:star', page: 'New field', label: 'Starfield' },
  { id: 'gen:bar', page: 'New field', label: 'Bar' },
  { id: 'gen:bang', page: 'New field', label: 'Big Bang' },
  { id: 'gen:flat', page: 'New field', label: 'Flat gas' },
  ...Object.entries({
    Simulation: [
      'sl:speed',
      'rand:go',
      'tg:conserve',
      'tg:oGas',
      'sl:swell',
      'tg:burn',
      'sl:burnRate',
      'tg:cull',
      'tg:wrap',
    ],
    Gas: [
      'tg:waves',
      'sl:gravity',
      'sl:gfreq',
      'tg:thinG',
      'sl:vortexG',
      'sl:vortexS',
      'sl:vortexP',
      'sl:arms',
      'sl:eddy',
      'sl:gasDiss',
      'sl:heatDiss',
      'sl:cooling',
    ],
    Stars: ['sl:starTemp', 'sl:life', 'sl:nova', 'sl:maxStars', 'sl:starGas', 'tg:starMerge', 'sl:smChance'],
    'Black holes': [
      'sl:bhLife',
      'sl:rogue',
      'tg:bhSpont',
      'sl:bhChance',
      'tg:bhMerge',
      'tg:bhClick',
      'tg:quasars',
      'sl:qFeed',
    ],
    'Exotic objects': [
      'tg:pushAll',
      'tg:pulsars',
      'sl:pulChance',
      'tg:magnetars',
      'sl:magChance',
      'tg:bhPulsar',
      'tg:whPulsar',
      'tg:nsMerge',
      'sl:nsChance',
      'sl:nsHole',
      'tg:whites',
      'sl:whChance',
      'sl:whPour',
      'tg:whRepel',
    ],
    'Star remnants': [
      'tg:planetary',
      'sl:pnChance',
      'tg:wdSN',
      'sl:wdChance',
      'tg:pnBend',
      'tg:pnFeed',
      'tg:pnWhite',
      'tg:wdEat',
      'tg:wdMerge',
      'tg:wdPulsar',
      'tg:wdSteal',
      'sl:stealChance',
      'tg:pnSeam',
      'tg:jets',
      'sl:jetChance',
    ],
  }).flatMap(([group, ids]) =>
    ids.map((id) => ({ id, page: 'Settings', group, label: id === 'rand:go' ? 'Randomize' : undefined })),
  ),
  ...['showStats', 'glow', 'showVec', 'showQuad', 'showContour', 'keepAwake'].map((k) => ({
    id: 'tg:' + k,
    page: 'View',
  })),
  { id: 'pal:next', page: 'View', label: 'Next palette' },
  { id: 'sl:opacity', page: 'View' },
];

/** Ids of all bar items, for checking saved layouts. */
export const BAR_ITEM_IDS = new Set(BAR_ITEMS.map((f) => f.id));

/** Sliders shown as a percent chance. */
export const PERCENT = new Set([
  'bhChance',
  'rogue',
  'pulChance',
  'whChance',
  'pnChance',
  'wdChance',
  'jetChance',
  'magChance',
  'smChance',
  'stealChance',
  'nsChance',
  'nsHole',
]);

/** Shorter names for the bar, where long labels don't fit. */
export const SHORT_LABELS = {
  oGas: 'Hot gas swells',
  burn: 'Stars burn gas',
  thinG: 'Thin gas clumps',
  cull: 'Cull red giants',
  bhSpont: 'Spontaneous holes',
  bhChance: 'Hole collapse chance',
  bhMerge: 'Holes merge',
  bhClick: 'Click to collapse',
  quasars: 'Quasar jets',
  bhPulsar: 'Holes eat pulsars',
  whPulsar: 'White holes revive pulsars',
  planetary: 'Planetary nebulae',
  wdSN: 'White dwarf supernovae',
  jets: 'Newborn star jets',
  wdChance: 'Supernova chance',
  pnChance: 'Nebula chance',
  qFeed: 'Quasar threshold',
  vortexP: 'Vortex pressure',
  keepAwake: 'Keep screen on',
  pnBend: 'Holes bend shells',
  pnFeed: 'Holes eat shells',
  pnWhite: 'White holes flatten shells',
  wdEat: 'Holes eat white dwarfs',
  pushAll: 'Blasts push objects',
  whRepel: 'White holes repel',
  nsMerge: 'Pulsars merge',
  nsChance: 'Pulsar merge chance',
  nsHole: 'Merger leaves a hole',
  wdPulsar: 'Pulsars tear dwarfs',
  starMerge: 'Stars merge',
  wdSteal: 'Dwarfs steal gas',
  stealChance: 'Dwarf capture chance',
  pnSeam: 'Shells press together',
};

/** Spectral classes from hottest to coolest, with the color used for each. */
export const SPECTRAL_CLASSES = [
  { name: 'O', minTemp: 30000, color: '#9bb4ff' },
  { name: 'B', minTemp: 10000, color: '#c4d4ff' },
  { name: 'A', minTemp: 7500, color: '#ffffff' },
  { name: 'F', minTemp: 6000, color: '#fff4c0' },
  { name: 'G', minTemp: 5200, color: '#ffe066' },
  { name: 'K', minTemp: 3700, color: '#ffa040' },
  { name: 'M', minTemp: 0, color: '#ff2a1a' },
];

/** Index of the spectral class for a surface temperature. */
export const spectralClass = (T) => SPECTRAL_CLASSES.findIndex((c) => T >= c.minTemp);
