import { BrowserWindow, screen } from 'electron';
import path from 'path';
import { AppSettings } from '../shared/types';
import { SettingsStore } from './settingsStore';

export class WindowManager {
  private floatingButtonWin: BrowserWindow | null = null;
  private toolbarWin: BrowserWindow | null = null;
  private settingsWin: BrowserWindow | null = null;
  private settingsStore: SettingsStore;
  private getRendererUrl: (query: Record<string, string>) => string;
  private onToolbarClosed?: () => void;

  constructor(opts: {
    settingsStore: SettingsStore;
    getRendererUrl: (query: Record<string, string>) => string;
    onToolbarClosed?: () => void;
  }) {
    this.settingsStore = opts.settingsStore;
    this.getRendererUrl = opts.getRendererUrl;
    this.onToolbarClosed = opts.onToolbarClosed;
  }

  public createFloatingButton(): BrowserWindow {
    if (this.floatingButtonWin && !this.floatingButtonWin.isDestroyed()) {
      return this.floatingButtonWin;
    }

    const settings = this.settingsStore.getAll();
    const primary = screen.getPrimaryDisplay().workArea;
    const winSize = 84;

    const savedPos = settings.general.rememberToolbarPosition
      ? settings.windowPositions.floatingButton
      : undefined;

    const x = savedPos ? savedPos.x : primary.x + primary.width - winSize - 24;
    const y = savedPos ? savedPos.y : primary.y + Math.round(primary.height * 0.35);

    const win = new BrowserWindow({
      x,
      y,
      width: winSize,
      height: winSize,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      backgroundColor: '#00000000',
      title: 'ProScreen Annotator - Floating Button',
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setContentProtection(!settings.obs.showFloatingButtonInRecording);

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        this.clampWindowToDisplays(win);
        win.showInactive();
      }
    });

    void win.loadURL(this.getRendererUrl({ role: 'floating-button' }));
    this.floatingButtonWin = win;
    return win;
  }

  public createToolbarWindow(): BrowserWindow {
    if (this.toolbarWin && !this.toolbarWin.isDestroyed()) {
      return this.toolbarWin;
    }

    const settings = this.settingsStore.getAll();
    const primary = screen.getPrimaryDisplay().workArea;
    const initialWidth = 760;
    const initialHeight = 96;

    const savedPos = settings.general.rememberToolbarPosition
      ? settings.windowPositions.toolbar
      : undefined;

    const x = savedPos
      ? savedPos.x
      : primary.x + Math.round((primary.width - initialWidth) / 2);
    const y = savedPos ? savedPos.y : primary.y + 20;

    const win = new BrowserWindow({
      x,
      y,
      width: initialWidth,
      height: initialHeight,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: true,
      show: false,
      backgroundColor: '#00000000',
      title: 'ProScreen Annotator - Toolbar',
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setContentProtection(!settings.obs.showToolbarInRecording);

    win.on('closed', () => {
      this.toolbarWin = null;
      this.onToolbarClosed?.();
    });

    void win.loadURL(this.getRendererUrl({ role: 'toolbar' }));
    this.toolbarWin = win;
    return win;
  }

  public setToolbarVisible(visible: boolean): void {
    const win = this.createToolbarWindow();
    if (visible) {
      this.clampWindowToDisplays(win);
      win.showInactive();
      win.setAlwaysOnTop(true, 'screen-saver');
    } else {
      win.hide();
    }
  }

  public setToolbarBounds(width: number, height: number): void {
    const win = this.toolbarWin;
    if (!win || win.isDestroyed()) return;
    const current = win.getBounds();
    const clampedW = Math.max(320, Math.min(1100, Math.round(width)));
    const clampedH = Math.max(68, Math.min(760, Math.round(height)));
    if (current.width !== clampedW || current.height !== clampedH) {
      win.setBounds({
        x: current.x,
        y: current.y,
        width: clampedW,
        height: clampedH,
      });
      this.clampWindowToDisplays(win);
    }
  }

  public setToolbarIgnoreMouse(ignore: boolean): void {
    const win = this.toolbarWin;
    if (!win || win.isDestroyed()) return;
    if (ignore) {
      win.setIgnoreMouseEvents(true, { forward: true });
    } else {
      win.setIgnoreMouseEvents(false);
    }
  }

  public moveFloatingButton(dx: number, dy: number): void {
    const win = this.floatingButtonWin;
    if (!win || win.isDestroyed()) return;
    const b = win.getBounds();
    const nx = Math.round(b.x + dx);
    const ny = Math.round(b.y + dy);
    win.setPosition(nx, ny);
    this.clampWindowToDisplays(win);
    const finalB = win.getBounds();
    this.settingsStore.update({
      windowPositions: {
        ...this.settingsStore.getAll().windowPositions,
        floatingButton: { x: finalB.x, y: finalB.y },
      },
    });
  }

  public moveToolbar(dx: number, dy: number): void {
    const win = this.toolbarWin;
    if (!win || win.isDestroyed()) return;
    const b = win.getBounds();
    const nx = Math.round(b.x + dx);
    const ny = Math.round(b.y + dy);
    win.setPosition(nx, ny);
    this.clampWindowToDisplays(win);
    const finalB = win.getBounds();
    this.settingsStore.update({
      windowPositions: {
        ...this.settingsStore.getAll().windowPositions,
        toolbar: { x: finalB.x, y: finalB.y },
      },
    });
  }

  public openSettingsWindow(tab?: string): void {
    if (this.settingsWin && !this.settingsWin.isDestroyed()) {
      this.settingsWin.show();
      this.settingsWin.focus();
      if (tab) {
        this.settingsWin.webContents.send('settings:navigate-tab', tab);
      }
      return;
    }

    const win = new BrowserWindow({
      width: 920,
      height: 660,
      minWidth: 780,
      minHeight: 540,
      frame: false,
      transparent: false,
      backgroundColor: '#0A0C10',
      resizable: true,
      center: true,
      title: 'ProScreen Annotator — Settings',
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    win.on('closed', () => {
      this.settingsWin = null;
    });

    const query: Record<string, string> = { role: 'settings' };
    if (tab) query.tab = tab;
    void win.loadURL(this.getRendererUrl(query));
    this.settingsWin = win;
  }

  public closeSettingsWindow(): void {
    if (this.settingsWin && !this.settingsWin.isDestroyed()) {
      this.settingsWin.close();
    }
  }

  public applyOBSSettings(settings: AppSettings): void {
    if (this.floatingButtonWin && !this.floatingButtonWin.isDestroyed()) {
      this.floatingButtonWin.setContentProtection(!settings.obs.showFloatingButtonInRecording);
    }
    if (this.toolbarWin && !this.toolbarWin.isDestroyed()) {
      this.toolbarWin.setContentProtection(!settings.obs.showToolbarInRecording);
    }
  }

  public getAllWindows(): BrowserWindow[] {
    const wins: BrowserWindow[] = [];
    if (this.floatingButtonWin && !this.floatingButtonWin.isDestroyed()) {
      wins.push(this.floatingButtonWin);
    }
    if (this.toolbarWin && !this.toolbarWin.isDestroyed()) {
      wins.push(this.toolbarWin);
    }
    if (this.settingsWin && !this.settingsWin.isDestroyed()) {
      wins.push(this.settingsWin);
    }
    return wins;
  }

  public destroyAll(): void {
    for (const w of this.getAllWindows()) {
      w.destroy();
    }
    this.floatingButtonWin = null;
    this.toolbarWin = null;
    this.settingsWin = null;
  }

  private clampWindowToDisplays(win: BrowserWindow): void {
    const bounds = win.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const wa = display.workArea;

    const maxX = Math.max(wa.x, wa.x + wa.width - bounds.width);
    const maxY = Math.max(wa.y, wa.y + wa.height - bounds.height);
    const clampedX = Math.min(Math.max(bounds.x, wa.x), maxX);
    const clampedY = Math.min(Math.max(bounds.y, wa.y), maxY);

    if (clampedX !== bounds.x || clampedY !== bounds.y) {
      win.setPosition(clampedX, clampedY);
    }
  }
}
