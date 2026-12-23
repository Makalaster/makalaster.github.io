/**
 * Stars and flashes, with and without glow.
 */
import { SPECTRAL_CLASSES, spectralClass } from '../config.js';
import { K } from '../constants.js';
import { ctx, drawWrapped, fillCircle } from './canvas.js';
import { temperatureToRGB } from './colors.js';
import { world } from '../world.js';

/** Number of star sprites, spaced evenly across temperatures. */
const SPRITE_COUNT = 28;

/** Sprite for a star's temperature. */
function spriteFor(T) {
  return Math.max(
    0,
    Math.min(
      SPRITE_COUNT - 1,
      Math.round((Math.log(T / 2600) / Math.log(42000 / 2600)) * (SPRITE_COUNT - 1)),
    ),
  );
}

let starSprites = null;

/** Pre-draw one soft glowing dot per star temperature, so drawing a star is a single image copy. */
function buildSprites() {
  starSprites = document.createElement('canvas');
  starSprites.width = 64 * SPRITE_COUNT;
  starSprites.height = 64;
  const c = starSprites.getContext('2d');
  for (let b = 0; b < SPRITE_COUNT; b++) {
    const [r, g, bl] = temperatureToRGB(2600 * Math.pow(42000 / 2600, b / (SPRITE_COUNT - 1)));
    c.save();
    c.translate(b * 64, 0);
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.12, `rgba(${r},${g},${bl},1)`);
    gr.addColorStop(0.35, `rgba(${r},${g},${bl},.35)`);
    gr.addColorStop(1, `rgba(${r},${g},${bl},0)`);
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    c.restore();
  }
}

buildSprites();

/** Star glow on: soft sprites that add light where they overlap, and glowing flashes. */
export function drawGlowingStars(sx, sy) {
  ctx.globalCompositeOperation = 'lighter';
  for (const s of world.stars) {
    const fade = (s.giant ? 0.9 : Math.min(1, s.age / 12)) * (0.4 + 0.6 * Math.min(1, s.m / 1.5));
    const rad = sx * (s.giant ? 3.2 : 1) * (0.45 + 0.55 * Math.pow(s.m, 0.4)) * 1.7;
    ctx.globalAlpha = fade;
    ctx.drawImage(
      starSprites,
      spriteFor(s.T) * 64,
      0,
      64,
      64,
      s.x * sx - rad,
      s.y * sy - rad,
      rad * 2,
      rad * 2,
    );
  }
  ctx.globalAlpha = 1;
  for (const f of world.flashes) {
    drawWrapped(f.x, f.y, f.r * 1.3, (fx, fy) => {
      const k = f.t / K.flashLife;
      const R = f.r * sx * (0.3 + k);
      const g = ctx.createRadialGradient(fx * sx, fy * sy, 0, fx * sx, fy * sy, R);
      g.addColorStop(0, `rgba(255,250,235,${(1 - k) * 0.9})`);
      g.addColorStop(0.5, `rgba(255,160,80,${(1 - k) * 0.4})`);
      g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g;
      fillCircle(fx * sx, fy * sy, R);
    });
  }
}

/** Star glow off: flat squares colored by class, and flat flash discs, like the original. */
export function drawPlainStars(sx, sy) {
  for (const f of world.flashes) {
    drawWrapped(f.x, f.y, f.r * 1.3, (fx, fy) => {
      const k = f.t / K.flashLife;
      if (f.big || f.mag) {
        const R = f.r * sx * (0.3 + 0.9 * k);
        const cc = f.kn ? '255,205,120' : f.mag ? '255,120,230' : '225,235,255';
        ctx.fillStyle = `rgba(${cc},${(0.55 * (1 - k)).toFixed(3)})`;
        fillCircle(fx * sx, fy * sy, R);
        ctx.strokeStyle = `rgba(200,225,255,${(0.9 * (1 - k)).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, sx * 1.2);
        ctx.beginPath();
        ctx.arc(fx * sx, fy * sy, R * 1.05, 0, 6.283);
        ctx.stroke();
        return;
      }
      ctx.fillStyle = `rgba(205,205,215,${(0.42 * (1 - k)).toFixed(3)})`;
      fillCircle(fx * sx, fy * sy, f.r * sx * (0.75 + 0.25 * k));
    });
  }
  const ds = Math.max(1.5, sx * 0.85);

  // Red giants: swollen, with a soft halo
  for (const s of world.stars) {
    if (s.giant) {
      ctx.fillStyle = 'rgba(255,90,58,.28)';
      fillCircle(s.x * sx, s.y * sy, ds * 2.2);
    }
  }
  for (const s of world.stars) {
    ctx.fillStyle = s.giant ? '#ff6a45' : SPECTRAL_CLASSES[spectralClass(s.T)].color;
    const z = s.giant ? ds * 2.4 : ds * (s.m >= 2 ? 1.4 : 1);
    ctx.fillRect(s.x * sx - z / 2, s.y * sy - z / 2, z, z);
  }
}
