import { BrowserWindow, Display, screen } from 'electron';
import path from 'path';
import { AppSettings, DisplayInfo, RuntimeState } from '../shared/types';

export class OverlayManager {
  private overlays = new Map<number, BrowserWindow>();
  private getSettings: () => AppSettings;
  private getRuntimeState: () => RuntimeState;
  private getRendererUrl: (query: Record<string, string>) => string;
  private onDisplaysChanged: (displays: DisplayInfo[]) => void;

  constructor(opts: {
    getSettings: () => AppSettings;
    getRuntimeState: () => RuntimeState;
    getRendererUrl: (query: Record<string, string>) => string;
    onDisplaysChanged: (displays: DisplayInfo[]) => void;
  }) {
    this.getSettings = opts.getSettings;
    this.getRuntimeState = opts.getRuntimeState;
    this.getRendererUrl = opts.getRendererUrl;
    this.onDisplaysChanged = opts.onDisplaysChanged;

    screen.on('display-added', () => this.syncDisplays());
    screen.on('display-removed', () => this.syncDisplays());
    screen.on('display-metrics-changed', () => this.syncDisplays());
  }

  public getDisplays(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id;
    const disabled = new Set(this.getSettings().multiMonitor.disabledDisplayIds);
    return screen.getAllDisplays().map((d, idx) => ({
      id: d.id,
      label: d.label || `Display ${idx + 1}${d.id === primaryId ? ' (Primary)' : ''}`,
      bounds: { ...d.bounds },
      workArea: { ...d.workArea },
      scaleFactor: d.scaleFactor,
      isPrimary: d.id === primaryId,
      enabled: !disabled.has(d.id),
    }));
  }

  public syncDisplays(): void {
    const displays = this.getDisplays();
    const enabledIds = new Set(displays.filter((d) => d.enabled).map((d) => d.id));

    for (const [displayId, win] of this.overlays.entries()) {
      if (!enabledIds.has(displayId)) {
        if (!win.isDestroyed()) win.close();
        this.overlays.delete(displayId);
      }
    }

    const rawDisplays = screen.getAllDisplays();
    for (const disp of rawDisplays) {
      if (!enabledIds.has(disp.id)) continue;
      const existing = this.overlays.get(disp.id);
      if (existing && !existing.isDestroyed()) {
        existing.setBounds(disp.bounds);
      } else {
        this.createOverlayForDisplay(disp);
      }
    }

    this.applyRuntimeState(this.getRuntimeState());
    this.applyOBSSettings();
    this.onDisplaysChanged(displays);
  }

  private createOverlayForDisplay(display: Display): void {
    const settings = this.getSettings();
    const preloadPath = path.join(__dirname, '../preload/preload.js');

    const win = new BrowserWindow({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      enableLargerThanScreen: true,
      alwaysOnTop: true,
      skipTaskbar: !settings.obs.exposeOverlayInWindowCapture,
      focusable: false,
      backgroundColor: '#00000000',
      title: `ProScreen Annotator - Drawing Overlay (${display.id})`,
      webPreferences: {
        preload: preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setContentProtection(false);

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.setBounds(display.bounds);
        win.showInactive();
        win.setAlwaysOnTop(true, 'screen-saver');
      }
    });

    const url = this.getRendererUrl({
      role: 'overlay',
      displayId: String(display.id),
    });
    void win.loadURL(url);

    this.overlays.set(display.id, win);
  }

  public applyRuntimeState(state: RuntimeState): void {
    const isInteractive = state.activeTool !== 'cursor';
    for (const win of this.overlays.values()) {
      if (win.isDestroyed()) continue;
      if (isInteractive) {
        win.setIgnoreMouseEvents(false);
        win.setAlwaysOnTop(true, 'screen-saver');
      } else {
        win.setIgnoreMouseEvents(true);
        win.setFocusable(false);
      }
    }
  }

  public setFocusable(focusable: boolean): void {
    for (const win of this.overlays.values()) {
      if (win.isDestroyed()) continue;
      win.setFocusable(focusable);
      if (focusable) {
        win.focus();
      }
    }
  }

  public applyOBSSettings(): void {
    const { exposeOverlayInWindowCapture } = this.getSettings().obs;
    for (const win of this.overlays.values()) {
      if (win.isDestroyed()) continue;
      win.setContentProtection(false);
      win.setSkipTaskbar(!exposeOverlayInWindowCapture);
    }
  }

  public getAllWindows(): BrowserWindow[] {
    return Array.from(this.overlays.values()).filter((w) => !w.isDestroyed());
  }

  public getPrimaryOverlay(): BrowserWindow | null {
    const primaryId = screen.getPrimaryDisplay().id;
    const primary = this.overlays.get(primaryId);
    if (primary && !primary.isDestroyed()) return primary;
    const all = this.getAllWindows();
    return all[0] ?? null;
  }

  public destroyAll(): void {
    for (const win of this.overlays.values()) {
      if (!win.isDestroyed()) win.destroy();
    }
    this.overlays.clear();
  }
}
