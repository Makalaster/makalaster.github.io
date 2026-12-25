/**
 * The full-screen control bar. Each control drives the matching one in the panel, so every side effect stays in one place.
 */
import { BAR_ITEMS, BAR_PAGES, COLORS, PALETTES, SHORT_LABELS, SLIDERS, TOGGLES } from '../config.js';
import { step } from '../physics/step.js';
import { DEFAULTS, settings } from '../settings.js';
import { CHEVRON, formatValue, isCurved, usePalette } from './controls.js';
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

/** The folding groups of the checklist: one for each page of the bar, with the long Settings page split by topic. */
const CHOOSER_GROUPS = Object.entries(Object.groupBy(BAR_ITEMS, (f) => f.group || f.page));

$('fsChoose').innerHTML = CHOOSER_GROUPS.map(
  ([name, items]) =>
    `<details class="group fsgrp"><summary>${name}<span class="count"></span>${CHEVRON}</summary><div class="cks">` +
    items
      .map((f) => `<label class="ck"><input type="checkbox" data-fs="${f.id}">${barLabel(f)}</label>`)
      .join('') +
    '</div></details>',
).join('');

/** Tick the checklist in the Look tab to match the bar, and count what is on in each group. */
export function updateBarChooser() {
  const on = new Set(settings.fsItems);
  for (const group of $('fsChoose').children) {
    const boxes = [...group.querySelectorAll('input')];
    for (const box of boxes) {
      box.checked = on.has(box.dataset.fs);
    }
    group.querySelector('.count').textContent = `${boxes.filter((b) => b.checked).length} of ${boxes.length}`;
  }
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
  updateBarChooser();
  buildBar();
});

$('fsDefault').onclick = () => {
  settings.fsItems = [...DEFAULTS.fsItems];
  updateBarChooser();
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
let barPage = 0;

/** How many pages the bar has, not counting the copies at its ends. */
let pageCount = 0;

/**
 * Where the arrows are sliding the bar to, counted in page widths from its left edge, or null. Until it gets
 * there, the title already names that page.
 */
let slideTo = null;

/** Width of a page when the bar was last placed. If it differs from the real width, the position is out of date. */
let pageWidth = 0;

/**
 * Build the bar's pages from the chosen items. So that it can circle round, a copy of the last page sits before
 * the first and a copy of the first after the last. A bar that stops on a copy moves to the real page (see settle),
 * which looks the same. So page 0 is one page width from the left edge.
 */
export function buildBar() {
  const on = new Set(settings.fsItems);
  const pages = BAR_PAGES.map((name) => ({
    name,
    items: BAR_ITEMS.filter((f) => f.page === name && on.has(f.id)),
  })).filter((page) => page.items.length);
  if (!pages.length) {
    pages.push({ name: 'Controls', items: [] });
  }
  pageCount = pages.length;
  const pageHTML = ({ name, items }) =>
    `<div class="fspg" data-pg="${name}">${items.map(barControlHTML).join('')}</div>`;
  const bar = $('fsPages');
  bar.innerHTML = [pages.at(-1), ...pages, pages[0]].map(pageHTML).join('');

  // Screen readers and the Tab key should only meet each control once.
  for (const copy of [bar.firstElementChild, bar.lastElementChild]) {
    copy.ariaHidden = 'true';
    copy.hidden = pageCount < 2;
    for (const control of copy.querySelectorAll('button, input')) {
      control.tabIndex = -1;
    }
  }
  $('fsDots').innerHTML = '<i></i>'.repeat(pageCount);
  $('fsPrev').hidden = $('fsNext').hidden = pageCount < 2;
  barPage = Math.min(barPage, pageCount - 1);
  showPage();
  refreshBar();
}

/** The bar's position, in page widths from its left edge. */
const barPosition = () => $('fsPages').scrollLeft / Math.max(1, $('fsPages').clientWidth);

/** Where the current page sits, in page widths from the left edge. A lone page has no copy before it. */
const homePosition = () => (pageCount < 2 ? 0 : barPage + 1);

/** Move the bar to a position, in page widths. */
function scrollBar(position, behavior) {
  const bar = $('fsPages');
  bar.scrollTo({ left: position * bar.clientWidth, behavior });
}

/** Put the current page in view at once. */
function showPage() {
  slideTo = null;
  pageWidth = $('fsPages').clientWidth;
  scrollBar(homePosition(), 'instant');
  markPage();
}

/** Slide one page forward (1) or back (-1), circling round at the ends. */
function turnPage(direction) {
  if (pageCount < 2) {
    return;
  }
  const bar = $('fsPages');
  slideTo = homePosition() + direction;
  barPage = (barPage + direction + pageCount) % pageCount;

  // Still sliding from a tap that went past an end? Carry on from the same spot at the other end. Snapping
  // would pull a bar that is between pages to the nearest one, so it is off until the bar stops.
  const position = barPosition();
  if ((slideTo - position) * direction < 0) {
    bar.style.scrollSnapType = 'none';
    scrollBar(position - direction * pageCount, 'instant');
  }
  scrollBar(slideTo, 'smooth');
  markPage();
}

/** Update the page dots and title. */
function markPage() {
  [...$('fsDots').children].forEach((d, j) => d.classList.toggle('on', j === barPage));
  $('fsTitle').textContent = $('fsPages').children[barPage + 1].dataset.pg;
}

/** While a finger swipes, name whichever page fills most of the view. */
function followSwipe() {
  // A slide started by the arrows is already named, and a bar that has just been resized is about to be placed.
  if (slideTo !== null || pageCount < 2 || pageWidth !== $('fsPages').clientWidth) {
    return;
  }
  const page = (Math.round(barPosition()) - 1 + pageCount) % pageCount;
  if (page !== barPage) {
    barPage = page;
    markPage();
  }
}

/** Is a finger on the bar? */
let touching = false;

/** Once the bar has stopped, swap a copy at either end for the real page. */
function settle() {
  // Still held, or only paused on the way to where the arrows sent it.
  if (touching || (slideTo !== null && Math.abs(barPosition() - slideTo) > 0.02)) {
    return;
  }
  slideTo = null;
  followSwipe();
  $('fsPages').style.scrollSnapType = '';
  if (Math.abs(barPosition() - homePosition()) > 0.5) {
    scrollBar(homePosition(), 'instant');
  }
}

/** Waits for the bar to stop, in browsers that don't say when it has. */
let settleTimer = 0;

function settleSoon() {
  if (!('onscrollend' in window)) {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 150);
  }
}

$('fsPages').addEventListener(
  'scroll',
  () => {
    followSwipe();
    settleSoon();
  },
  { passive: true },
);

$('fsPages').addEventListener('scrollend', settle);

// A finger or mouse wheel takes over from a slide.
$('fsPages').addEventListener(
  'touchmove',
  () => {
    touching = true;
    slideTo = null;
  },
  { passive: true },
);

for (const type of ['touchend', 'touchcancel']) {
  $('fsPages').addEventListener(
    type,
    () => {
      touching = false;
      settleSoon();
    },
    { passive: true },
  );
}

$('fsPages').addEventListener('wheel', () => (slideTo = null), { passive: true });

// Opening the bar or turning the phone changes its width, so put the page back in view.
new ResizeObserver(() => {
  if ($('fsPages').clientWidth !== pageWidth) {
    showPage();
  }
}).observe($('fsPages'));

$('fsPrev').onclick = () => turnPage(-1);

$('fsNext').onclick = () => turnPage(1);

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
