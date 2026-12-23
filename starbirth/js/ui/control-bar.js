/**
 * The full-screen control bar. Each control drives the matching one in the panel, so every side effect stays in one place.
 */
import { BAR_ITEMS, BAR_PAGES, COLORS, PALETTES, SHORT_LABELS, SLIDERS, TOGGLES } from '../config.js';
import { step } from '../physics/step.js';
import { DEFAULTS, settings } from '../settings.js';
import { formatValue, isCurved, usePalette } from './controls.js';
import { $ } from './dom.js';
import { randomize } from './randomize.js';
import { erase, paused, setErase, setPause, setTool, tool } from './tools.js';

$('fsPause').onclick = () => setPause(!paused);

/** Panel button behind each "New field" item. */
const FIELD_BUTTONS = { neb: 'gNeb', star: 'gStar', bar: 'gBar', bang: 'gBang', flat: 'reset' };

/** Label for a bar item. */
const barLabel = ({ id, label }) => {
  if (label) {
    return label;
  }
  const k = id.slice(3);
  return SHORT_LABELS[k] || (id.startsWith('sl:') ? SLIDERS[k].label : TOGGLES[k].label);
};

/** Build the checklist of bar items in the Look tab. */
export function buildBarChooser() {
  const on = new Set(settings.fsItems);
  const box = (f) =>
    `<label class="ck"><input type="checkbox" data-fs="${f.id}"${on.has(f.id) ? ' checked' : ''}>${barLabel(f)}</label>`;
  $('fsChoose').innerHTML = BAR_PAGES.map((pg) => {
    const items = BAR_ITEMS.filter((f) => f.page === pg);
    const cats = [...new Set(items.map((f) => f.group).filter(Boolean))];
    return (
      `<div class="fsgrp"><b>${pg}</b>` +
      (cats.length
        ? cats
            .map(
              (c) =>
                `<i class="fscat">${c}</i><div class="cks">${items
                  .filter((f) => f.group === c)
                  .map(box)
                  .join('')}</div>`,
            )
            .join('')
        : `<div class="cks">${items.map(box).join('')}</div>`) +
      '</div>'
    );
  }).join('');
}

$('fsChoose').addEventListener('change', (e) => {
  const id = e.target.dataset?.fs;
  if (!id) {
    return;
  }
  const set = new Set(settings.fsItems);
  if (e.target.checked) {
    set.add(id);
  } else {
    set.delete(id);
  }
  settings.fsItems = BAR_ITEMS.map((f) => f.id).filter((x) => set.has(x));
  buildBar();
});

$('fsDefault').onclick = () => {
  settings.fsItems = [...DEFAULTS.fsItems];
  buildBarChooser();
  buildBar();
};

/** HTML for one control on the bar. */
function barControlHTML(f) {
  const { id } = f;
  const [kind, k] = id.split(':');
  if (kind === 'sl') {
    const a = isCurved(k)
      ? 'min="0" max="1000" step="1"'
      : `min="${SLIDERS[k].min}" max="${SLIDERS[k].max}" step="${SLIDERS[k].step}"`;
    return `<label class="fsl">${SLIDERS[k].label}<output data-o="${k}"></output><input type="range" data-sl="${k}" ${a}></label>`;
  }
  return `<button data-fi="${id}">${barLabel(f)}</button>`;
}

/** The page being shown. */
export let barPage = 0;

/** Build the bar's pages from the chosen items. */
export function buildBar() {
  const on = new Set(settings.fsItems);
  const pages = BAR_PAGES.map((pg) => [pg, BAR_ITEMS.filter((f) => f.page === pg && on.has(f.id))]).filter(
    (p) => p[1].length,
  );
  $('fsPages').innerHTML =
    pages
      .map(([pg, items]) => `<div class="fspg" data-pg="${pg}">${items.map(barControlHTML).join('')}</div>`)
      .join('') || '<div class="fspg" data-pg="Controls"></div>';
  const n = $('fsPages').children.length;
  $('fsDots').innerHTML = '<i></i>'.repeat(n);
  $('fsPrev').hidden = $('fsNext').hidden = n < 2;
  barPage = Math.min(barPage, n - 1);
  requestAnimationFrame(() => goToPage(barPage, true));
  refreshBar();
}

/** Scroll to a page, wrapping around at the ends. */
export function goToPage(i, instant) {
  const c = $('fsPages');
  const n = c.children.length;
  if (!n) {
    return;
  }
  barPage = (i + n) % n;
  c.scrollTo({ left: barPage * c.clientWidth, behavior: instant ? 'auto' : 'smooth' });
  markPage();
}

/** Update the page dots and title. */
function markPage() {
  const c = $('fsPages');
  [...$('fsDots').children].forEach((d, j) => d.classList.toggle('on', j === barPage));
  $('fsTitle').textContent = c.children[barPage]?.dataset.pg || '';
}

$('fsPages').addEventListener(
  'scroll',
  () => {
    const c = $('fsPages');
    const i = Math.round(c.scrollLeft / Math.max(1, c.clientWidth));
    if (i !== barPage) {
      barPage = i;
      markPage();
    }
  },
  { passive: true },
);

$('fsPrev').onclick = () => goToPage(barPage - 1);

$('fsNext').onclick = () => goToPage(barPage + 1);

$('fsPill2').onclick = () => setPause(!paused);

/** Bring the bar's controls in line with the settings. */
export function refreshBar() {
  const bar = $('fsPages');
  if (!bar) {
    return;
  }
  for (const el of bar.querySelectorAll('[data-sl]')) {
    const k = el.dataset.sl;
    el.value = $('s_' + k).value;
    el.disabled = $('s_' + k).disabled;
  }
  for (const o of bar.querySelectorAll('[data-o]')) {
    o.textContent = formatValue(o.dataset.o, settings[o.dataset.o]);
  }
  for (const b of bar.querySelectorAll('[data-fi]')) {
    const [kind, k] = b.dataset.fi.split(':');
    if (kind === 'tool') {
      b.setAttribute('aria-pressed', tool === k);
    } else if (kind === 'erase') {
      b.setAttribute('aria-pressed', erase);
    } else if (kind === 'tg') {
      b.setAttribute('aria-pressed', !!settings[k]);
      if (k === 'oGas') {
        b.disabled = settings.conserve;
      }
    }
  }
}

$('fsPages').addEventListener('input', (e) => {
  const k = e.target.dataset?.sl;
  if (!k) {
    return;
  }
  const p = $('s_' + k);
  p.value = e.target.value;
  p.dispatchEvent(new Event('input'));
});

$('fsPages').addEventListener('click', (e) => {
  const id = e.target.closest('[data-fi]')?.dataset.fi;
  if (!id) {
    return;
  }
  const [kind, k] = id.split(':');
  if (kind === 'tool') {
    setTool(k);
  } else if (kind === 'gen') {
    $(FIELD_BUTTONS[k]).click();
  } else if (id === 'step') {
    setPause(true);
    step();
  } else if (id === 'erase') {
    setErase(!erase);
  } else if (kind === 'tg') {
    $('c_' + k).click();
  } else if (kind === 'rand') {
    randomize();
  } else if (kind === 'pal') {
    const names = Object.keys(PALETTES);
    const cur = names.findIndex((n) => PALETTES[n].every((c, i) => c === settings[Object.keys(COLORS)[i]]));
    usePalette(names[(cur + 1) % names.length]);
  }
  refreshBar();
});
