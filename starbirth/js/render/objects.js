/**
 * Nebulae, white dwarfs, jets, quasars, magnetars and pulsars.
 */
import { K } from '../constants.js';
import { H, W, shortest } from '../grid.js';
import { shellRadius } from '../physics/remnants.js';
import { ctx, drawWrapped, fillCircle } from './canvas.js';
import { settings } from '../settings.js';
import { world } from '../world.js';

/** Number of halo sprites, from dim to bright. */
const HALO_COUNT = 16;
let haloSprites = null;

/** Pre-draw the soft halos around white dwarfs. */
function buildHaloSprites() {
  haloSprites = document.createElement('canvas');
  haloSprites.width = 64 * HALO_COUNT;
  haloSprites.height = 64;
  const c = haloSprites.getContext('2d');
  for (let k = 0; k < HALO_COUNT; k++) {
    const x = k * 64 + 32;
    const g = c.createRadialGradient(x, 32, 0, x, 32, 32);
    g.addColorStop(0, `rgba(225,240,255,${0.35 + (0.4 * k) / (HALO_COUNT - 1)})`);
    g.addColorStop(1, 'rgba(180,210,255,0)');
    c.fillStyle = g;
    c.fillRect(k * 64, 0, 64, 64);
  }
}

/** Draw nebulae, white dwarfs, jets, quasar beams and magnetars. */
export function drawObjects(sx, sy) {
  ctx.globalCompositeOperation = 'lighter';
  for (const n of world.nebulae) {
    const k = n.t / n.life;
    const base = shellRadius(n);
    const a = (1 - k) * 0.55;
    let plain = true;
    if (n.rs) {
      for (let q = 0; q < K.pnS; q++) {
        if (n.torn[q] || Math.abs(n.rs[q] - base) > 0.04 * base + 0.15) {
          plain = false;
          break;
        }
      }
    }
    if (plain) {
      continue;
    }
    let mx = 0;
    for (const v of n.rs) {
      mx = Math.max(mx, v);
    }
    drawWrapped(n.x, n.y, mx * 1.2, (x, y) => {
      const cx = x * sx;
      const cy = y * sy;
      const S = K.pnS;
      const pt = (q, f) => {
        const am = ((q + 0.5) / S) * 6.2832;
        return [cx + Math.cos(am) * n.rs[q] * sx * f, cy + Math.sin(am) * n.rs[q] * sx * f];
      };

      // A reshaped shell: one soft band along its outline, broken where it has been torn off
      let start = 0;
      while (start < S && !n.torn[start]) {
        start++;
      }
      if (start === S) {
        start = 0;
      }
      for (const [f, wf, al] of [
        [0.82, 0.32, 0.45],
        [0.86, 0.12, 0.8],
      ]) {
        ctx.strokeStyle = `hsla(${n.hue},90%,60%,${a * al})`;
        ctx.lineWidth = Math.max(1, base * sx * wf);
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.beginPath();
        let pen = false;
        for (let j = 0; j <= S; j++) {
          const q = (start + j) % S;
          if (n.torn[q]) {
            pen = false;
            continue;
          }
          const [px, py] = pt(q, f);
          if (pen) {
            ctx.lineTo(px, py);
          } else {
            ctx.moveTo(px, py);
            pen = true;
          }
        }
        ctx.stroke();
      }
      for (let q = 0; q < S; q++) {
        const th = n.torn[q];
        if (!th) {
          continue;
        }

        // Torn off: streams into the hole
        const [px, py] = pt(q, 0.86);
        const hx = (x + shortest(th.x - x, W)) * sx;
        const hy = (y + shortest(th.y - y, H)) * sy;
        const g = ctx.createLinearGradient(px, py, hx, hy);
        g.addColorStop(0, `hsla(${n.hue},90%,62%,${a * 0.8})`);
        g.addColorStop(1, `hsla(${n.hue + 40},90%,62%,0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(1, base * sx * 0.07);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(
          px + (hx - px) * 0.3 - (hy - py) * 0.25,
          py + (hy - py) * 0.3 + (hx - px) * 0.25,
          hx,
          hy,
        );
        ctx.stroke();
      }
    });
  }
  for (const n of world.nebulae) {
    drawWrapped(n.x, n.y, n.r0 * 3, (x, y) => {
      if (n.rs) {
        const base = shellRadius(n);
        for (let q = 0; q < K.pnS; q++) {
          if (n.torn[q] || Math.abs(n.rs[q] - base) > 0.04 * base + 0.15) {
            return;
          }
        }
      }

      // Planetary nebula: soft colored shell
      const k = n.t / n.life;
      const r = shellRadius(n) * sx;
      const a = (1 - k) * 0.55;
      const g = ctx.createRadialGradient(x * sx, y * sy, r * 0.55, x * sx, y * sy, r);
      g.addColorStop(0, `hsla(${n.hue},90%,55%,0)`);
      g.addColorStop(0.7, `hsla(${n.hue},90%,60%,${a})`);
      g.addColorStop(1, `hsla(${n.hue + 40},90%,60%,0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x * sx, y * sy, r, 0, 6.283);
      ctx.fill();
    });
  }

  // White dwarfs: tiny round points, brightening as they gather gas; their halos come from a pre-drawn sheet
  if (world.whiteDwarfs.length) {
    const r0 = Math.max(0.7, sx * 0.32);
    if (settings.glow) {
      if (!haloSprites) {
        buildHaloSprites();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const d of world.whiteDwarfs) {
        const f = Math.min(1, d.acc / K.wdLimit);
        const h = r0 * (1 + 0.6 * f) * (3.5 + 3 * f);
        ctx.drawImage(
          haloSprites,
          Math.round(f * (HALO_COUNT - 1)) * 64,
          0,
          64,
          64,
          d.x * sx - h,
          d.y * sy - h,
          h * 2,
          h * 2,
        );
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = 'rgba(235,245,255,.95)';
    ctx.beginPath();
    for (const d of world.whiteDwarfs) {
      const r = r0 * (1 + 0.6 * Math.min(1, d.acc / K.wdLimit));
      const x = d.x * sx;
      const y = d.y * sy;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 6.2832);
    }
    ctx.fill();
  }
  ctx.lineWidth = Math.max(1, sx * 0.45);

  // Jets, beams and magnetars are light, so they add to what is behind them
  ctx.globalCompositeOperation = 'lighter';
  for (const p of world.pairs) {
    if (p.kind === 'steal') {
      drawStream(p, sx, sy);
    }
  }
  for (const j of world.jets) {
    const p = 1 - j.age / j.life;
    ctx.strokeStyle = `rgba(255,230,190,${(0.55 * p).toFixed(3)})`;
    ctx.beginPath();
    for (let side = 0; side < 2; side++) {
      const a = j.a + side * Math.PI;
      ctx.moveTo(j.s.x * sx, j.s.y * sy);
      ctx.lineTo((j.s.x + Math.cos(a) * K.jetL) * sx, (j.s.y + Math.sin(a) * K.jetL) * sy);
    }
    ctx.stroke();
  }
  for (const b of world.holes) {
    if (b.q > 0) {
      drawWrapped(b.x, b.y, K.qL, (bx, by) => {
        for (let side = 0; side < 2; side++) {
          const a = b.qa + side * Math.PI;
          const ex = (bx + Math.cos(a) * K.qL) * sx;
          const ey = (by + Math.sin(a) * K.qL) * sy;
          const g = ctx.createLinearGradient(bx * sx, by * sy, ex, ey);
          g.addColorStop(0, `rgba(200,235,255,${0.9 * b.q})`);
          g.addColorStop(1, 'rgba(120,180,255,0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = Math.max(2, sx * 1.6);
          ctx.beginPath();
          ctx.moveTo(bx * sx, by * sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
      });
    }
  }
  for (const g of world.magnetars) {
    drawWrapped(g.x, g.y, K.magR * 2.5, (x, y) => drawMagnetar(g, x * sx, y * sy, sx));
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Gas streaming from a star onto a white dwarf. The disk around the dwarf fills up until it flares. */
function drawStream(p, sx, sy) {
  const x = p.a.x * sx;
  const y = p.a.y * sy;
  const dx = shortest(p.b.x - p.a.x, W) * sx;
  const dy = shortest(p.b.y - p.a.y, H) * sy;
  const bend = 0.35 * p.dir;
  const fill = p.fill || 0;
  ctx.strokeStyle = 'rgba(255,190,130,.75)';
  ctx.lineWidth = Math.max(1, sx * 0.35);
  ctx.beginPath();
  ctx.moveTo(x + dx, y + dy);
  ctx.quadraticCurveTo(x + dx / 2 + dy * bend, y + dy / 2 - dx * bend, x, y);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,205,150,${0.25 + 0.5 * fill})`;
  fillCircle(x, y, sx * (0.6 + 0.9 * fill));
}

/**
 * Trace the looping field lines around a magnetar, like iron filings around a bar magnet. `size` is how far the
 * widest loops reach and `twist` how tightly they are wound, in radians at the outer edge.
 */
function traceFieldLines(x, y, axis, size, twist) {
  ctx.beginPath();
  for (const share of [1, 0.66, 0.38]) {
    for (const side of [-1, 1]) {
      for (let k = 0; k <= 24; k++) {
        const angle = (k / 24) * Math.PI;
        const reach = Math.sin(angle) ** 2 * share;
        const a = axis + side * angle + twist * reach;
        const px = x + Math.cos(a) * reach * size;
        const py = y + Math.sin(a) * reach * size;
        if (k) {
          ctx.lineTo(px, py);
        } else {
          ctx.moveTo(px, py);
        }
      }
    }
  }
}

/**
 * Draw a magnetar. Its field lines normally reach as far as a flare will. Before a flare they wind up, tighten and
 * brighten; when it fires they snap outward, then grow back.
 */
function drawMagnetar(g, x, y, sx) {
  const power = Math.max(0, 1 - g.age / g.life);
  const flare = Math.max(0, g.flare || 0);
  const strain = Math.max(0, Math.min(1, 1 - (g.next - g.age) / K.magWarn)) ** 2;
  const grown = Math.min(1, (g.age - (g.last ?? -60)) / 60);
  const full = K.magR * sx;
  const axis = g.a ?? 0;

  // Core and glow
  const r = sx * (1.6 + 6 * flare) * 2.5;
  const c = ctx.createRadialGradient(x, y, 0, x, y, r);
  c.addColorStop(0, `rgba(255,235,255,${0.7 + 0.3 * flare})`);
  c.addColorStop(0.35, `rgba(255,90,220,${0.35 * power + 0.3 * strain + 0.6 * flare})`);
  c.addColorStop(1, 'rgba(255,60,200,0)');
  ctx.fillStyle = c;
  fillCircle(x, y, r);

  // Field lines
  ctx.lineWidth = Math.max(1, sx * (0.28 + 0.3 * strain));
  ctx.strokeStyle = `rgba(235,215,255,${(0.25 + 0.4 * power + 0.35 * strain) * grown})`;
  traceFieldLines(x, y, axis, full * (0.4 + 0.6 * grown) * (1 - 0.5 * strain), 2.4 * strain);
  ctx.stroke();

  // The old lines flying off
  if (flare > 0) {
    ctx.lineWidth = Math.max(1, sx * 0.6 * flare);
    ctx.strokeStyle = `rgba(255,240,255,${0.9 * flare})`;
    traceFieldLines(x, y, axis, full * (0.5 + 2 * (1 - flare)), 2.4 * flare);
    ctx.stroke();
  }
}

/** Draw pulsars and their beams, with a flash as each beam sweeps past. */
export function drawPulsars(sx, sy) {
  const L = K.pulL;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of world.pulsars) {
    drawWrapped(p.x, p.y, L, (px, py) => {
      // Flashes as a beam sweeps past
      const pw = Math.max(0, 1 - p.age / p.life);
      const x = px * sx;
      const y = py * sy;
      const blink = Math.pow(Math.abs(Math.cos(p.a)), 24);
      for (let side = 0; side < 2; side++) {
        const a = p.a + side * Math.PI;
        const ex = x + Math.cos(a) * L * sx;
        const ey = y + Math.sin(a) * L * sy;
        const g = ctx.createLinearGradient(x, y, ex, ey);
        g.addColorStop(0, `rgba(190,230,255,${0.75 * pw})`);
        g.addColorStop(1, 'rgba(120,190,255,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(1.5, sx * 0.9);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      const rr = sx * (1.2 + 2.2 * blink);
      const c = ctx.createRadialGradient(x, y, 0, x, y, rr * 2.5);
      c.addColorStop(0, `rgba(255,255,255,${0.6 + 0.4 * blink})`);
      c.addColorStop(0.4, `rgba(170,220,255,${0.5 * pw + 0.4 * blink})`);
      c.addColorStop(1, 'rgba(120,190,255,0)');
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, rr * 2.5, 0, 6.283);
      ctx.fill();
    });
  }
  ctx.globalCompositeOperation = 'source-over';
}
