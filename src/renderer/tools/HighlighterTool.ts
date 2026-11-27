import { AppSettings, Point, StrokeAnnotation } from '@shared/types';
import { buildTemporaryMeta, createAnnotationId, smoothNextPoint } from './TemporaryTool';

export class HighlighterTool {
  private current: StrokeAnnotation | null = null;

  public onPointerDown(point: Point, settings: AppSettings): StrokeAnnotation {
    const hlColor = structuredClone(settings.colors.highlighter);
    hlColor.opacity = settings.brush.highlighterOpacity;

    this.current = {
      id: createAnnotationId('hl'),
      kind: 'highlighter',
      zIndex: 999999,
      createdAt: Date.now(),
      points: [{ x: point.x, y: point.y, pressure: 1 }],
      size: settings.brush.highlighterSize,
      brushMode: settings.brush.brushMode,
      color: hlColor,
      neon: { ...settings.brush.neon },
      highlighterGlow: settings.brush.highlighterGlow,
      temporary: buildTemporaryMeta(settings),
    };
    return this.current;
  }

  public onPointerMove(point: Point, settings: AppSettings): StrokeAnnotation | null {
    if (!this.current) return null;
    const last = this.current.points[this.current.points.length - 1];
    const dist = Math.hypot(point.x - last.x, point.y - last.y);
    if (dist < 2) return this.current;

    const smoothed = smoothNextPoint(
      last,
      { x: point.x, y: point.y, pressure: 1 },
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
