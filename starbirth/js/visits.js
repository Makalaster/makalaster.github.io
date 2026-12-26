/**
 * Counts visits and a few actions with GoatCounter (https://www.goatcounter.com), which uses no cookies.
 *
 * Only the public site counts. Copies, local servers and ?debug never load GoatCounter or send anything, and neither
 * does a browser where counting has been switched off in the Save tab. Starbirth works the same if it is blocked.
 *
 * This file is part of the app, so its name avoids words like "analytics" that some ad blockers refuse to load.
 *
 * Keep what is counted here in step with what visitors are told: "Visit counting" in index.html and README.md.
 */
/** The one address that counts, so that copies of the project don't add to its numbers. */
const COUNTED_HOST = 'makalaster.github.io';

const COUNTER = 'https://makalaster.goatcounter.com/count';

const COUNTER_SCRIPT = 'https://gc.zgo.at/count.js';

/** Actions that are counted, by the name GoatCounter shows. Each counts at most once per visit. */
const ACTIONS = {
  'full-screen': 'Went full screen',
  'drifting-waves': 'Turned on Drifting waves',
  'black-hole': 'Placed a black hole',
  'one-minute': 'Stayed a minute',
  'ko-fi': 'Tapped the Ko-fi link',
};

/** Is this visit being counted? */
let counting = false;

/** Has GoatCounter been loaded, or is it about to be? */
let loaded = false;

/** Actions already counted on this visit. */
const counted = new Set();

/** What happened before GoatCounter finished loading. */
let waiting = [];

/** Send one visit or action, or hold it until GoatCounter has loaded. */
function send(details) {
  if (!counting) {
    return;
  }
  if (!window.goatcounter?.count) {
    waiting.push(details);
    return;
  }
  try {
    window.goatcounter.count(details);
  } catch {
    // GoatCounter checks browser storage, which can be blocked. Counting is never worth an error.
  }
}

/** Count an action from the list above. Does nothing unless visits are being counted. */
export function countAction(name) {
  if (counting && !counted.has(name)) {
    counted.add(name);
    send({ path: name, title: ACTIONS[name], event: true });
  }
}

/** Load GoatCounter, count the visit, and send anything that happened meanwhile. */
function loadCounter() {
  // Switched off while the tab was still in the background? Then wait to be switched on again.
  if (!counting) {
    loaded = false;
    return;
  }

  // Visits are counted below, not by GoatCounter itself, so that errors can be caught and the page name set.
  window.goatcounter = { no_onload: true };
  const script = document.createElement('script');
  script.async = true;
  script.src = COUNTER_SCRIPT;
  script.dataset.goatcounter = COUNTER;
  script.onload = () => {
    // GoatCounter would send everything after ? in the address. Keep only a label for the link that was followed.
    const { get_data: getData } = window.goatcounter;
    const ref = new URLSearchParams(location.search).get('ref');
    window.goatcounter.get_data = (details) => ({
      ...getData(details),
      q: ref ? `?ref=${encodeURIComponent(ref)}` : '',
    });
    const held = waiting;
    waiting = [];
    held.forEach(send);
  };
  document.head.append(script);
  send({ path: location.pathname });
}

/** Run something once the page is being looked at; a tab opened in the background isn't a visit yet. */
function whenVisible(run) {
  if (document.visibilityState === 'visible') {
    run();
  } else {
    document.addEventListener('visibilitychange', () => whenVisible(run), { once: true });
  }
}

/** Runs until the page has been on screen for a minute. */
let minuteTimer = 0;

/** Count a minute of the page being on screen. */
function timeMinute() {
  if (minuteTimer) {
    return;
  }
  let seconds = 0;
  minuteTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && ++seconds >= 60) {
      clearInterval(minuteTimer);
      countAction('one-minute');
    }
  }, 1000);
}

/** Can this page count at all? Only the public site can. */
export function canCount() {
  return location.hostname === COUNTED_HOST && !new URLSearchParams(location.search).has('debug');
}

/** Start or stop counting. The visit itself is counted once, the first time this is switched on. */
export function setCounting(on) {
  counting = on && canCount();
  if (!counting) {
    waiting = [];
  } else if (!loaded) {
    loaded = true;
    whenVisible(loadCounter);
    timeMinute();
  }
}
