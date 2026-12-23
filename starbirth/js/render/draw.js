/**
 * Draws each frame: the gas field, then every layer on top of it.
 */
import { K } from '../constants.js';
import {
  H,
  N,
  W,
  cellDown,
  cellRight,
  gas,
  heat,
  onGridResize,
  smoothGas,
  swirlX,
  swirlY,
  vx,
  vy,
} from '../grid.js';
import { canvas, ctx, drawWrapped } from './canvas.js';
import { hazeB, hazeG, hazeR, ramp, voidB, voidG, voidR } from './colors.js';
import { drawCollisions, drawHoles, drawWhiteHoles } from './holes.js';
import { drawObjects, drawPulsars } from './objects.js';
import { drawGlowingStars, drawPlainStars } from './stars.js';
import { settings } from '../settings.js';
import { showError } from '../ui/errors.js';
import { erase, pointer, tool } from '../ui/tools.js';
import { world } from '../world.js';

/** The field is painted here at one pixel per cell, then stretched over the visible canvas. */
const fieldCanvas = document.createElement('canvas');
export const fieldCtx = fieldCanvas.getContext('2d', { willReadFrequently: true });

/** Pixels of the field image. */
let fieldImage;

onGridResize(() => {
  fieldCanvas.width = W;
  fieldCanvas.height = H;
  fieldImage = fieldCtx.createImageData(W, H);
});

/** Draw one frame. Each layer is guarded separately, so an error in one can't blank the whole picture. */
export function draw() {
  // Canvas pixels per grid cell
  const sx = canvas.width / W;
  const sy = canvas.height / H;
  const layer = (name, fn) => {
    try {
      fn(sx, sy);
    } catch (e) {
      showError(name, e);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };
  layer('gas field', drawField);
  layer('stars', () => {
    if (settings.showVec) {
      drawVectors(sx, sy);
    }
    if (settings.glow) {
      drawGlowingStars(sx, sy);
    } else {
      drawPlainStars(sx, sy);
    }
    if (settings.showQuad) {
      ctx.strokeStyle = 'rgba(255,138,61,.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      traceQuad(world.stars, 0, 0, W, H, 0, sx, sy);
      ctx.stroke();
    }
  });
  if (world.pulsars.length) {
    layer('pulsars', drawPulsars);
  }
  if (
    world.nebulae.length ||
    world.whiteDwarfs.length ||
    world.jets.length ||
    world.magnetars.length ||
    world.holes.some((b) => b.q > 0)
  ) {
    layer('new objects', drawObjects);
  }
  layer('holes and overlays', () => {
    if (world.ripples.length) {
      drawRipples(sx, sy);
    }
    if (world.holes.length) {
      drawHoles(sx, sy);
    }
    if (world.whites.length) {
      drawWhiteHoles(sx, sy);
    }
    if (world.holes.some((b) => b.cw)) {
      drawCollisions(sx, sy);
    }
    if (pointer && tool !== 'hole') {
      drawBrush(sx, sy);
    }
  });
}

/** Paint gas and heat at one pixel per cell, then stretch that image over the canvas. */
function drawField() {
  const d = fieldImage.data;
  const op = settings.opacity;
  const con = settings.showContour;
  const hs = K.heatShow;
  const g_ = gas;
  const h_ = heat;
  const de = smoothGas;
  const rp = ramp;
  const gS = -K.gasShow;
  const hS = K.hotShow;
  const gW = K.glow;
  const v0 = voidR;
  const v1 = voidG;
  const v2 = voidB;
  const m0 = hazeR;
  const m1 = hazeG;
  const m2 = hazeB;
  for (let i = 0, j = 0, n = N; i < n; i++, j += 4) {
    // Temperature picks the color, on a 0 to 1 scale
    const g = g_[i];
    const h = h_[i];
    const T = h / (de[i] + 0.15);
    const tf = T / (T + hs);

    // Density sets brightness; heat adds a faint haze
    const li = ((tf * 255) | 0) * 3;
    const gi = Math.min(1, (1 - Math.exp(g * gS * (1 + hS * tf))) * op);
    const hg = gW * (1 - Math.exp(-h * 0.5));
    let r = v0 + rp[li] * gi + m0 * hg;
    let gg = v1 + rp[li + 1] * gi + m1 * hg;
    let b = v2 + rp[li + 2] * gi + m2 * hg;
    if (con) {
      const l = (g * 6) | 0;
      if (l > 0 && (l !== ((gas[cellRight[i]] * 6) | 0) || l !== ((gas[cellDown[i]] * 6) | 0))) {
        r = r * 0.4 + 150;
        gg = gg * 0.4 + 210;
        b = b * 0.4 + 140;
      }
    }
    d[j] = r;
    d[j + 1] = gg;
    d[j + 2] = b;
    d[j + 3] = 255;
  }
  fieldCtx.putImageData(fieldImage, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = !con;
  ctx.drawImage(fieldCanvas, 0, 0, canvas.width, canvas.height);
}

/** Flow arrows. Length grows with speed, up to a cap, so slow drifts still show. */
function drawVectors(sx, sy) {
  ctx.strokeStyle = 'rgba(160,255,200,.85)';
  ctx.fillStyle = 'rgba(160,255,200,.85)';
  ctx.lineWidth = Math.max(1, sx * 0.35);
  ctx.beginPath();
  const st = 6;
  const mx = st * 0.9;
  for (let y = 3; y < H; y += st) {
    for (let x = 3; x < W; x += st) {
      const i = y * W + x;
      const u = vx[i] + swirlX[i];
      const v = vy[i] + swirlY[i];
      const sp = Math.hypot(u, v);
      if (sp < 1e-4) {
        continue;
      }
      const L = Math.min(mx, Math.sqrt(sp) * K.vecS);
      const ux = u / sp;
      const uy = v / sp;
      const a = x * sx;
      const b = y * sy;
      const ex = a + ux * L * sx;
      const ey = b + uy * L * sy;
      const hh = Math.min(L * 0.4, 2) * sx;
      ctx.moveTo(a, b);
      ctx.lineTo(ex, ey);
      ctx.moveTo(ex - ux * hh - uy * hh * 0.6, ey - uy * hh + ux * hh * 0.6);
      ctx.lineTo(ex, ey);
      ctx.lineTo(ex - ux * hh + uy * hh * 0.6, ey - uy * hh - ux * hh * 0.6);
    }
  }
  ctx.stroke();
}

/** Trace a quad tree over the stars: each box splits in four until it holds four stars or fewer. */
function traceQuad(list, x, y, w, h, depth, sx, sy) {
  ctx.rect(x * sx, y * sy, w * sx, h * sy);
  if (list.length <= 4 || depth > 7) {
    return;
  }
  const hw = w / 2;
  const hh = h / 2;
  const q = [[], [], [], []];
  for (const s of list) {
    q[(s.x >= x + hw ? 1 : 0) + (s.y >= y + hh ? 2 : 0)].push(s);
  }
  for (let k = 0; k < 4; k++) {
    traceQuad(q[k], x + (k & 1 ? hw : 0), y + (k & 2 ? hh : 0), hw, hh, depth + 1, sx, sy);
  }
}

/** Thin expanding rings from mergers and collisions. */
function drawRipples(sx, sy) {
  ctx.lineWidth = Math.max(1, sx * 0.6);
  for (const w of world.ripples) {
    const fd = 1 - w.r / w.max;
    ctx.strokeStyle = `rgba(190,215,255,${(0.35 * fd).toFixed(3)})`;
    drawWrapped(w.x, w.y, w.r, (x, y) => {
      ctx.beginPath();
      ctx.arc(x * sx, y * sy, w.r * sx, 0, 6.283);
      ctx.stroke();
    });
  }
}

/** Outline of the brush under the pointer: red when removing. */
function drawBrush(sx, sy) {
  ctx.strokeStyle = erase ? 'rgba(255,120,120,.8)' : 'rgba(255,255,255,.5)';
  ctx.beginPath();
  ctx.arc(pointer.x * sx, pointer.y * sy, settings.brush * sx, 0, 6.283);
  ctx.stroke();
}
