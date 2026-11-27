import { AppSettings, Point, StrokeAnnotation } from '@shared/types';
import { buildTemporaryMeta, createAnnotationId, smoothNextPoint } from './TemporaryTool';

export class PencilTool {
  private current: StrokeAnnotation | null = null;

  public onPointerDown(point: Point, settings: AppSettings): StrokeAnnotation {
    const pressure = settings.brush.pressureSensitivity ? (point.pressure ?? 1) : 1;
    this.current = {
      id: createAnnotationId('pencil'),
      kind: 'pencil',
      zIndex: 999999,
      createdAt: Date.now(),
      points: [{ x: point.x, y: point.y, pressure }],
      size: settings.brush.pencilSize,
      brushMode: settings.brush.brushMode,
      color: structuredClone(settings.colors.pencil),
      neon: { ...settings.brush.neon },
      temporary: buildTemporaryMeta(settings),
    };
    return this.current;
  }

  public onPointerMove(point: Point, settings: AppSettings): StrokeAnnotation | null {
    if (!this.current) return null;
    const last = this.current.points[this.current.points.length - 1];
    const dist = Math.hypot(point.x - last.x, point.y - last.y);
    if (dist < 1.5) return this.current;

    const pressure = settings.brush.pressureSensitivity ? (point.pressure ?? 1) : 1;
    const smoothed = smoothNextPoint(
      last,
      { x: point.x, y: point.y, pressure },
      settings.brush.smoothing
    );
    this.current.points.push(smoothed);
    return this.current;
  }

  public onPointerUp(): StrokeAnnotation | null {
    const finished = this.current;
    this.current = null;
    return finished;
  }

  public cancel(): void {
    this.current = null;
  }
}
