/**
 * The panel's tabs.
 */
import { showSettingsText } from './controls.js';
import { $ } from './dom.js';
import { writeStored } from './storage.js';

/** The panel's tabs, in order. */
const TABS = ['play', 'gas', 'stars', 'objects', 'look', 'save'];

/** The open tab. */
export let tab = 'play';

/** Open a tab, and remember it for next time. */
export function setTab(t, focus) {
  if (!TABS.includes(t)) {
    return;
  }
  tab = t;
  for (const n of TABS) {
    const b = $('tab-' + n);
    const on = n === t;
    b.setAttribute('aria-selected', on);
    b.tabIndex = on ? 0 : -1;
    $('tp-' + n).hidden = !on;
  }
  if (t === 'save') {
    showSettingsText();
  }
  if (focus) {
    $('tab-' + t).focus();
  }
  writeStored('starbirth-tab', t);
}

$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[role=tab]');
  if (b) {
    setTab(b.id.slice(4));
  }
});

$('tabs').addEventListener('keydown', (e) => {
  const k = TABS.indexOf(tab);
  let n = -1;
  if (e.key === 'ArrowRight') {
    n = (k + 1) % TABS.length;
  } else if (e.key === 'ArrowLeft') {
    n = (k + TABS.length - 1) % TABS.length;
  } else if (e.key === 'Home') {
    n = 0;
  } else if (e.key === 'End') {
    n = TABS.length - 1;
  }
  if (n >= 0) {
    e.preventDefault();
    setTab(TABS[n], true);
  }
});
