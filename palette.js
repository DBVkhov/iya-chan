// palette.js — saca los colores dominantes de una imagen (el fondo de pantalla).
// Función pura: recibe píxeles y devuelve { main, second, dark, light } en hex, o null si la imagen es casi gris.

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/**
 * @param {Uint8Array|Buffer} data  píxeles
 * @param {number} width
 * @param {number} height
 * @param {'rgba'|'bgra'} order
 */
function extractPalette(data, width, height, order = 'rgba') {
  const BINS = 24;
  const bins = Array.from({ length: BINS }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  const dark = { n: 0, r: 0, g: 0, b: 0 }, light = { n: 0, r: 0, g: 0, b: 0 };
  const total = width * height;
  const step = Math.max(1, Math.floor(total / 8000));
  let colorful = 0, samples = 0;

  for (let i = 0; i < total; i += step) {
    const k = i * 4;
    const r = order === 'bgra' ? data[k + 2] : data[k];
    const g = data[k + 1];
    const b = order === 'bgra' ? data[k] : data[k + 2];
    samples++;
    const [h, s, l] = rgbToHsl(r, g, b);
    if (l < 0.3) { dark.n++; dark.r += r; dark.g += g; dark.b += b; }
    if (l > 0.75) { light.n++; light.r += r; light.g += g; light.b += b; }
    if (s > 0.25 && l > 0.06 && l < 0.9) {
      // también cuentan los colores oscuros (fondos negros con rojo, etc.)
      const w = s * Math.max(0.15, 1 - Math.abs(l - 0.5) * 1.3);
      const bin = bins[Math.floor(h / 360 * BINS) % BINS];
      bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
      colorful += w;
    }
  }
  if (colorful / samples < 0.004) return null; // fondo prácticamente gris

  // suavizado circular para que un tono partido entre dos casillas cuente junto
  const score = bins.map((_, i) => bins[i].w + 0.5 * (bins[(i + 1) % BINS].w + bins[(i + BINS - 1) % BINS].w));
  const order2 = score.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
  const avg = (i) => { const c = bins[i]; return c.w ? hex(c.r / c.w, c.g / c.w, c.b / c.w) : null; };
  const pick = (i) => avg(i) || avg((i + 1) % BINS) || avg((i + BINS - 1) % BINS);

  const mainIdx = order2[0][1];
  const dist = (a, b) => { const d = Math.abs(a - b) % BINS; return Math.min(d, BINS - d); };
  const sec = order2.find(([s, i]) => dist(i, mainIdx) >= 3 && s >= order2[0][0] * 0.05);

  return {
    main: pick(mainIdx),
    second: sec ? pick(sec[1]) : null,
    dark: dark.n > samples * 0.02 ? hex(dark.r / dark.n, dark.g / dark.n, dark.b / dark.n) : null,
    light: light.n > samples * 0.02 ? hex(light.r / light.n, light.g / light.n, light.b / light.n) : null,
  };
}

module.exports = { extractPalette, rgbToHsl };
