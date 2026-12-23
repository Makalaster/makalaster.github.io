/**
 * Shows errors on screen, so one bad frame never stops the animation silently.
 */
import { stage } from '../render/canvas.js';
import { $ } from './dom.js';

/** Errors already shown, with how often each has happened. */
const errorsSeen = new Map();

/** Show an error in a box over the field. Repeats are counted, not shown again. */
export function showError(where, e) {
  const msg = String((e && e.message) || e || '');

  // Harmless browser warning
  if (/ResizeObserver loop/.test(msg)) {
    return;
  }
  const key = where + ': ' + msg;
  if (errorsSeen.has(key)) {
    errorsSeen.set(key, errorsSeen.get(key) + 1);
    return;
  }
  if (errorsSeen.size >= 5) {
    return;
  }
  const st = ((e && e.stack) || '')
    .split('\n')
    .filter((l) => /:\d+:\d+/.test(l))
    .slice(0, 2)
    .map((l) => '   ' + l.trim())
    .join('\n');
  errorsSeen.set(key, 1);
  try {
    let d = $('errBox');
    if (!d) {
      d = document.createElement('div');
      d.id = 'errBox';
      d.style.cssText =
        'position:absolute;left:8px;top:8px;right:8px;z-index:99;background:rgba(120,0,20,.92);color:#fff;font:12px/1.4 system-ui,sans-serif;padding:8px 10px;border-radius:8px;white-space:pre-wrap;max-height:45%;overflow:auto';
      d.onclick = () => {
        d.remove();
      };
      stage.appendChild(d);
    }
    d.textContent =
      'Starbirth hit ' +
      errorsSeen.size +
      ' error' +
      (errorsSeen.size > 1 ? 's' : '') +
      ' (tap to hide):\n' +
      [...errorsSeen.keys()].map((k) => '• ' + k).join('\n') +
      (st ? '\n' + st : '');
  } catch (err) {
    console.error(err);
  }
}

window.addEventListener('error', (e) => showError('page', e.error || e.message));

window.addEventListener('unhandledrejection', (e) => showError('promise', e.reason));
