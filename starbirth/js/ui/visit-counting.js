/**
 * The visit counting section of the Save tab, and the footer line that points to it. Both stay hidden wherever
 * visits aren't counted.
 */
import { canCount, countAction, setCounting } from '../analytics.js';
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

$('countingMore').onclick = () => {
  setTab('save');
  $('counting').scrollIntoView({ block: 'center' });
  $('countMe').focus({ preventScroll: true });
};
