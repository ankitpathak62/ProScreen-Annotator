import { AppSettings, Point, ShapeAnnotation, ShapeType } from '@shared/types';
import { isDirectionalShape } from '@renderer/utils/geometry';
import { buildTemporaryMeta, createAnnotationId } from './TemporaryTool';

export class ShapeTool {
  private origin: Point | null = null;
  private current: ShapeAnnotation | null = null;

  public onPointerDown(
    point: Point,
    shapeType: ShapeType,
    settings: AppSettings
  ): ShapeAnnotation {
    this.origin = { x: point.x, y: point.y };
    this.current = {
      id: createAnnotationId('shape'),
      kind: 'shape',
      shapeType,
      zIndex: 999999,
      createdAt: Date.now(),
      x: point.x,
      y: point.y,
      width: 2,
      height: 2,
      startPoint: { x: point.x, y: point.y },
      endPoint: { x: point.x, y: point.y },
      brushMode: settings.brush.brushMode,
      borderThickness: settings.brush.shapeBorderThickness,
      borderColor: structuredClone(settings.colors.shapeBorder),
      fillEnabled: settings.brush.shapeFillEnabled,
      fillColor: structuredClone(settings.colors.shapeFill),
      neon: { ...settings.brush.neon },
      polygonSides: settings.brush.polygonSides,
      temporary: buildTemporaryMeta(settings),
    };
    return this.current;
  }

  public onPointerMove(point: Point, shiftKey: boolean): ShapeAnnotation | null {
    if (!this.origin || !this.current) return null;

    let tx = point.x;
    let ty = point.y;

    if (isDirectionalShape(this.current)) {
      if (shiftKey) {
        const dx = tx - this.origin.x;
        const dy = ty - this.origin.y;
        const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        const len = Math.hypot(dx, dy);
        tx = this.origin.x + Math.cos(angle) * len;
        ty = this.origin.y + Math.sin(angle) * len;
      }
      this.current.startPoint = { ...this.origin };
      this.current.endPoint = { x: tx, y: ty };
      this.current.x = Math.min(this.origin.x, tx);
      this.current.y = Math.min(this.origin.y, ty);
      this.current.width = Math.max(2, Math.abs(tx - this.origin.x));
      this.current.height = Math.max(2, Math.abs(ty - this.origin.y));
      return this.current;
    }

    let dx = tx - this.origin.x;
    let dy = ty - this.origin.y;

    if (shiftKey || this.current.shapeType === 'circle') {
      const side = Math.max(Math.abs(dx), Math.abs(dy));
      dx = dx >= 0 ? side : -side;
      dy = dy >= 0 ? side : -side;
    }

    this.current.x = dx >= 0 ? this.origin.x : this.origin.x + dx;
    this.current.y = dy >= 0 ? this.origin.y : this.origin.y + dy;
    this.current.width = Math.max(2, Math.abs(dx));
    this.current.height = Math.max(2, Math.abs(dy));
    return this.current;
  }

  public onPointerUp(): ShapeAnnotation | null {
    const finished = this.current;
    this.origin = null;
    this.current = null;
    if (!finished) return null;
    if (finished.width < 4 && finished.height < 4) return null;
    return finished;
  }

  public cancel(): void {
    this.origin = null;
    this.current = null;
  }
}
