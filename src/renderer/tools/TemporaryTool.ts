import { AppSettings, Point, TemporaryMeta } from '@shared/types';

export function buildTemporaryMeta(settings: AppSettings): TemporaryMeta | undefined {
  if (!settings.temporary.enabled) return undefined;
  return {
    durationMs: settings.temporary.duration * 1000,
    expiresAt: 0, // Set on commit after drawing completes
  };
}

export function createAnnotationId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function smoothNextPoint(
  prev: Point,
  next: Point,
  smoothing: number
): Point {
  const k = Math.max(0, Math.min(0.85, smoothing * 0.6));
  if (k <= 0.01) return next;
  return {
    x: prev.x + (next.x - prev.x) * (1 - k),
    y: prev.y + (next.y - prev.y) * (1 - k),
    pressure: next.pressure,
  };
}
