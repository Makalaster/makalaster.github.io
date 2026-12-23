/**
 * Remembering things in this browser. Every call is safe when storage is unavailable.
 */

/** Read a stored value, or null. Browsers can block storage (private windows, embedded pages), so nothing here may throw. */
export function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Read a stored value as JSON, or null if it is missing or damaged. */
export function readStoredJSON(key) {
  try {
    return JSON.parse(readStored(key));
  } catch {
    return null;
  }
}

/** Store a value. Without storage the app still works; it just won't remember. */
export function writeStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked or full. Starbirth still works; it just won't remember.
  }
}

/** Forget stored values. */
export function removeStored(...keys) {
  try {
    for (const k of keys) {
      localStorage.removeItem(k);
    }
  } catch {
    // Storage is blocked, so there is nothing to forget.
  }
}
