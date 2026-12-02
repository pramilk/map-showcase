// Colours as a map style writes them (hex, rgb(), hsl()), and the contrast between two of them. No browser here.

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const byte = (value: number) => Math.round(clamp(value, 0, 255));

const NAMED: Record<string, Rgba> = {
  white: { r: 255, g: 255, b: 255, a: 1 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  transparent: { r: 0, g: 0, b: 0, a: 0 },
};

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = (((h % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (offset: number) => {
    let t = hue + offset;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [channel(1 / 3) * 255, channel(0) * 255, channel(-1 / 3) * 255];
}

/** A colour written as #rgb, #rrggbb, rgb(), rgba(), hsl(), hsla(), white, black or transparent; null if it is not one. */
export function parseColor(text: unknown): Rgba | null {
  if (typeof text !== 'string') return null;
  const value = text.trim().toLowerCase();
  const named = NAMED[value];
  if (named) return { ...named };
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
    return {
      r: Number.parseInt(full.slice(0, 2), 16),
      g: Number.parseInt(full.slice(2, 4), 16),
      b: Number.parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  const call = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(value);
  if (!call) return null;
  const numbers = (call[2] ?? '').split(/[\s,/]+/).filter(Boolean);
  if (numbers.length < 3 || numbers.length > 4) return null;
  const parts = numbers.map((part) => (part.endsWith('%') ? Number(part.slice(0, -1)) / 100 : Number(part)));
  if (parts.some(Number.isNaN)) return null;
  const alpha = clamp(parts[3] ?? 1, 0, 1);
  if (call[1]?.startsWith('rgb')) {
    const scaled = numbers
      .slice(0, 3)
      .map((part, index) => (part.endsWith('%') ? (parts[index] ?? 0) * 255 : (parts[index] ?? 0)));
    return { r: byte(scaled[0] ?? 0), g: byte(scaled[1] ?? 0), b: byte(scaled[2] ?? 0), a: alpha };
  }
  const [r, g, b] = hslToRgb(parts[0] ?? 0, clamp(parts[1] ?? 0, 0, 1), clamp(parts[2] ?? 0, 0, 1));
  return { r: byte(r), g: byte(g), b: byte(b), a: alpha };
}

/** #rrggbb, as a colour picker wants it; the opacity is dropped. */
export function toHex({ r, g, b }: Rgba): string {
  return `#${[r, g, b].map((channel) => byte(channel).toString(16).padStart(2, '0')).join('')}`;
}

/** The first colour found in a style value, which may be a plain colour or an expression that picks one. */
export function firstColor(value: unknown): Rgba | null {
  const direct = parseColor(value);
  if (direct) return direct;
  if (Array.isArray(value)) {
    for (const part of value) {
      const found = firstColor(part);
      if (found) return found;
    }
  } else if (value && typeof value === 'object') {
    for (const part of Object.values(value)) {
      const found = firstColor(part);
      if (found) return found;
    }
  }
  return null;
}

/** The colour as the map would write it: rgb() when there is no opacity, rgba() when there is. */
export const colorText = (color: Rgba): string =>
  color.a >= 1
    ? `rgb(${byte(color.r)},${byte(color.g)},${byte(color.b)})`
    : `rgba(${byte(color.r)},${byte(color.g)},${byte(color.b)},${Number(color.a.toFixed(3))})`;

/** `top` laid over `under`, as the screen would show it. */
export function over(top: Rgba, under: Rgba): Rgba {
  const a = top.a + under.a * (1 - top.a);
  if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (high: number, low: number) => (high * top.a + low * under.a * (1 - top.a)) / a;
  return { r: mix(top.r, under.r), g: mix(top.g, under.g), b: mix(top.b, under.b), a };
}

/** A colour moved towards black (negative) or white (positive) by a fraction. */
export function shade(color: Rgba, amount: number): Rgba {
  const target = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  return {
    r: byte(color.r + (target - color.r) * k),
    g: byte(color.g + (target - color.g) * k),
    b: byte(color.b + (target - color.b) * k),
    a: color.a,
  };
}

/** The relative luminance of the WCAG 2 definition, from 0 (black) to 1 (white). */
export function luminance({ r, g, b }: Rgba): number {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The WCAG contrast ratio of two colours, from 1 (the same) to 21 (black on white). */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** Near-black or white, whichever reads better on this colour. */
export function readableOn(backdrop: Rgba): Rgba {
  const dark = { r: 26, g: 32, b: 29, a: 1 };
  const light = { r: 255, g: 255, b: 255, a: 1 };
  return contrastRatio(dark, backdrop) >= contrastRatio(light, backdrop) ? dark : light;
}
