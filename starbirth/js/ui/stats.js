/**
 * The stats panel.
 */
import { SPECTRAL_CLASSES, spectralClass } from '../config.js';
import { K } from '../constants.js';
import { H, N, W, gas, heat } from '../grid.js';
import { canvas, ctx } from '../render/canvas.js';
import { fieldCtx } from '../render/draw.js';
import { settings } from '../settings.js';
import { $ } from './dom.js';
import { isFullscreen } from './fullscreen.js';
import { readStored, writeStored } from './storage.js';
import { holeMass, world } from '../world.js';

/** Totals and counts for the stats panel. */
export function measure() {
  let g = 0;
  let h = 0;
  for (let i = 0; i < N; i++) {
    g += gas[i];
    h += heat[i];
  }
  let sm = 0;
  let gi = 0;
  const cnt = [0, 0, 0, 0, 0, 0, 0];
  for (const s of world.stars) {
    sm += s.m;
    if (s.giant) {
      gi++;
      continue;
    }
    cnt[spectralClass(s.T)]++;
  }
  return {
    holes: world.holes.length,
    rogues: world.holes.filter((b) => b.rogue).length,
    whites: world.whites.length,
    pulsars: world.pulsars.length,
    mags: world.magnetars.length,
    wds: world.whiteDwarfs.length,
    kilonovas: world.kilonovas,
    wdSNs: world.wdSNs,
    nsMerged: world.nsMerged,
    wdMerged: world.wdMerged,
    wdTorn: world.wdTorn,
    starsMerged: world.starsMerged,
    outbursts: world.outbursts,
    seamBorn: world.seamBorn,
    jetBorn: world.jetBorn,
    pnBorn: world.pnBorn,
    wdEaten: world.wdEaten,
    jets: world.jets.length,
    mergers: world.mergers,
    clashes: world.clashes,
    holeMass: holeMass(),
    stars: world.stars.length,
    starMass: sm * world.gasPerMass,
    gasMass: g,
    temp: (h / N) * K.tempScale,
    cnt,
    giants: gi,
    tick: world.tick,
  };
}

/** Is the diagnostic readout open? */
let showDiagnostics = false;

/** Frames drawn so far. */
let framesDrawn = 0;

/** Count a drawn frame, for the diagnostic readout. */
export function countFrame() {
  framesDrawn++;
}

/** One label and value line in the stats panel. */
const statRow = (k, v) => `<div class="r"><span>${k}</span><span>${v}</span></div>`;

/** Diagnostic readout, for tracking down display problems on other devices. */
function diagnosticsHTML() {
  const o = [];
  try {
    const r = canvas.getBoundingClientRect();
    const cs = getComputedStyle(canvas);
    o.push(
      statRow('Canvas', `${canvas.width}×${canvas.height} px`),
      statRow(
        'On screen',
        `${Math.round(r.width)}×${Math.round(r.height)} at ${Math.round(r.x)},${Math.round(r.y)}`,
      ),
      statRow('Canvas style', `${cs.display} ${cs.visibility} op ${cs.opacity}`),
      statRow('Window', `${innerWidth}×${innerHeight} @${(devicePixelRatio || 1).toFixed(2)}`),
    );
    const t = document.elementFromPoint(innerWidth / 2, innerHeight / 3);
    o.push(statRow('Topmost there', t ? t.id || t.tagName.toLowerCase() : 'none'));
    const v = ctx.getImageData((canvas.width / 2) | 0, (canvas.height / 3) | 0, 1, 1).data;
    o.push(statRow('Canvas pixel', `${v[0]},${v[1]},${v[2]},${v[3]}`));
    const w = fieldCtx.getImageData((W / 2) | 0, (H / 3) | 0, 1, 1).data;
    o.push(statRow('Field pixel', `${w[0]},${w[1]},${w[2]}`));
    let bad = 0;
    for (let i = 0; i < N; i += 7) {
      if (!Number.isFinite(gas[i]) || !Number.isFinite(heat[i])) {
        bad++;
      }
    }
    o.push(statRow('Bad field cells', bad));
    o.push(
      statRow('Grid', `${W}×${H}`),
      statRow('Frames drawn', framesDrawn),
      statRow('Lost', `${!!ctx.isContextLost?.()} / ${!!fieldCtx.isContextLost?.()}`),
      statRow('Full screen', `${isFullscreen} / ${!!document.fullscreenElement}`),
    );
  } catch (e) {
    o.push(statRow('Diag error', e.message));
  }
  return (
    '<div style="border-top:1px solid #556;margin-top:4px;padding-top:4px;color:#9fd">' +
    o.join('') +
    '</div>'
  );
}

/** Is the panel folded down to its header, which shows only the star count? */
let folded = readStored('starbirth-statsmin') === '1';

/** Fold the panel down to its header, or open it. The choice is remembered. */
function foldStats(fold) {
  folded = fold;
  writeStored('starbirth-statsmin', fold ? '1' : '0');
  updateStats();
}

$('statsFold').addEventListener('click', () => foldStats(!folded));

// The body is rebuilt several times a second, too often for a click to land, so listen for the release instead
$('statsBody').addEventListener('pointerup', () => {
  showDiagnostics = !showDiagnostics;
  updateStats();
});

/** Refresh the stats panel. Lines for special objects appear only once there is something to count. */
export function updateStats() {
  const el = $('stats');
  el.style.display = settings.showStats ? '' : 'none';
  if (!settings.showStats) {
    return;
  }
  el.classList.toggle('folded', folded);
  $('statsFold').setAttribute('aria-expanded', String(!folded));
  $('statsCount').textContent = world.stars.length;
  if (folded) {
    return; // nothing else shows, so skip the counting
  }
  const m = measure();
  const mx = Math.max(1, ...m.cnt);
  const extra = [
    ['Black holes', m.holes, m.holes + (m.rogues ? ` (${m.rogues} rogue)` : '')],
    ['White holes', m.whites],
    ['Mergers', m.mergers],
    ['Black–white collisions', m.clashes],
    ['Hole mass', m.holes || m.whites, m.holeMass.toFixed(0)],
    ['Pulsars', m.pulsars],
    ['Magnetars', m.mags],
    ['White dwarfs', m.wds],
    ['Kilonovas', m.kilonovas],
    ['Neutron star mergers', m.nsMerged],
    ['Jet-triggered stars', m.jetBorn],
    ['Nebula-triggered stars', m.pnBorn],
    ['White dwarfs swallowed', m.wdEaten],
    ['White dwarf supernovae', m.wdSNs],
    ['White dwarf mergers', m.wdMerged],
    ['White dwarfs torn apart', m.wdTorn],
    ['White dwarf outbursts', m.outbursts],
    ['Star mergers', m.starsMerged],
    ['Stars born between nebulae', m.seamBorn],
  ];
  const bar = (name, n, color) =>
    `<div class="cls"><span>${name}</span><i style="width:${(n / mx) * 100}%;background:${color}"></i><span>${n}</span></div>`;
  $('statsBody').innerHTML =
    statRow('Star mass', m.starMass.toFixed(2)) +
    statRow('Gas mass', m.gasMass.toFixed(1)) +
    statRow('Mean temperature', m.temp.toFixed(2)) +
    extra
      .filter(([, n]) => n)
      .map(([k, n, text = n]) => statRow(k, text))
      .join('') +
    SPECTRAL_CLASSES.map((c, k) => bar(c.name, m.cnt[k], c.color)).join('') +
    (settings.cull ? '' : bar('RG', m.giants, '#ff5a3a')) +
    (showDiagnostics ? diagnosticsHTML() : '');
}
