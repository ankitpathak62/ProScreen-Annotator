import { GradientConfig, GradientStop } from '@shared/types';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function normalizeHex(hex: string): string {
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return '#FFFFFF';
  }
  return `#${clean.toUpperCase()}`;
}

export function hexToRgb(hex: string): RGB {
  const norm = normalizeHex(hex);
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function mixColors(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(
    a.r + (b.r - a.r) * k,
    a.g + (b.g - a.g) * k,
    a.b + (b.b - a.b) * k
  );
}

export function mixWithWhite(hex: string, amount: number): string {
  return mixColors(hex, '#FFFFFF', amount);
}

export function sortStops(stops: GradientStop[]): GradientStop[] {
  return [...stops].sort((a, b) => a.offset - b.offset);
}

export function sampleGradient(gradient: GradientConfig, t: number): string {
  const stops = sortStops(gradient.stops);
  if (stops.length === 0) return '#FFFFFF';
  if (stops.length === 1) return stops[0].color;

  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= stops[0].offset) return stops[0].color;
  if (clamped >= stops[stops.length - 1].offset) return stops[stops.length - 1].color;

  for (let i = 0; i < stops.length - 1; i++) {
    const s0 = stops[i];
    const s1 = stops[i + 1];
    if (clamped >= s0.offset && clamped <= s1.offset) {
      const span = s1.offset - s0.offset;
      const localT = span <= 0.0001 ? 0 : (clamped - s0.offset) / span;
      return mixColors(s0.color, s1.color, localT);
    }
  }
  return stops[stops.length - 1].color;
}

export function createCanvasGradient(
  ctx: CanvasRenderingContext2D,
  gradient: GradientConfig,
  bounds: { x: number; y: number; width: number; height: number },
  brightenAmount = 0
): CanvasGradient {
  const stops = sortStops(gradient.stops);
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const w = Math.max(1, bounds.width);
  const h = Math.max(1, bounds.height);

  let cg: CanvasGradient;
  if (gradient.type === 'radial') {
    const radius = Math.max(8, Math.hypot(w, h) * 0.5);
    cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  } else {
    const rad = ((gradient.angle - 90) * Math.PI) / 180;
    const halfLen = Math.abs(w * Math.cos(rad)) / 2 + Math.abs(h * Math.sin(rad)) / 2;
    const dx = Math.cos(rad) * halfLen;
    const dy = Math.sin(rad) * halfLen;
    cg = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  }

  for (const stop of stops) {
    const col = brightenAmount > 0 ? mixWithWhite(stop.color, brightenAmount) : stop.color;
    cg.addColorStop(Math.max(0, Math.min(1, stop.offset)), col);
  }
  return cg;
}

export function gradientToCss(gradient: GradientConfig): string {
  const stops = sortStops(gradient.stops)
    .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
    .join(', ');
  if (gradient.type === 'radial') {
    return `radial-gradient(circle, ${stops})`;
  }
  return `linear-gradient(${gradient.angle}deg, ${stops})`;
}

export interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) {
    rp = c; gp = x; bp = 0;
  } else if (h < 120) {
    rp = x; gp = c; bp = 0;
  } else if (h < 180) {
    rp = 0; gp = c; bp = x;
  } else if (h < 240) {
    rp = 0; gp = x; bp = c;
  } else if (h < 300) {
    rp = x; gp = 0; bp = c;
  } else {
    rp = c; gp = 0; bp = x;
  }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

