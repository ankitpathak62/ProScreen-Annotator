import {
  AnnotationItem,
  GradientConfig,
  NeonSettings,
  Point,
  ShapeAnnotation,
  StrokeAnnotation,
  TextAnnotation,
} from '@shared/types';
import {
  createCanvasGradient,
  hexToRgba,
  mixWithWhite,
  sampleGradient,
} from '@renderer/utils/colorUtils';
import {
  Bounds,
  getAnnotationBounds,
  getHandlePositions,
  isDirectionalShape,
} from '@renderer/utils/geometry';

export class DrawingEngine {
  private scratchCanvas: HTMLCanvasElement;
  private scratchCtx: CanvasRenderingContext2D;

  constructor() {
    this.scratchCanvas = document.createElement('canvas');
    const ctx = this.scratchCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create offscreen 2D context');
    }
    this.scratchCtx = ctx;
  }

  public computeFadeAlpha(item: AnnotationItem, now: number): number {
    if (!item.temporary || item.temporary.expiresAt === 0) return 1;
    const remaining = item.temporary.expiresAt - now;
    if (remaining <= 0) return 0;
    const fadeWindow = Math.min(750, item.temporary.durationMs * 0.3);
    if (remaining < fadeWindow) {
      const t = remaining / fadeWindow;
      return Math.max(0, Math.min(1, t * t * (3 - 2 * t)));
    }
    return 1;
  }

  public renderAnnotation(
    ctx: CanvasRenderingContext2D,
    item: AnnotationItem,
    now: number,
    dpr = 1
  ): void {
    const fadeAlpha = this.computeFadeAlpha(item, now);
    if (fadeAlpha <= 0.005) return;

    ctx.save();
    if (item.kind === 'pencil') {
      this.renderPencilStroke(ctx, item, fadeAlpha, dpr);
    } else if (item.kind === 'highlighter') {
      this.renderHighlighterStroke(ctx, item, fadeAlpha, dpr);
    } else if (item.kind === 'shape') {
      this.renderShape(ctx, item, fadeAlpha, dpr);
    } else if (item.kind === 'text') {
      this.renderText(ctx, item, fadeAlpha);
    }
    ctx.restore();
  }

  public renderSelectionOverlay(
    ctx: CanvasRenderingContext2D,
    item: AnnotationItem
  ): void {
    const bounds = getAnnotationBounds(item);
    ctx.save();

    if (!(item.kind === 'shape' && isDirectionalShape(item))) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(bounds.x - 4, bounds.y - 4, bounds.width + 8, bounds.height + 8);
      ctx.setLineDash([]);
    }

    const handles = getHandlePositions(item);
    for (const h of handles) {
      ctx.fillStyle = '#0B0F19';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderPencilStroke(
    ctx: CanvasRenderingContext2D,
    stroke: StrokeAnnotation,
    fadeAlpha: number,
    dpr: number
  ): void {
    const pts = stroke.points;
    if (pts.length === 0) return;

    const baseAlpha = stroke.color.opacity * fadeAlpha;
    const isNeon =
      stroke.brushMode === 'neon' || stroke.brushMode === 'neon-gradient';
    const isGradient =
      stroke.brushMode === 'gradient' ||
      stroke.brushMode === 'neon-gradient' ||
      stroke.color.activeMode === 'gradient';

    if (isGradient) {
      this.renderGradientStroke(
        ctx,
        pts,
        stroke.size,
        stroke.color.gradient,
        baseAlpha,
        isNeon,
        stroke.neon,
        dpr
      );
      return;
    }

    const solidColor = stroke.color.solidColor;
    if (!isNeon) {
      ctx.globalAlpha = baseAlpha;
      ctx.strokeStyle = solidColor;
      ctx.fillStyle = solidColor;
      this.traceSmoothVariableStroke(ctx, pts, stroke.size);
      return;
    }

    // Solid Neon Pencil: 3-pass luminous neon glow + sharp bright core
    const neon = stroke.neon;
    const intensity = neon.glowIntensity / 100;
    const coreMix = (neon.coreBrightness / 100) * 0.84;
    const coreColor = mixWithWhite(solidColor, coreMix);
    const innerColor = mixWithWhite(solidColor, Math.min(0.42, coreMix * 0.45));

    // Pass 1: Soft outer neon aura
    if (intensity > 0.01 && neon.outerGlowOpacity > 0.01) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * neon.outerGlowOpacity * (0.25 + 0.75 * intensity);
      ctx.strokeStyle = solidColor;
      ctx.fillStyle = solidColor;
      ctx.shadowColor = solidColor;
      ctx.shadowBlur = Math.max(2, neon.glowRadius * 1.5 * intensity);
      this.traceSmoothVariableStroke(ctx, pts, stroke.size * 1.12);
      ctx.restore();
    }

    // Pass 2: Intense inner halo
    if (intensity > 0.01 && neon.innerGlowIntensity > 0.01) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * neon.innerGlowIntensity * (0.35 + 0.65 * intensity);
      ctx.strokeStyle = innerColor;
      ctx.fillStyle = innerColor;
      ctx.shadowColor = solidColor;
      ctx.shadowBlur = Math.max(1, neon.glowRadius * 0.55 * intensity);
      this.traceSmoothVariableStroke(ctx, pts, stroke.size * 0.96);
      ctx.restore();
    }

    // Pass 3: Sharp vivid luminous central core
    ctx.save();
    ctx.globalAlpha = baseAlpha;
    ctx.shadowBlur = 0;
    ctx.strokeStyle = coreColor;
    ctx.fillStyle = coreColor;
    this.traceSmoothVariableStroke(ctx, pts, Math.max(1.2, stroke.size * 0.66));
    ctx.restore();
  }

  private renderHighlighterStroke(
    ctx: CanvasRenderingContext2D,
    stroke: StrokeAnnotation,
    fadeAlpha: number,
    dpr: number
  ): void {
    const pts = stroke.points;
    if (pts.length === 0) return;

    const alpha = Math.max(0.08, Math.min(0.85, stroke.color.opacity)) * fadeAlpha;
    const isGradient =
      stroke.brushMode === 'gradient' ||
      stroke.brushMode === 'neon-gradient' ||
      stroke.color.activeMode === 'gradient';
    const softGlow = Boolean(stroke.highlighterGlow);

    if (isGradient) {
      const neonLike: NeonSettings = {
        glowIntensity: softGlow ? 45 : 0,
        glowRadius: softGlow ? 10 : 0,
        coreBrightness: 0,
        outerGlowOpacity: softGlow ? 0.35 : 0,
        innerGlowIntensity: 0,
      };
      this.renderGradientStroke(
        ctx,
        pts,
        stroke.size,
        stroke.color.gradient,
        alpha,
        softGlow,
        neonLike,
        dpr,
        false
      );
      return;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = stroke.color.solidColor;
    ctx.fillStyle = stroke.color.solidColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (softGlow) {
      ctx.shadowColor = stroke.color.solidColor;
      ctx.shadowBlur = 12;
    }
    this.traceSmoothPath(ctx, pts, stroke.size);
    ctx.stroke();
    ctx.restore();
  }

  private renderGradientStroke(
    ctx: CanvasRenderingContext2D,
    pts: Point[],
    size: number,
    gradient: GradientConfig,
    baseAlpha: number,
    withNeon: boolean,
    neon: NeonSettings,
    dpr: number,
    drawBrightCore = true
  ): void {
    const bounds = this.getPointsBounds(pts, size + (withNeon ? neon.glowRadius * 2.2 : 8));
    const scratchW = Math.max(2, Math.ceil(bounds.width * dpr));
    const scratchH = Math.max(2, Math.ceil(bounds.height * dpr));

    if (scratchW > 4096 || scratchH > 4096) {
      // Safe fallback for giant strokes spanning extreme coordinates
      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.strokeStyle = sampleGradient(gradient, 0.5);
      this.traceSmoothVariableStroke(ctx, pts, size);
      ctx.restore();
      return;
    }

    if (this.scratchCanvas.width < scratchW) this.scratchCanvas.width = scratchW;
    if (this.scratchCanvas.height < scratchH) this.scratchCanvas.height = scratchH;

    const sctx = this.scratchCtx;
    sctx.save();
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, scratchW, scratchH);
    sctx.scale(dpr, dpr);
    sctx.translate(-bounds.x, -bounds.y);

    // Paint true arc-length (or radial) gradient stroke onto scratch buffer
    this.drawArcGradientPath(sctx, pts, size, gradient, 0);
    sctx.restore();

    const intensity = neon.glowIntensity / 100;

    if (withNeon && intensity > 0.01) {
      // Multi-color outer glow using blurred gradient scratch image
      if (neon.outerGlowOpacity > 0.01) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * neon.outerGlowOpacity * (0.28 + 0.72 * intensity);
        ctx.filter = `blur(${Math.max(1, neon.glowRadius * 0.72 * intensity)}px)`;
        ctx.drawImage(
          this.scratchCanvas,
          0,
          0,
          scratchW,
          scratchH,
          bounds.x,
          bounds.y,
          bounds.width,
          bounds.height
        );
        ctx.restore();
      }

      // Multi-color inner glow
      if (neon.innerGlowIntensity > 0.01) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * neon.innerGlowIntensity * (0.35 + 0.65 * intensity);
        ctx.filter = `blur(${Math.max(0.5, neon.glowRadius * 0.25 * intensity)}px)`;
        ctx.drawImage(
          this.scratchCanvas,
          0,
          0,
          scratchW,
          scratchH,
          bounds.x,
          bounds.y,
          bounds.width,
          bounds.height
        );
        ctx.restore();
      }
    }

    // Sharp gradient layer
    ctx.save();
    ctx.globalAlpha = baseAlpha;
    ctx.filter = 'none';
    ctx.drawImage(
      this.scratchCanvas,
      0,
      0,
      scratchW,
      scratchH,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height
    );
    ctx.restore();

    // Bright central neon core along the gradient stroke
    if (withNeon && drawBrightCore && neon.coreBrightness > 5) {
      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, scratchW, scratchH);
      sctx.scale(dpr, dpr);
      sctx.translate(-bounds.x, -bounds.y);
      this.drawArcGradientPath(
        sctx,
        pts,
        Math.max(1.2, size * 0.58),
        gradient,
        (neon.coreBrightness / 100) * 0.8
      );
      sctx.restore();

      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.drawImage(
        this.scratchCanvas,
        0,
        0,
        scratchW,
        scratchH,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height
      );
      ctx.restore();
    }
  }

  private drawArcGradientPath(
    ctx: CanvasRenderingContext2D,
    pts: Point[],
    baseSize: number,
    gradient: GradientConfig,
    brighten: number
  ): void {
    if (pts.length === 0) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (pts.length === 1) {
      const col = mixWithWhite(sampleGradient(gradient, 0), brighten);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, (baseSize * (pts[0].pressure ?? 1)) / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (gradient.type === 'radial') {
      const bounds = this.getPointsBounds(pts, baseSize);
      ctx.strokeStyle = createCanvasGradient(ctx, gradient, bounds, brighten);
      this.traceSmoothVariableStroke(ctx, pts, baseSize);
      return;
    }

    // Arc-length evaluation so gradient flows organically along the drawn stroke
    const cumLengths: number[] = [0];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cumLengths.push(totalLen);
    }
    const denom = Math.max(1, totalLen);

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const t0 = cumLengths[i] / denom;
      const t1 = cumLengths[i + 1] / denom;
      const c0 = mixWithWhite(sampleGradient(gradient, t0), brighten);
      const c1 = mixWithWhite(sampleGradient(gradient, t1), brighten);

      if (Math.hypot(p1.x - p0.x, p1.y - p0.y) < 0.25) {
        ctx.strokeStyle = c0;
      } else {
        const segGrad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
        segGrad.addColorStop(0, c0);
        segGrad.addColorStop(1, c1);
        ctx.strokeStyle = segGrad;
      }

      const pFactor = ((p0.pressure ?? 1) + (p1.pressure ?? 1)) * 0.5;
      ctx.lineWidth = Math.max(1, baseSize * pFactor);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  private traceSmoothVariableStroke(
    ctx: CanvasRenderingContext2D,
    pts: Point[],
    baseSize: number
  ): void {
    if (pts.length === 0) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, (baseSize * (pts[0].pressure ?? 1)) / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const hasPressure = pts.some(
      (p) => p.pressure !== undefined && Math.abs(p.pressure - 1) > 0.03
    );

    if (!hasPressure) {
      this.traceSmoothPath(ctx, pts, baseSize);
      ctx.stroke();
      return;
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const pFactor = ((p0.pressure ?? 1) + (p1.pressure ?? 1)) * 0.5;
      ctx.lineWidth = Math.max(1, baseSize * pFactor);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  private traceSmoothPath(
    ctx: CanvasRenderingContext2D,
    pts: Point[],
    lineWidth: number
  ): void {
    ctx.lineWidth = Math.max(1, lineWidth);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  private renderShape(
    ctx: CanvasRenderingContext2D,
    shape: ShapeAnnotation,
    fadeAlpha: number,
    dpr: number
  ): void {
    const bounds = getAnnotationBounds(shape);

    // Fill pass
    if (shape.fillEnabled && !isDirectionalShape(shape)) {
      ctx.save();
      ctx.globalAlpha = shape.fillColor.opacity * fadeAlpha;
      this.buildShapePath(ctx, shape);
      if (shape.fillColor.activeMode === 'gradient') {
        ctx.fillStyle = createCanvasGradient(ctx, shape.fillColor.gradient, bounds);
      } else {
        ctx.fillStyle = shape.fillColor.solidColor;
      }
      ctx.fill();
      ctx.restore();
    }

    const baseAlpha = shape.borderColor.opacity * fadeAlpha;
    const isNeon =
      shape.brushMode === 'neon' || shape.brushMode === 'neon-gradient';
    const isGradient =
      shape.brushMode === 'gradient' ||
      shape.brushMode === 'neon-gradient' ||
      shape.borderColor.activeMode === 'gradient';

    if (isGradient) {
      this.renderGradientShapeStroke(ctx, shape, bounds, baseAlpha, isNeon, dpr);
      return;
    }

    const color = shape.borderColor.solidColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (!isNeon) {
      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, shape.borderThickness);
      this.buildShapePath(ctx, shape);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const neon = shape.neon;
    const intensity = neon.glowIntensity / 100;
    const coreMix = (neon.coreBrightness / 100) * 0.82;
    const coreColor = mixWithWhite(color, coreMix);
    const innerColor = mixWithWhite(color, Math.min(0.4, coreMix * 0.45));

    if (intensity > 0.01 && neon.outerGlowOpacity > 0.01) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * neon.outerGlowOpacity * (0.25 + 0.75 * intensity);
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(2, neon.glowRadius * 1.5 * intensity);
      ctx.lineWidth = Math.max(1, shape.borderThickness * 1.12);
      this.buildShapePath(ctx, shape);
      ctx.stroke();
      ctx.restore();
    }

    if (intensity > 0.01 && neon.innerGlowIntensity > 0.01) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * neon.innerGlowIntensity * (0.35 + 0.65 * intensity);
      ctx.strokeStyle = innerColor;
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(1, neon.glowRadius * 0.55 * intensity);
      ctx.lineWidth = Math.max(1, shape.borderThickness * 0.96);
      this.buildShapePath(ctx, shape);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = baseAlpha;
    ctx.shadowBlur = 0;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = Math.max(1.2, shape.borderThickness * 0.68);
    this.buildShapePath(ctx, shape);
    ctx.stroke();
    ctx.restore();
  }

  private renderGradientShapeStroke(
    ctx: CanvasRenderingContext2D,
    shape: ShapeAnnotation,
    bounds: Bounds,
    baseAlpha: number,
    withNeon: boolean,
    dpr: number
  ): void {
    const pad = shape.borderThickness + (withNeon ? shape.neon.glowRadius * 2 : 16) + 20;
    const box: Bounds = {
      x: bounds.x - pad,
      y: bounds.y - pad,
      width: Math.max(4, bounds.width + pad * 2),
      height: Math.max(4, bounds.height + pad * 2),
    };
    const scratchW = Math.ceil(box.width * dpr);
    const scratchH = Math.ceil(box.height * dpr);

    if (scratchW > 4096 || scratchH > 4096) return;
    if (this.scratchCanvas.width < scratchW) this.scratchCanvas.width = scratchW;
    if (this.scratchCanvas.height < scratchH) this.scratchCanvas.height = scratchH;

    const sctx = this.scratchCtx;
    sctx.save();
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, scratchW, scratchH);
    sctx.scale(dpr, dpr);
    sctx.translate(-box.x, -box.y);
    sctx.lineCap = 'round';
    sctx.lineJoin = 'round';
    sctx.lineWidth = Math.max(1, shape.borderThickness);
    sctx.strokeStyle = createCanvasGradient(sctx, shape.borderColor.gradient, bounds, 0);
    this.buildShapePath(sctx, shape);
    sctx.stroke();
    sctx.restore();

    const neon = shape.neon;
    const intensity = neon.glowIntensity / 100;

    if (withNeon && intensity > 0.01) {
      if (neon.outerGlowOpacity > 0.01) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * neon.outerGlowOpacity * (0.28 + 0.72 * intensity);
        ctx.filter = `blur(${Math.max(1, neon.glowRadius * 0.72 * intensity)}px)`;
        ctx.drawImage(this.scratchCanvas, 0, 0, scratchW, scratchH, box.x, box.y, box.width, box.height);
        ctx.restore();
      }
      if (neon.innerGlowIntensity > 0.01) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * neon.innerGlowIntensity * (0.35 + 0.65 * intensity);
        ctx.filter = `blur(${Math.max(0.5, neon.glowRadius * 0.24 * intensity)}px)`;
        ctx.drawImage(this.scratchCanvas, 0, 0, scratchW, scratchH, box.x, box.y, box.width, box.height);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalAlpha = baseAlpha;
    ctx.filter = 'none';
    ctx.drawImage(this.scratchCanvas, 0, 0, scratchW, scratchH, box.x, box.y, box.width, box.height);
    ctx.restore();

    if (withNeon && neon.coreBrightness > 5) {
      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, scratchW, scratchH);
      sctx.scale(dpr, dpr);
      sctx.translate(-box.x, -box.y);
      sctx.lineCap = 'round';
      sctx.lineJoin = 'round';
      sctx.lineWidth = Math.max(1.2, shape.borderThickness * 0.6);
      sctx.strokeStyle = createCanvasGradient(
        sctx,
        shape.borderColor.gradient,
        bounds,
        (neon.coreBrightness / 100) * 0.8
      );
      this.buildShapePath(sctx, shape);
      sctx.stroke();
      sctx.restore();

      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.drawImage(this.scratchCanvas, 0, 0, scratchW, scratchH, box.x, box.y, box.width, box.height);
      ctx.restore();
    }
  }

  private buildShapePath(ctx: CanvasRenderingContext2D, shape: ShapeAnnotation): void {
    const { x, y, width: w, height: h, shapeType } = shape;
    ctx.beginPath();

    switch (shapeType) {
      case 'rectangle':
        ctx.rect(x, y, w, h);
        break;

      case 'rounded-rectangle': {
        const r = Math.min(20, Math.min(w, h) * 0.25);
        ctx.roundRect(x, y, w, h, r);
        break;
      }

      case 'circle': {
        const side = Math.min(w, h);
        const cx = x + w / 2;
        const cy = y + h / 2;
        ctx.arc(cx, cy, Math.max(1, side / 2), 0, Math.PI * 2);
        break;
      }

      case 'oval': {
        ctx.ellipse(
          x + w / 2,
          y + h / 2,
          Math.max(1, w / 2),
          Math.max(1, h / 2),
          0,
          0,
          Math.PI * 2
        );
        break;
      }

      case 'line': {
        const s = shape.startPoint ?? { x, y };
        const e = shape.endPoint ?? { x: x + w, y: y + h };
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(e.x, e.y);
        break;
      }

      case 'arrow':
      case 'double-arrow': {
        const s = shape.startPoint ?? { x, y };
        const e = shape.endPoint ?? { x: x + w, y: y + h };
        const angle = Math.atan2(e.y - s.y, e.x - s.x);
        const headLen = Math.max(12, Math.min(34, shape.borderThickness * 3.8));
        const headAngle = Math.PI / 6.5;

        ctx.moveTo(s.x, s.y);
        ctx.lineTo(e.x, e.y);

        // End arrowhead
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(
          e.x - headLen * Math.cos(angle - headAngle),
          e.y - headLen * Math.sin(angle - headAngle)
        );
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(
          e.x - headLen * Math.cos(angle + headAngle),
          e.y - headLen * Math.sin(angle + headAngle)
        );

        if (shapeType === 'double-arrow') {
          const revAngle = angle + Math.PI;
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(
            s.x - headLen * Math.cos(revAngle - headAngle),
            s.y - headLen * Math.sin(revAngle - headAngle)
          );
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(
            s.x - headLen * Math.cos(revAngle + headAngle),
            s.y - headLen * Math.sin(revAngle + headAngle)
          );
        }
        break;
      }

      case 'triangle': {
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        break;
      }

      case 'diamond': {
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w, y + h / 2);
        ctx.lineTo(x + w / 2, y + h);
        ctx.lineTo(x, y + h / 2);
        ctx.closePath();
        break;
      }

      case 'polygon': {
        const sides = Math.max(3, Math.min(12, shape.polygonSides ?? 6));
        const cx = x + w / 2;
        const cy = y + h / 2;
        const rx = Math.max(1, w / 2);
        const ry = Math.max(1, h / 2);
        for (let i = 0; i < sides; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / sides;
          const px = cx + rx * Math.cos(a);
          const py = cy + ry * Math.sin(a);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        break;
      }
    }
  }

  private renderText(
    ctx: CanvasRenderingContext2D,
    item: TextAnnotation,
    fadeAlpha: number
  ): void {
    const lines = item.text.split('\n');
    const lineHeight = item.fontSize * 1.25;
    const font = `${item.bold ? '700' : '500'} ${item.fontSize}px "Segoe UI", Inter, system-ui, sans-serif`;

    ctx.save();
    ctx.font = font;
    ctx.textBaseline = 'top';

    if (item.useNeon) {
      const intensity = item.neon.glowIntensity / 100;
      ctx.globalAlpha = item.opacity * fadeAlpha * item.neon.outerGlowOpacity;
      ctx.fillStyle = item.color;
      ctx.shadowColor = item.color;
      ctx.shadowBlur = Math.max(2, item.neon.glowRadius * 1.2 * intensity);
      lines.forEach((line, idx) => {
        ctx.fillText(line, item.x, item.y + idx * lineHeight);
      });

      ctx.globalAlpha = item.opacity * fadeAlpha;
      ctx.shadowBlur = Math.max(1, item.neon.glowRadius * 0.4 * intensity);
      ctx.fillStyle = mixWithWhite(item.color, (item.neon.coreBrightness / 100) * 0.72);
      lines.forEach((line, idx) => {
        ctx.fillText(line, item.x, item.y + idx * lineHeight);
      });
    } else {
      ctx.globalAlpha = item.opacity * fadeAlpha;
      ctx.fillStyle = item.color;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 4;
      lines.forEach((line, idx) => {
        ctx.fillText(line, item.x, item.y + idx * lineHeight);
      });
    }
    ctx.restore();
  }

  private getPointsBounds(pts: Point[], padding: number): Bounds {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      x: minX - padding,
      y: minY - padding,
      width: Math.max(4, maxX - minX + padding * 2),
      height: Math.max(4, maxY - minY + padding * 2),
    };
  }
}

export function renderLivePreviewSnippet(
  canvas: HTMLCanvasElement,
  opts: {
    kind: 'pencil' | 'highlighter' | 'shape';
    color: {
      activeMode: 'solid' | 'gradient';
      solidColor: string;
      opacity: number;
      gradient: GradientConfig;
    };
    brushMode: 'normal' | 'neon' | 'gradient' | 'neon-gradient';
    size: number;
    neon: NeonSettings;
    highlighterGlow?: boolean;
  }
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 240;
  const h = canvas.clientHeight || 64;

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const pts: Point[] = [];
  const samples = 24;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = 22 + t * (w - 44);
    const y = h / 2 + Math.sin(t * Math.PI * 2) * (h * 0.24);
    pts.push({ x, y, pressure: 1 });
  }

  const engine = new DrawingEngine();
  const previewStroke: StrokeAnnotation = {
    id: 'preview',
    kind: opts.kind === 'highlighter' ? 'highlighter' : 'pencil',
    zIndex: 1,
    createdAt: 0,
    points: pts,
    size: Math.min(opts.size, 24),
    brushMode: opts.brushMode,
    color: opts.color,
    neon: opts.neon,
    highlighterGlow: opts.highlighterGlow,
  };

  engine.renderAnnotation(ctx, previewStroke, 0, dpr);
  ctx.restore();
}

export function hexBrightnessPreview(hex: string): string {
  return hexToRgba(hex, 1);
}
