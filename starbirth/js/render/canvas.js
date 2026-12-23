/**
 * The visible canvas and small drawing helpers.
 */
import { H, W } from '../grid.js';
import { settings } from '../settings.js';
import { $ } from '../ui/dom.js';

/** Draw something and, when wrapping, draw it again on the far side of any edge it overlaps. */
export function drawWrapped(x, y, rad, fn) {
  fn(x, y);
  if (!settings.wrap) {
    return;
  }
  const xs = [0];
  const ys = [0];
  if (x - rad < 0) {
    xs.push(W);
  }
  if (x + rad > W) {
    xs.push(-W);
  }
  if (y - rad < 0) {
    ys.push(H);
  }
  if (y + rad > H) {
    ys.push(-H);
  }
  for (const a of xs) {
    for (const b of ys) {
      if (a || b) {
        fn(x + a, y + b);
      }
    }
  }
}

/** The visible canvas. */
export const canvas = $('cv');
export const ctx = canvas.getContext('2d');

/** The box around the canvas, which goes full screen. */
export const stage = $('stage');

/**
 * Match the canvas to its size on screen. Very large screens are capped, since the field is smooth and extra
 * pixels only cost time.
 */
function fitCanvas() {
  const r = canvas.getBoundingClientRect();
  let d = Math.min(2, devicePixelRatio || 1);
  const px = r.width * r.height * d * d;

  // The field is smooth anyway; extra pixels only cost time
  if (px > 2.2e6) {
    d *= Math.sqrt(2.2e6 / px);
  }
  const w = Math.max(1, (r.width * d) | 0);
  const h = Math.max(1, (r.height * d) | 0);
  if (canvas.width !== w) {
    canvas.width = w;
  }
  if (canvas.height !== h) {
    canvas.height = h;
  }
}

new ResizeObserver(fitCanvas).observe(canvas);

fitCanvas();

/** Fill a circle with the current fill style. */
export function fillCircle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.283);
  ctx.fill();
}
