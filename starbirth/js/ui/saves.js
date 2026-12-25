/**
 * Copying, applying, restoring and remembering settings.
 */
import { buildNeighbors } from '../grid.js';
import { buildColorRamp } from '../render/colors.js';
import { DEFAULTS, loadSettings, settings } from '../settings.js';
import { syncUI } from './controls.js';
import { $ } from './dom.js';
import { readStored, readStoredJSON, removeStored, writeStored } from './storage.js';
import { tool } from './tools.js';
import { VERSION } from '../version.js';

$('copyP').onclick = async (e) => {
  const t = JSON.stringify(settings);
  $('preset').value = t;
  try {
    await navigator.clipboard.writeText(t);
    e.target.textContent = 'Copied';
  } catch {
    $('preset').select();
    e.target.textContent = 'Select + copy';
  }
  setTimeout(() => (e.target.textContent = 'Copy settings'), 1500);
};

/** Load settings and update everything that depends on them; used by Apply, Restore, Undo and Reset. */
export function applySettings(o) {
  loadSettings(o);
  buildNeighbors();
  buildColorRamp();
  syncUI();
}

/** The settings last applied from the text box. */
let lastLoaded = null;
let lastLoadedAt = null;

{
  const j = readStoredJSON('starbirth-lastsave');
  if (j?.P) {
    lastLoaded = j.P;
    lastLoadedAt = j.at;
  }
}

/** Short date and time, like "Dec 23, 9:49 AM". */
const whenText = (at) =>
  new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Show when settings were last loaded. */
function showLastLoaded() {
  $('restoreP').disabled = !lastLoaded;
  $('lastInfo').textContent = lastLoaded
    ? 'Last loaded ' + (lastLoadedAt ? whenText(lastLoadedAt) : 'earlier') + '.'
    : 'No saved settings loaded yet.';
}

/** Ask for a second tap: the first arms the button for three seconds, the second runs `fn`. */
function confirmTap(b, label, fn) {
  if (b.dataset.armed) {
    delete b.dataset.armed;
    clearTimeout(b._t);
    fn();
    return;
  }
  b.dataset.armed = 1;
  b.textContent = 'Tap again to confirm';
  b._t = setTimeout(() => {
    delete b.dataset.armed;
    b.textContent = label;
  }, 3000);
}

/** Show a short message on a button, then put its label back. */
function flashLabel(b, msg, label) {
  b.textContent = msg;
  setTimeout(() => (b.textContent = label), 1500);
}

$('applyP').onclick = (e) => {
  const b = e.target;
  try {
    const o = JSON.parse($('preset').value);
    applySettings(o);
    lastLoaded = structuredClone(settings);
    lastLoadedAt = Date.now();
    writeStored('starbirth-lastsave', JSON.stringify({ P: lastLoaded, at: lastLoadedAt }));
    showLastLoaded();
    flashLabel(b, 'Applied', 'Apply pasted');
  } catch {
    flashLabel(b, 'Not valid JSON', 'Apply pasted');
  }
};

$('remember').onchange = (e) => {
  remember = e.target.checked;
  writeStored(REMEMBER_KEY, remember ? '1' : '0');
  if (remember) {
    lastSavedText = '';
    saveRemembered();
  } else {
    removeStored(SETTINGS_KEY);
    rememberedAt = null;
  }
  showRemember();
};

$('forgetP').onclick = (e) => {
  const b = e.target;
  confirmTap(b, 'Forget saved settings', () => {
    removeStored(
      SETTINGS_KEY,
      'starbirth-lastsave',
      'starbirth-tab',
      'starbirth-fsmin',
      'starbirth-statsmin',
    );
    rememberedAt = null;
    lastLoaded = null;
    lastLoadedAt = null;
    markSaved();
    showLastLoaded();
    showRemember();
    $('rememberInfo').textContent =
      'Forgotten. Your current settings stay for now' +
      (remember ? ' and will be saved again when you change something.' : '.');
    flashLabel(b, 'Forgotten', 'Forget saved settings');
  });
};

$('restoreP').onclick = (e) => {
  const b = e.target;
  if (!lastLoaded) {
    return;
  }
  confirmTap(b, 'Restore last loaded', () => {
    applySettings(lastLoaded);
    flashLabel(b, 'Restored', 'Restore last loaded');
  });
};

$('defaultP').onclick = (e) => {
  const b = e.target;
  confirmTap(b, 'Reset to defaults', () => {
    applySettings(DEFAULTS);
    flashLabel(b, 'Defaults restored', 'Reset to defaults');
  });
};

showLastLoaded();

/** Where settings are kept in local storage. */
const SETTINGS_KEY = 'starbirth-settings';
const REMEMBER_KEY = 'starbirth-remember';

/** Should settings be remembered? */
export let remember = readStored(REMEMBER_KEY) !== '0';
let rememberedAt = null;

/** Settings as last saved, to skip saving when nothing changed. */
let lastSavedText = '';

/** Treat the current settings as already saved. */
export function markSaved() {
  lastSavedText = JSON.stringify({ P: settings, tool });
}

/** Settings remembered from an earlier visit, or null. */
export function readRemembered() {
  const j = readStoredJSON(SETTINGS_KEY);
  if (!j?.P) {
    return null;
  }
  rememberedAt = j.at;
  return j;
}

/** Save the settings if they have changed. */
function saveRemembered() {
  if (!remember) {
    return;
  }
  const j = JSON.stringify({ P: settings, tool });
  if (j === lastSavedText) {
    return;
  }
  lastSavedText = j;
  rememberedAt = Date.now();
  writeStored(SETTINGS_KEY, JSON.stringify({ P: settings, tool, at: rememberedAt }));
  showRemember();
}

/** Update the "Remember settings" section. */
export function showRemember() {
  $('remember').checked = remember;
  $('forgetP').disabled = !rememberedAt && !lastLoaded;
  $('rememberInfo').textContent = !remember
    ? 'Not remembering. Settings reset to defaults next time.'
    : rememberedAt
      ? 'Saved ' + whenText(rememberedAt) + '.'
      : 'Nothing saved yet.';
}

setInterval(saveRemembered, 1500);

addEventListener('pagehide', saveRemembered);

$('version').textContent = `Starbirth ${VERSION}`;
