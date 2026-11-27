import { DisplayInfo, Point } from '@shared/types';

export class CoordinateManager {
  private display: DisplayInfo;

  constructor(display: DisplayInfo) {
    this.display = display;
  }

  public updateDisplay(display: DisplayInfo): void {
    this.display = display;
  }

  public getDisplayBounds() {
    return this.display.bounds;
  }

  public getScaleFactor(): number {
    return window.devicePixelRatio || this.display.scaleFactor || 1;
  }

  /** Converts local overlay window client coordinates to global virtual-desktop DIP coordinates. */
  public localToGlobal(clientX: number, clientY: number, pressure?: number): Point {
    return {
      x: clientX + this.display.bounds.x,
      y: clientY + this.display.bounds.y,
      pressure,
    };
  }

  /** Converts global virtual-desktop DIP coordinates to local overlay canvas coordinates. */
  public globalToLocal(globalX: number, globalY: number): { x: number; y: number } {
    return {
      x: globalX - this.display.bounds.x,
      y: globalY - this.display.bounds.y,
    };
  }
}
