import { AnnotationItem, EraserMode, Point } from '@shared/types';
import { eraseStrokeByCircle, hitTestAnnotation } from '@renderer/utils/geometry';

export class EraserTool {
  private erasing = false;
  private snapshotBeforeErase: AnnotationItem[] | null = null;
  private workingItems: AnnotationItem[] = [];
  private anyChanged = false;

  public onPointerDown(
    point: Point,
    radius: number,
    annotations: AnnotationItem[],
    mode: EraserMode = 'stroke'
  ): AnnotationItem[] | null {
    this.erasing = true;
    this.snapshotBeforeErase = structuredClone(annotations);
    this.workingItems = structuredClone(annotations);
    this.anyChanged = false;
    return this.applyEraseAt(point, radius, mode);
  }

  public onPointerMove(
    point: Point,
    radius: number,
    mode: EraserMode = 'stroke'
  ): AnnotationItem[] | null {
    if (!this.erasing) return null;
    return this.applyEraseAt(point, radius, mode);
  }

  public onPointerUp(): {
    changed: boolean;
    before: AnnotationItem[] | null;
    after: AnnotationItem[];
  } {
    const res = {
      changed: this.anyChanged,
      before: this.snapshotBeforeErase,
      after: this.workingItems,
    };
    this.erasing = false;
    this.snapshotBeforeErase = null;
    this.anyChanged = false;
    return res;
  }

  private applyEraseAt(
    point: Point,
    radius: number,
    mode: EraserMode
  ): AnnotationItem[] | null {
    let changedThisStep = false;
    const nextList: AnnotationItem[] = [];

    for (const item of this.workingItems) {
      if (mode === 'stroke') {
        // Stroke Erase: remove the entire annotation if any part is touched
        if (hitTestAnnotation(item, point.x, point.y, radius)) {
          changedThisStep = true;
        } else {
          nextList.push(item);
        }
      } else {
        // Normal Erase: split freehand strokes along eraser path; hit-remove shapes/text
        if (item.kind === 'pencil' || item.kind === 'highlighter') {
          const res = eraseStrokeByCircle(item, point.x, point.y, radius);
          if (res.modified) {
            changedThisStep = true;
            nextList.push(...res.replacements);
          } else {
            nextList.push(item);
          }
        } else if (hitTestAnnotation(item, point.x, point.y, radius)) {
          changedThisStep = true;
        } else {
          nextList.push(item);
        }
      }
    }

    if (changedThisStep) {
      this.anyChanged = true;
      this.workingItems = nextList;
      return nextList;
    }
    return null;
  }
}
