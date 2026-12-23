/**
 * Black holes, white holes and their collisions.
 */
import { K } from '../constants.js';
import { H, W, shortest } from '../grid.js';
import { holeRadius } from '../physics/black-holes.js';
import { whiteHoleRadius } from '../physics/white-holes.js';
import { ctx, drawWrapped } from './canvas.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Draw the violet glow that builds up before a black hole and a white hole collide. */
export function drawCollisions(sx, sy) {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of world.holes) {
    if (!b.cw) {
      continue;
    }

    // Pulses faster as they close
    const k = Math.min(1, b.ct / K.csT);
    const fl = 0.7 + 0.3 * Math.sin(b.ct * (0.5 + 0.9 * k));
    const sz = 0.35 + 0.65 * (b.cs ?? 1);
    drawWrapped(b.cmx, b.cmy, 30, (mx, my) => {
      const x = mx * sx;
      const y = my * sy;
      const R = (7 + 16 * k) * sx * sz;
      const H = R * 2.4;

      // Wide violet halo
      const h = ctx.createRadialGradient(x, y, 0, x, y, H);
      h.addColorStop(0, `rgba(170,90,255,${(0.25 + 0.45 * k) * fl})`);
      h.addColorStop(0.5, `rgba(130,60,255,${(0.12 + 0.25 * k) * fl})`);
      h.addColorStop(1, 'rgba(100,40,255,0)');
      ctx.fillStyle = h;
      ctx.beginPath();
      ctx.arc(x, y, H, 0, 6.2832);
      ctx.fill();

      // Bright core fading through violet
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(255,245,255,${(0.35 + 0.65 * k) * fl})`);
      g.addColorStop(0.25, `rgba(215,150,255,${(0.45 + 0.5 * k) * fl})`);
      g.addColorStop(0.6, `rgba(160,80,255,${(0.3 + 0.45 * k) * fl})`);
      g.addColorStop(1, 'rgba(120,50,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, 6.2832);
      ctx.fill();
    });
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Draw black holes with their glow. Holes about to merge are drawn as one joined shape. */
export function drawHoles(sx, sy) {
  for (const b of world.holes) {
    const hr = holeRadius(b);
    b.rd = b.rd == null ? hr : b.rd + (hr - b.rd) * 0.1;
  }

  // Holes close enough to start reaching for each other are drawn together as one blended blob
  const grp = new Map();
  let gid = 0;
  const near = [];
  for (let i = 0; i < world.holes.length; i++) {
    for (let j = i + 1; j < world.holes.length; j++) {
      const A = world.holes[i];
      const B = world.holes[j];
      const S = A.rd + B.rd;
      const d = Math.hypot(shortest(B.x - A.x, W), shortest(B.y - A.y, H));
      if (d < K.mbFar * S) {
        const l = Math.max(0, Math.min(1, (K.mbFar * S - d) / ((K.mbFar - K.mbNear) * S)));
        near.push([A, B, l * l * (3 - 2 * l)]);
        const ga = grp.get(A);
        const gb = grp.get(B);
        if (ga == null && gb == null) {
          grp.set(A, gid);
          grp.set(B, gid++);
        } else if (ga == null) {
          grp.set(A, gb);
        } else if (gb == null) {
          grp.set(B, ga);
        } else if (ga !== gb) {
          for (const [h, g] of grp) {
            if (g === gb) {
              grp.set(h, ga);
            }
          }
        }
      }
    }
  }
  for (const b of world.holes) {
    drawWrapped(b.x, b.y, b.rd * 3.3 + (b.rogue ? 10 : 0), (bx, by) => {
      const re = b.rd * sx;
      const x = bx * sx;
      const y = by * sy;
      const d = b.dy;
      const fl = d ? 0.55 + 0.45 * Math.sin(b.age * 0.9) : 1;
      const glow = Math.min(1, (0.35 + b.feed * 0.08) * (1 - d) + d * fl);
      const c0 = d
        ? `rgba(${Math.round(255 - 75 * d)},${Math.round(214 + 16 * d)},${Math.round(150 + 105 * d)},${glow})`
        : `rgba(255,214,150,${glow})`;
      const c1 = d
        ? `rgba(${Math.round(255 - 130 * d)},${Math.round(140 + 60 * d)},${Math.round(60 + 195 * d)},${glow * 0.55})`
        : `rgba(255,140,60,${glow * 0.55})`;
      const g = ctx.createRadialGradient(x, y, re * 0.9, x, y, re * 3.2);
      g.addColorStop(0, c0);
      g.addColorStop(0.25, c1);
      g.addColorStop(1, 'rgba(255,90,40,0)');
      if (b.rogue) {
        const tl = ctx.createLinearGradient(x, y, x - b.vx * sx * 45, y - b.vy * sy * 45);
        tl.addColorStop(0, `rgba(255,170,90,${glow * 0.5})`);
        tl.addColorStop(1, 'rgba(255,120,60,0)');
        ctx.strokeStyle = tl;
        ctx.lineWidth = re * 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - b.vx * sx * 45, y - b.vy * sy * 45);
        ctx.stroke();

        // Rogue holes trail a faint tail
        ctx.lineCap = 'butt';
      }
      const e =
        b.wt != null
          ? (b.wA * Math.cos(b.wt * K.wW) + (b.wB || 0) * Math.sin(b.wt * K.wW)) * Math.exp(-b.wt / K.wTau)
          : 0;
      const solo = !grp.has(b);
      ctx.save();

      // A fresh merger wobbles round
      if (e && solo) {
        ctx.translate(x, y);
        ctx.rotate(b.wa);
        ctx.scale(1 + e, 1 / (1 + e));
        ctx.rotate(-b.wa);
        ctx.translate(-x, -y);
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, re * 3.2, 0, 6.283);
      ctx.fill();
      if (solo) {
        ctx.strokeStyle = 'rgba(255,240,220,.55)';
        ctx.lineWidth = Math.max(1, sx * 0.4);
        ctx.beginPath();
        ctx.arc(x, y, re * 1.18, 0, 6.283);
        ctx.stroke();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(x, y, re, 0, 6.283);
        ctx.fill();
      }
      ctx.restore();
    });
  }
  if (gid) {
    for (let g = 0; g < gid; g++) {
      const mem = world.holes.filter((h) => grp.get(h) === g);
      if (mem.length < 2) {
        continue;
      }
      let lam = 0;
      for (const [A, , l] of near) {
        if (grp.get(A) === g) {
          lam = Math.max(lam, l);
        }
      }
      drawBlob(mem, lam, sx, sy);
    }
  }
}

/** Off-screen canvas for blended holes. */
const blobCanvas = document.createElement('canvas');
const blobCtx = blobCanvas.getContext('2d', { willReadFrequently: true });

/**
 * Draw a group of merging holes as one shape, like drops running together. `lam` is how far they have blended,
 * 0 to 1.
 */
function drawBlob(mem, lam, sx, sy) {
  const o = mem[0];
  const pts = mem.map((h) => ({
    x: (o.x + shortest(h.x - o.x, W)) * sx,
    y: (o.y + shortest(h.y - o.y, H)) * sy,
    r: h.rd * sx,
  }));
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const p of pts) {
    const m = p.r * 1.6 + 3;
    x0 = Math.min(x0, p.x - m);
    y0 = Math.min(y0, p.y - m);
    x1 = Math.max(x1, p.x + m);
    y1 = Math.max(y1, p.y + m);
  }
  x0 = Math.floor(x0);
  y0 = Math.floor(y0);
  const fw = Math.ceil(x1 - x0);
  const fh = Math.ceil(y1 - y0);
  if (fw < 2 || fh < 2) {
    return;
  }

  // Big blobs are worked out at lower resolution and scaled up (their edges are soft anyway), so any size is
  // drawn whole
  const sc = Math.min(1, K.blobMax / Math.max(fw, fh));
  const w = Math.max(2, Math.ceil(fw * sc));
  const h = Math.max(2, Math.ceil(fh * sc));
  if (blobCanvas.width < w || blobCanvas.height < h) {
    blobCanvas.width = Math.max(w, blobCanvas.width);
    blobCanvas.height = Math.max(h, blobCanvas.height);
  }
  const img = blobCtx.createImageData(w, h);
  const D = img.data;
  const rm = (pts.reduce((a, p) => a + p.r, 0) / pts.length) * sc;
  const cw = 2 / rm;
  const rw = (0.5 * Math.max(1, sx * 0.4 * sc) * 1.22) / rm;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const px = x0 + (i + 0.5) / sc;
      const py = y0 + (j + 0.5) / sc;
      let mx = 0;
      let sum = 0;
      for (const p of pts) {
        const dx = px - p.x;
        const dy = py - p.y;
        const f = (p.r * p.r) / (dx * dx + dy * dy + 1e-6);
        sum += f;
        if (f > mx) {
          mx = f;
        }
      }
      const F = mx + lam * (sum - mx);
      const k = (j * w + i) * 4;
      const core = Math.max(0, Math.min(1, (F - 1) / cw + 0.5));
      const ring = Math.max(0, 1 - Math.abs(F - 0.718) / rw) * 0.55;
      if (ring > 0 && core < 1) {
        D[k] = 255;
        D[k + 1] = 240;
        D[k + 2] = 220;
        D[k + 3] = ring * 255;
      }
      if (core > 0) {
        const a = core * 255;
        if (a >= D[k + 3]) {
          D[k] = D[k + 1] = D[k + 2] = 0;
          D[k + 3] = a;
        }
      }
    }
  }
  blobCtx.clearRect(0, 0, blobCanvas.width, blobCanvas.height);
  blobCtx.putImageData(img, 0, 0);
  const draw = (dx, dy) => ctx.drawImage(blobCanvas, 0, 0, w, h, x0 + dx, y0 + dy, fw, fh);
  draw(0, 0);
  if (settings.wrap) {
    const ww = W * sx;
    const hh = H * sy;
    if (x0 < 0) {
      draw(ww, 0);
    }
    if (x0 + fw > ww) {
      draw(-ww, 0);
    }
    if (y0 < 0) {
      draw(0, hh);
    }
    if (y0 + fh > hh) {
      draw(0, -hh);
    }
  }
}

/** Draw white holes: a soft glow, slowly turning rays and a bright core. */
export function drawWhiteHoles(sx, sy) {
  for (const w of world.whites) {
    drawWrapped(w.x, w.y, whiteHoleRadius(w) * 5, (wx_, wy_) => {
      const re = whiteHoleRadius(w) * sx;
      const x = wx_ * sx;
      const y = wy_ * sy;
      const fade = Math.min(1, w.age / 30) * Math.min(1, 0.35 + w.m / (w.m0 || 1));
      const g = ctx.createRadialGradient(x, y, 0, x, y, re * 3.4);
      g.addColorStop(0, `rgba(245,250,255,${0.7 * fade})`);
      g.addColorStop(0.25, `rgba(200,222,255,${0.42 * fade})`);
      g.addColorStop(0.55, `rgba(150,195,255,${0.14 * fade})`);
      g.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, re * 3.4, 0, 6.283);
      ctx.fill();
      ctx.strokeStyle = `rgba(200,225,255,${0.16 * fade})`;
      ctx.lineWidth = Math.max(1, sx * 0.35);
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = w.a + k * 0.785;
        ctx.moveTo(x + Math.cos(a) * re * 1.2, y + Math.sin(a) * re * 1.2);
        ctx.lineTo(x + Math.cos(a) * re * 4.2, y + Math.sin(a) * re * 4.2);
      }

      // Slowly turning rays
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(245,250,255,${0.9 * fade})`;
      ctx.beginPath();
      ctx.arc(x, y, re * 0.8, 0, 6.283);
      ctx.fill();
    });
  }
}
