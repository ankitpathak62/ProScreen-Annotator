import {
  AnnotationItem,
  Point,
  ShapeAnnotation,
  StrokeAnnotation,
  TextAnnotation,
} from '@shared/types';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeHandle =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'start'
  | 'end';

export function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function isDirectionalShape(shape: ShapeAnnotation): boolean {
  return (
    shape.shapeType === 'line' ||
    shape.shapeType === 'arrow' ||
    shape.shapeType === 'double-arrow'
  );
}

export function getAnnotationBounds(item: AnnotationItem): Bounds {
  if (item.kind === 'pencil' || item.kind === 'highlighter') {
    if (item.points.length === 0) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of item.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = Math.max(4, item.size * 0.6);
    return {
      x: minX - pad,
      y: minY - pad,
      width: Math.max(8, maxX - minX + pad * 2),
      height: Math.max(8, maxY - minY + pad * 2),
    };
  }

  if (item.kind === 'shape') {
    if (isDirectionalShape(item) && item.startPoint && item.endPoint) {
      const minX = Math.min(item.startPoint.x, item.endPoint.x);
      const minY = Math.min(item.startPoint.y, item.endPoint.y);
      const maxX = Math.max(item.startPoint.x, item.endPoint.x);
      const maxY = Math.max(item.startPoint.y, item.endPoint.y);
      return {
        x: minX,
        y: minY,
        width: Math.max(2, maxX - minX),
        height: Math.max(2, maxY - minY),
      };
    }
    return {
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
    };
  }

  if (item.kind === 'text') {
    return {
      x: item.x,
      y: item.y,
      width: Math.max(24, item.width),
      height: Math.max(24, item.height),
    };
  }

  return { x: 0, y: 0, width: 0, height: 0 };
}

export function hitTestAnnotation(
  item: AnnotationItem,
  px: number,
  py: number,
  tolerance = 8
): boolean {
  if (item.kind === 'pencil' || item.kind === 'highlighter') {
    const hitRadius = item.size * 0.5 + tolerance;
    const pts = item.points;
    if (pts.length === 0) return false;
    if (pts.length === 1) {
      return Math.hypot(px - pts[0].x, py - pts[0].y) <= hitRadius;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      if (
        distToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <=
        hitRadius
      ) {
        return true;
      }
    }
    return false;
  }

  if (item.kind === 'shape') {
    if (isDirectionalShape(item) && item.startPoint && item.endPoint) {
      const d = distToSegment(
        px,
        py,
        item.startPoint.x,
        item.startPoint.y,
        item.endPoint.x,
        item.endPoint.y
      );
      return d <= item.borderThickness * 0.5 + tolerance + 6;
    }

    const pad = item.borderThickness * 0.5 + tolerance;
    const insideBox =
      px >= item.x - pad &&
      px <= item.x + item.width + pad &&
      py >= item.y - pad &&
      py <= item.y + item.height + pad;

    if (!insideBox) return false;
    if (item.fillEnabled) return true;

    // Check near border when unfilled
    const innerPad = item.borderThickness * 0.5 + tolerance + 4;
    if (item.shapeType === 'circle' || item.shapeType === 'oval') {
      const rx = Math.max(1, item.width / 2);
      const ry = Math.max(1, item.height / 2);
      const cx = item.x + rx;
      const cy = item.y + ry;
      const normDist = Math.hypot((px - cx) / rx, (py - cy) / ry);
      const edgeTol = innerPad / Math.min(rx, ry);
      return Math.abs(normDist - 1) <= edgeTol + 0.15;
    }

    const strictlyInside =
      px > item.x + innerPad &&
      px < item.x + item.width - innerPad &&
      py > item.y + innerPad &&
      py < item.y + item.height - innerPad;
    return !strictlyInside;
  }

  if (item.kind === 'text') {
    return (
      px >= item.x - tolerance &&
      px <= item.x + item.width + tolerance &&
      py >= item.y - tolerance &&
      py <= item.y + item.height + tolerance
    );
  }
  return false;
}

export function translateAnnotation(
  item: AnnotationItem,
  dx: number,
  dy: number
): AnnotationItem {
  if (item.kind === 'pencil' || item.kind === 'highlighter') {
    return {
      ...item,
      points: item.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
    };
  }
  if (item.kind === 'shape') {
    return {
      ...item,
      x: item.x + dx,
      y: item.y + dy,
      startPoint: item.startPoint
        ? { ...item.startPoint, x: item.startPoint.x + dx, y: item.startPoint.y + dy }
        : undefined,
      endPoint: item.endPoint
        ? { ...item.endPoint, x: item.endPoint.x + dx, y: item.endPoint.y + dy }
        : undefined,
    };
  }
  if (item.kind === 'text') {
    return {
      ...item,
      x: item.x + dx,
      y: item.y + dy,
    };
  }
  return item;
}

export function resizeAnnotation(
  original: AnnotationItem,
  origBounds: Bounds,
  handle: ResizeHandle,
  dx: number,
  dy: number
): AnnotationItem {
  if (original.kind === 'shape' && isDirectionalShape(original)) {
    const start = original.startPoint ?? { x: original.x, y: original.y };
    const end = original.endPoint ?? {
      x: original.x + original.width,
      y: original.y + original.height,
    };
    const nextStart = handle === 'start' ? { x: start.x + dx, y: start.y + dy } : start;
    const nextEnd = handle === 'end' ? { x: end.x + dx, y: end.y + dy } : end;
    return {
      ...original,
      startPoint: nextStart,
      endPoint: nextEnd,
      x: Math.min(nextStart.x, nextEnd.x),
      y: Math.min(nextStart.y, nextEnd.y),
      width: Math.max(2, Math.abs(nextEnd.x - nextStart.x)),
      height: Math.max(2, Math.abs(nextEnd.y - nextStart.y)),
    };
  }

  let { x, y, width, height } = origBounds;
  const minSize = 16;

  if (handle.includes('w')) {
    const newX = Math.min(x + width - minSize, x + dx);
    width = width + (x - newX);
    x = newX;
  }
  if (handle.includes('e')) {
    width = Math.max(minSize, width + dx);
  }
  if (handle.includes('n')) {
    const newY = Math.min(y + height - minSize, y + dy);
    height = height + (y - newY);
    y = newY;
  }
  if (handle.includes('s')) {
    height = Math.max(minSize, height + dy);
  }

  if (original.kind === 'shape') {
    if (original.shapeType === 'circle') {
      const side = Math.max(width, height);
      width = side;
      height = side;
    }
    return {
      ...original,
      x,
      y,
      width,
      height,
    };
  }

  if (original.kind === 'text') {
    const scaleY = origBounds.height > 0 ? height / origBounds.height : 1;
    const updated: TextAnnotation = {
      ...original,
      x,
      y,
      width,
      height,
      fontSize: Math.max(10, Math.min(120, Math.round(original.fontSize * scaleY))),
    };
    return updated;
  }

  // Scale stroke points smoothly
  const pad = Math.max(4, original.size * 0.6);
  const innerOrigX = origBounds.x + pad;
  const innerOrigY = origBounds.y + pad;
  const innerOrigW = Math.max(1, origBounds.width - pad * 2);
  const innerOrigH = Math.max(1, origBounds.height - pad * 2);
  const innerNewX = x + pad;
  const innerNewY = y + pad;
  const innerNewW = Math.max(2, width - pad * 2);
  const innerNewH = Math.max(2, height - pad * 2);

  return {
    ...original,
    points: original.points.map((p) => ({
      ...p,
      x: innerNewX + ((p.x - innerOrigX) / innerOrigW) * innerNewW,
      y: innerNewY + ((p.y - innerOrigY) / innerOrigH) * innerNewH,
    })),
  };
}

/**
 * Splits a freehand stroke wherever points fall inside the eraser circle,
 * preserving sub-segments cleanly for undoable vector erasing.
 */
export function eraseStrokeByCircle(
  stroke: StrokeAnnotation,
  cx: number,
  cy: number,
  eraserRadius: number
): { modified: boolean; replacements: StrokeAnnotation[] } {
  const effectiveR = eraserRadius + stroke.size * 0.35;
  const pts = stroke.points;
  if (pts.length === 0) return { modified: false, replacements: [stroke] };

  // Subdivide long segments slightly so erasing mid-segment feels crisp
  const dense: Point[] = [];
  for (let i = 0; i < pts.length; i++) {
    dense.push(pts[i]);
    if (i < pts.length - 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d > 8) {
        const steps = Math.ceil(d / 6);
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          dense.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            pressure:
              a.pressure !== undefined && b.pressure !== undefined
                ? a.pressure + (b.pressure - a.pressure) * t
                : a.pressure,
          });
        }
      }
    }
  }

  let anyErased = false;
  const segments: Point[][] = [];
  let current: Point[] = [];

  for (const p of dense) {
    if (Math.hypot(p.x - cx, p.y - cy) <= effectiveR) {
      anyErased = true;
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [];
    } else {
      current.push(p);
    }
  }
  if (current.length >= 2) {
    segments.push(current);
  }

  if (!anyErased) {
    return { modified: false, replacements: [stroke] };
  }

  const replacements: StrokeAnnotation[] = segments.map((segPts, idx) => ({
    ...stroke,
    id: idx === 0 ? stroke.id : `${stroke.id}-e${idx}-${Math.random().toString(36).slice(2, 5)}`,
    points: segPts,
  }));

  return { modified: true, replacements };
}

export function getHandlePositions(item: AnnotationItem): Array<{ handle: ResizeHandle; x: number; y: number }> {
  if (item.kind === 'shape' && isDirectionalShape(item) && item.startPoint && item.endPoint) {
    return [
      { handle: 'start', x: item.startPoint.x, y: item.startPoint.y },
      { handle: 'end', x: item.endPoint.x, y: item.endPoint.y },
    ];
  }
  const b = getAnnotationBounds(item);
  const mx = b.x + b.width / 2;
  const my = b.y + b.height / 2;
  return [
    { handle: 'nw', x: b.x, y: b.y },
    { handle: 'n', x: mx, y: b.y },
    { handle: 'ne', x: b.x + b.width, y: b.y },
    { handle: 'e', x: b.x + b.width, y: my },
    { handle: 'se', x: b.x + b.width, y: b.y + b.height },
    { handle: 's', x: mx, y: b.y + b.height },
    { handle: 'sw', x: b.x, y: b.y + b.height },
    { handle: 'w', x: b.x, y: my },
  ];
}
