/**
 * Colors for gas, heat and stars.
 */
import { settings } from '../settings.js';

/** Color for each of 256 temperatures, as red, green, blue triples. */
export const ramp = new Float32Array(256 * 3);

/** Color of empty space. */
export let voidR = 0;
export let voidG = 0;
export let voidB = 0;

/** Color of the haze over hot areas. */
export let hazeR = 0;
export let hazeG = 0;
export let hazeB = 0;

/** #rrggbb to [red, green, blue]. */
const hexToRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Blend two colors. */
const mixColors = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

/** Rebuild the color ramp from the chosen colors. */
export function buildColorRamp() {
  [voidR, voidG, voidB] = hexToRGB(settings.cVoid);
  [hazeR, hazeG, hazeB] = mixColors(hexToRGB(settings.cHigh), hexToRGB(settings.cHeat), 0.3);
  const lo = hexToRGB(settings.cLow);
  const mid = hexToRGB(settings.cHigh);
  const hi = hexToRGB(settings.cHeat);
  const top = mixColors(hi, [255, 255, 255], 0.3);
  const stops = [
    [0, ...lo],
    [0.12, ...lo],
    [0.48, ...mid],
    [0.8, ...hi],
    [1, ...top],
  ];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) {
      k++;
    }
    const a = stops[k];
    const b = stops[k + 1];
    const f = (t - a[0]) / (b[0] - a[0]);
    for (let c = 0; c < 3; c++) {
      ramp[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
    }
  }
}

buildColorRamp();

/** Approximate color of a glowing body at a temperature in kelvin. */
export function temperatureToRGB(T) {
  const t = T / 100;
  const warm = t <= 66;
  const c = (v) => Math.max(0, Math.min(255, v | 0));
  const r = warm ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const g = warm ? 99.47 * Math.log(t) - 161.1 : 288.1 * Math.pow(t - 60, -0.0755);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305;
  return [c(r), c(g), c(b)];
}
