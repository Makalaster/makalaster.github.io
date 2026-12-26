/**
 * The visit counting section of the Save tab, and the footer line that points to it. Both stay hidden wherever
 * visits aren't counted.
 */
import { canCount, countAction, setCounting } from '../visits.js';
import { $ } from './dom.js';
import { readStored, removeStored, writeStored } from './storage.js';
import { setTab } from './tabs.js';

/** GoatCounter's own opt-out: it sends nothing while this is stored as "t". */
const OPT_OUT = 'skipgc';

/** Explain visit counting, offer the switch, and count this visit unless it is off. */
export function startVisitCounting() {
  if (!canCount()) {
    return;
  }
  $('counting').hidden = $('countingNote').hidden = false;
  $('countMe').checked = readStored(OPT_OUT) !== 't';
  setCounting($('countMe').checked);
}

$('countMe').onchange = (e) => {
  if (e.target.checked) {
    removeStored(OPT_OUT);
  } else {
    writeStored(OPT_OUT, 't');
  }
  setCounting(e.target.checked);
};

$('kofi').addEventListener('click', () => countAction('ko-fi'));

/** How much of the top of the window the pinned field covers above the panel. Beside the panel, it covers nothing. */
function coveredByField() {
  const field = $('field').getBoundingClientRect();
  const panel = $('counting').getBoundingClientRect();
  return field.right > panel.left ? field.height + 10 : 0;
}

// The footer link opens the explanation, with its heading and switch at the top of the view.
$('countingMore').onclick = () => {
  const section = $('counting');
  setTab('save');
  section.querySelector('details').open = true;
  section.style.scrollMarginTop = `${coveredByField() + 12}px`;
  section.scrollIntoView({ block: 'start' });
  $('countMe').focus({ preventScroll: true });

  // It may have been in view already, so light it up briefly to show where to look.
  section.animate([{ backgroundColor: 'rgb(92 200 255 / 0.25)' }, { backgroundColor: 'transparent' }], 1200);
};
