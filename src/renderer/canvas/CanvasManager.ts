import { AnnotationItem, DisplayInfo } from '@shared/types';
import { DrawingEngine } from './DrawingEngine';

export class CanvasManager {
  private staticCanvas: HTMLCanvasElement;
  private dynamicCanvas: HTMLCanvasElement;
  private staticCtx: CanvasRenderingContext2D;
  private dynamicCtx: CanvasRenderingContext2D;
  private engine: DrawingEngine;
  private display: DisplayInfo;
  private dpr = 1;

  private annotations: AnnotationItem[] = [];
  private activeItem: AnnotationItem | null = null;
  private remoteLiveItem: AnnotationItem | null = null;
  private selectedId: string | null = null;
  private annotationsVisible = true;
  private eraserCursor: { x: number; y: number; radius: number } | null = null;

  private rafId: number | null = null;
  private staticDirty = true;
  private dynamicDirty = true;

  constructor(
    staticCanvas: HTMLCanvasElement,
    dynamicCanvas: HTMLCanvasElement,
    display: DisplayInfo
  ) {
    this.staticCanvas = staticCanvas;
    this.dynamicCanvas = dynamicCanvas;
    const sCtx = staticCanvas.getContext('2d');
    const dCtx = dynamicCanvas.getContext('2d');
    if (!sCtx || !dCtx) {
      throw new Error('Could not initialize 2D canvas contexts');
    }
    this.staticCtx = sCtx;
    this.dynamicCtx = dCtx;
    this.engine = new DrawingEngine();
    this.display = display;
    this.resize();
  }

  public updateDisplay(display: DisplayInfo): void {
    this.display = display;
    this.resize();
  }

  public resize(): void {
    this.dpr = window.devicePixelRatio || this.display.scaleFactor || 1;
    const w = Math.max(1, this.display.bounds.width);
    const h = Math.max(1, this.display.bounds.height);

    for (const c of [this.staticCanvas, this.dynamicCanvas]) {
      c.width = Math.round(w * this.dpr);
      c.height = Math.round(h * this.dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }

    this.staticDirty = true;
    this.dynamicDirty = true;
    this.scheduleRender();
  }

  public setAnnotations(items: AnnotationItem[]): void {
    this.annotations = items;
    this.staticDirty = true;
    this.dynamicDirty = true;
    this.scheduleRender();
  }

  public setActiveItem(item: AnnotationItem | null): void {
    this.activeItem = item;
    this.dynamicDirty = true;
    this.scheduleRender();
  }

  public setRemoteLiveItem(item: AnnotationItem | null): void {
    this.remoteLiveItem = item;
    this.dynamicDirty = true;
    this.scheduleRender();
  }

  public setSelectedId(id: string | null): void {
    if (this.selectedId !== id) {
      this.selectedId = id;
      this.dynamicDirty = true;
      this.scheduleRender();
    }
  }

  public setAnnotationsVisible(visible: boolean): void {
    if (this.annotationsVisible !== visible) {
      this.annotationsVisible = visible;
      this.staticDirty = true;
      this.dynamicDirty = true;
      this.scheduleRender();
    }
  }

  public setEraserCursor(cursor: { x: number; y: number; radius: number } | null): void {
    this.eraserCursor = cursor;
    this.dynamicDirty = true;
    this.scheduleRender();
  }

  private scheduleRender(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => this.renderFrame());
  }

  private renderFrame(): void {
    this.rafId = null;
    const w = this.display.bounds.width;
    const h = this.display.bounds.height;
    const ox = -this.display.bounds.x;
    const oy = -this.display.bounds.y;
    const now = Date.now();

    if (this.staticDirty) {
      this.staticDirty = false;
      this.staticCtx.save();
      this.staticCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.staticCtx.clearRect(0, 0, w, h);

      if (this.annotationsVisible) {
        this.staticCtx.translate(ox, oy);
        const permanent = [...this.annotations]
          .filter((it) => !it.temporary)
          .sort((a, b) => a.zIndex - b.zIndex);
        for (const item of permanent) {
          this.engine.renderAnnotation(this.staticCtx, item, now, this.dpr);
        }
      }
      this.staticCtx.restore();
    }

    const tempItems = this.annotationsVisible
      ? this.annotations.filter((it) => Boolean(it.temporary))
      : [];

    if (this.dynamicDirty || tempItems.length > 0) {
      this.dynamicDirty = false;
      this.dynamicCtx.save();
      this.dynamicCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.dynamicCtx.clearRect(0, 0, w, h);
      this.dynamicCtx.translate(ox, oy);

      if (this.annotationsVisible) {
        const sortedTemp = [...tempItems].sort((a, b) => a.zIndex - b.zIndex);
        for (const item of sortedTemp) {
          this.engine.renderAnnotation(this.dynamicCtx, item, now, this.dpr);
        }

        if (this.remoteLiveItem) {
          this.engine.renderAnnotation(this.dynamicCtx, this.remoteLiveItem, now, this.dpr);
        }
        if (this.activeItem) {
          this.engine.renderAnnotation(this.dynamicCtx, this.activeItem, now, this.dpr);
        }

        if (this.selectedId) {
          const selected = this.annotations.find((it) => it.id === this.selectedId);
          if (selected) {
            this.engine.renderSelectionOverlay(this.dynamicCtx, selected);
          }
        }
      }

      if (this.eraserCursor) {
        this.dynamicCtx.save();
        this.dynamicCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        this.dynamicCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        this.dynamicCtx.lineWidth = 1.5;
        this.dynamicCtx.beginPath();
        this.dynamicCtx.arc(
          this.eraserCursor.x,
          this.eraserCursor.y,
          this.eraserCursor.radius,
          0,
          Math.PI * 2
        );
        this.dynamicCtx.fill();
        this.dynamicCtx.stroke();
        this.dynamicCtx.restore();
      }

      this.dynamicCtx.restore();

      if (tempItems.length > 0) {
        this.scheduleRender();
      }
    }
  }

  public async exportToPngDataUrl(backgroundDataUrl?: string): Promise<string> {
    const w = this.display.bounds.width;
    const h = this.display.bounds.height;
    const dpr = this.dpr;
    const out = document.createElement('canvas');
    out.width = Math.round(w * dpr);
    out.height = Math.round(h * dpr);
    const ctx = out.getContext('2d');
    if (!ctx) return '';

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (backgroundDataUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, w, h);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = backgroundDataUrl;
      });
    }

    ctx.translate(-this.display.bounds.x, -this.display.bounds.y);
    const now = Date.now();
    const sorted = [...this.annotations].sort((a, b) => a.zIndex - b.zIndex);
    for (const item of sorted) {
      this.engine.renderAnnotation(ctx, item, now, dpr);
    }
    ctx.restore();

    return out.toDataURL('image/png');
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
