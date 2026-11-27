import { AnnotationItem, Point } from '@shared/types';
import {
  Bounds,
  ResizeHandle,
  getAnnotationBounds,
  getHandlePositions,
  hitTestAnnotation,
  resizeAnnotation,
  translateAnnotation,
} from '@renderer/utils/geometry';

type DragMode =
  | { kind: 'none' }
  | { kind: 'move'; startPoint: Point; originalItem: AnnotationItem }
  | {
      kind: 'resize';
      handle: ResizeHandle;
      startPoint: Point;
      origBounds: Bounds;
      originalItem: AnnotationItem;
    };

export class SelectionTool {
  private dragMode: DragMode = { kind: 'none' };
  private activeModifiedItem: AnnotationItem | null = null;

  public onPointerDown(
    point: Point,
    annotations: AnnotationItem[],
    selectedId: string | null
  ): { selectedId: string | null; startedDrag: boolean } {
    // First check resize handles of currently selected item
    if (selectedId) {
      const currentSelected = annotations.find((it) => it.id === selectedId);
      if (currentSelected) {
        const handles = getHandlePositions(currentSelected);
        for (const h of handles) {
          if (Math.hypot(point.x - h.x, point.y - h.y) <= 10) {
            this.dragMode = {
              kind: 'resize',
              handle: h.handle,
              startPoint: point,
              origBounds: getAnnotationBounds(currentSelected),
              originalItem: structuredClone(currentSelected),
            };
            this.activeModifiedItem = currentSelected;
            return { selectedId, startedDrag: true };
          }
        }
      }
    }

    // Hit test top-most first
    const sorted = [...annotations].sort((a, b) => b.zIndex - a.zIndex);
    const hit = sorted.find((it) => hitTestAnnotation(it, point.x, point.y, 10));
    if (!hit) {
      this.dragMode = { kind: 'none' };
      return { selectedId: null, startedDrag: false };
    }

    this.dragMode = {
      kind: 'move',
      startPoint: point,
      originalItem: structuredClone(hit),
    };
    this.activeModifiedItem = hit;
    return { selectedId: hit.id, startedDrag: true };
  }

  public onPointerMove(point: Point): AnnotationItem | null {
    if (this.dragMode.kind === 'none') return null;
    const dx = point.x - this.dragMode.startPoint.x;
    const dy = point.y - this.dragMode.startPoint.y;

    if (this.dragMode.kind === 'move') {
      this.activeModifiedItem = translateAnnotation(this.dragMode.originalItem, dx, dy);
      return this.activeModifiedItem;
    }

    this.activeModifiedItem = resizeAnnotation(
      this.dragMode.originalItem,
      this.dragMode.origBounds,
      this.dragMode.handle,
      dx,
      dy
    );
    return this.activeModifiedItem;
  }

  public onPointerUp(): {
    original: AnnotationItem | null;
    updated: AnnotationItem | null;
  } {
    const original =
      this.dragMode.kind === 'none' ? null : this.dragMode.originalItem;
    const updated = this.activeModifiedItem;
    this.dragMode = { kind: 'none' };
    this.activeModifiedItem = null;
    return { original, updated };
  }

  public isDragging(): boolean {
    return this.dragMode.kind !== 'none';
  }
}
