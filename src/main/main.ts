import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { IPC_CHANNELS } from '../shared/constants';
import { RuntimeState, ToolType } from '../shared/types';
import { AnnotationStore } from './annotationStore';
import { exportAnnotationsToPng, registerIpcHandlers } from './ipcHandlers';
import { OverlayManager } from './overlayManager';
import { SettingsStore } from './settingsStore';
import { ShortcutManager } from './shortcutManager';
import { TrayManager } from './trayManager';
import { WindowManager } from './windowManager';

const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
const distIndexPath = path.join(__dirname, '../../dist/index.html');
const useDevServer =
  Boolean(process.env.VITE_DEV_SERVER_URL) ||
  process.argv.includes('--dev') ||
  (!app.isPackaged && !fs.existsSync(distIndexPath));

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let settingsStore: SettingsStore;
let annotationStore: AnnotationStore;
let overlayManager: OverlayManager;
let windowManager: WindowManager;
let shortcutManager: ShortcutManager;
let trayManager: TrayManager;

let lastDrawingTool: ToolType = 'pencil';
let runtimeState: RuntimeState = {
  activeTool: 'cursor',
  activeShape: 'rectangle',
  toolbarExpanded: false,
  annotationsVisible: true,
  selectedAnnotationId: null,
  canUndo: false,
  canRedo: false,
  annotationCount: 0,
  activePopover: 'none',
  colorTarget: 'pencil',
};

function getRendererUrl(query: Record<string, string>): string {
  const params = new URLSearchParams(query).toString();
  if (useDevServer) {
    return `${devServerUrl || 'http://localhost:5173'}/?${params}`;
  }
  return `file://${distIndexPath}?${params}`;
}

function broadcastToAll(channel: string, data: unknown): void {
  const allWindows = [
    ...windowManager.getAllWindows(),
    ...overlayManager.getAllWindows(),
  ];
  for (const win of allWindows) {
    if (!win.isDestroyed()) {
      win.webContents.send(channel, data);
    }
  }
}

function setRuntimeState(patch: Partial<RuntimeState>): void {
  if (patch.activeTool && patch.activeTool !== 'cursor') {
    lastDrawingTool = patch.activeTool;
  }
  runtimeState = {
    ...runtimeState,
    ...patch,
    canUndo: annotationStore.canUndo(),
    canRedo: annotationStore.canRedo(),
    annotationCount: annotationStore.count(),
  };

  overlayManager.applyRuntimeState(runtimeState);
  trayManager.updateMenu(runtimeState);
  broadcastToAll(IPC_CHANNELS.STATE_UPDATED, runtimeState);
}

function toggleAnnotationMode(): void {
  if (runtimeState.activeTool === 'cursor') {
    setRuntimeState({
      activeTool: lastDrawingTool,
      toolbarExpanded: true,
      activePopover: 'none',
    });
    windowManager.setToolbarVisible(true);
  } else {
    setRuntimeState({
      activeTool: 'cursor',
      selectedAnnotationId: null,
      activePopover: 'none',
    });
  }
}

function toggleToolbar(): void {
  const next = !runtimeState.toolbarExpanded;
  windowManager.setToolbarVisible(next);
  setRuntimeState({ toolbarExpanded: next, activePopover: 'none' });
}

function toggleHideAnnotations(): void {
  setRuntimeState({ annotationsVisible: !runtimeState.annotationsVisible });
}

function clearScreen(): void {
  annotationStore.clearAll();
  setRuntimeState({ selectedAnnotationId: null });
}

function quitApp(): void {
  shortcutManager.unregisterAll();
  annotationStore.dispose();
  trayManager.destroy();
  overlayManager.destroyAll();
  windowManager.destroyAll();
  app.quit();
}

app.whenReady().then(() => {
  settingsStore = new SettingsStore();
  const settings = settingsStore.getAll();
  settingsStore.applyAutoStart(settings.general.startWithWindows);

  annotationStore = new AnnotationStore(() => {
    runtimeState = {
      ...runtimeState,
      canUndo: annotationStore.canUndo(),
      canRedo: annotationStore.canRedo(),
      annotationCount: annotationStore.count(),
    };
    trayManager.updateMenu(runtimeState);
    broadcastToAll(IPC_CHANNELS.ANNOTATIONS_UPDATED, annotationStore.getAll());
    broadcastToAll(IPC_CHANNELS.STATE_UPDATED, runtimeState);
  });

  overlayManager = new OverlayManager({
    getSettings: () => settingsStore.getAll(),
    getRuntimeState: () => runtimeState,
    getRendererUrl,
    onDisplaysChanged: (displays) => {
      broadcastToAll(IPC_CHANNELS.DISPLAYS_UPDATED, displays);
    },
  });

  windowManager = new WindowManager({
    settingsStore,
    getRendererUrl,
    onToolbarClosed: () => {
      setRuntimeState({ toolbarExpanded: false });
    },
  });

  shortcutManager = new ShortcutManager({
    onToggleAnnotation: toggleAnnotationMode,
    onToggleToolbar: toggleToolbar,
    onClearScreen: clearScreen,
    onToggleHideAnnotations: toggleHideAnnotations,
  });

  trayManager = new TrayManager({
    onToggleAnnotation: toggleAnnotationMode,
    onToggleToolbar: toggleToolbar,
    onToggleAnnotationsVisible: toggleHideAnnotations,
    onClearScreen: clearScreen,
    onExportPng: () => {
      void exportAnnotationsToPng({
        settingsStore,
        overlayManager,
        transparent: true,
      });
    },
    onOpenSettings: () => windowManager.openSettingsWindow(),
    onQuit: quitApp,
  });

  registerIpcHandlers({
    settingsStore,
    annotationStore,
    overlayManager,
    windowManager,
    shortcutManager,
    getRuntimeState: () => runtimeState,
    setRuntimeState,
    broadcastToAll,
    onQuit: quitApp,
  });

  overlayManager.syncDisplays();
  windowManager.createFloatingButton();
  windowManager.createToolbarWindow();

  const launchExpanded = !settings.general.launchCollapsed;
  if (launchExpanded) {
    windowManager.setToolbarVisible(true);
    runtimeState.toolbarExpanded = true;
  }

  trayManager.create(runtimeState);
  shortcutManager.registerAll(settings.shortcuts);

  if (process.argv.includes('--smoke-test')) {
    windowManager.openSettingsWindow();
    windowManager.setToolbarVisible(true);
    setTimeout(() => {
      const overlayCount = overlayManager.getAllWindows().length;
      const winCount = windowManager.getAllWindows().length;
      console.log(
        `[smoke-test] OK overlays=${overlayCount} uiWindows=${winCount} displays=${overlayManager.getDisplays().length}`
      );
      quitApp();
    }, 2200);
  }
});

app.on('second-instance', () => {
  windowManager?.setToolbarVisible(true);
  setRuntimeState({ toolbarExpanded: true });
});

app.on('window-all-closed', () => {
  // Keep running in system tray
});

app.on('will-quit', () => {
  shortcutManager?.unregisterAll();
  annotationStore?.dispose();
});
