import { Menu, Tray, app, nativeImage } from 'electron';
import fs from 'fs';
import path from 'path';
import { APP_NAME } from '../shared/constants';
import { RuntimeState } from '../shared/types';

export interface TrayHandlers {
  onToggleAnnotation: () => void;
  onToggleToolbar: () => void;
  onToggleAnnotationsVisible: () => void;
  onClearScreen: () => void;
  onExportPng: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
}

export class TrayManager {
  private tray: Tray | null = null;
  private handlers: TrayHandlers;

  constructor(handlers: TrayHandlers) {
    this.handlers = handlers;
  }

  public create(initialState: RuntimeState): void {
    if (this.tray) return;

    const icon = this.loadTrayIcon();
    this.tray = new Tray(icon);
    this.tray.setToolTip(APP_NAME);
    this.tray.on('click', () => this.handlers.onToggleToolbar());
    this.updateMenu(initialState);
  }

  public updateMenu(state: RuntimeState): void {
    if (!this.tray) return;
    const isAnnotating = state.activeTool !== 'cursor';

    const menu = Menu.buildFromTemplate([
      {
        label: isAnnotating ? 'Switch to Cursor Mode' : 'Start Annotating',
        click: () => this.handlers.onToggleAnnotation(),
      },
      {
        label: state.toolbarExpanded ? 'Hide Floating Toolbar' : 'Show Floating Toolbar',
        click: () => this.handlers.onToggleToolbar(),
      },
      {
        label: state.annotationsVisible ? 'Hide All Annotations' : 'Restore Annotations',
        click: () => this.handlers.onToggleAnnotationsVisible(),
      },
      { type: 'separator' },
      {
        label: 'Clear Screen',
        enabled: state.annotationCount > 0,
        click: () => this.handlers.onClearScreen(),
      },
      {
        label: 'Export Transparent PNG...',
        enabled: state.annotationCount > 0,
        click: () => this.handlers.onExportPng(),
      },
      { type: 'separator' },
      {
        label: 'Settings...',
        click: () => this.handlers.onOpenSettings(),
      },
      { type: 'separator' },
      {
        label: 'Quit ProScreen Annotator',
        click: () => this.handlers.onQuit(),
      },
    ]);

    this.tray.setContextMenu(menu);
  }

  private loadTrayIcon(): Electron.NativeImage {
    const candidates = [
      path.join(app.getAppPath(), 'build', 'icon.png'),
      path.join(process.resourcesPath ?? '', 'build', 'icon.png'),
      path.join(process.cwd(), 'build', 'icon.png'),
      path.join(__dirname, '../../build/icon.png'),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const img = nativeImage.createFromPath(candidate);
        if (!img.isEmpty()) {
          return img.resize({ width: 16, height: 16 });
        }
      }
    }

    // Fallback 16x16 SVG data URL rendered to nativeImage
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#11131A"/>
      <path d="M9 22L21 10M21 10H14M21 10V17" stroke="#00F5FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
    return nativeImage.createFromDataURL(
      `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    );
  }

  public destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }
}
