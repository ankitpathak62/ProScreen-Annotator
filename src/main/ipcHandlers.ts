import { BrowserWindow, app, desktopCapturer, dialog, ipcMain, screen } from 'electron';
import fs from 'fs';
import path from 'path';
import { APP_VERSION, IPC_CHANNELS } from '../shared/constants';
import {
  AnnotationItem,
  AppSettings,
  LivePreviewPayload,
  RuntimeState,
} from '../shared/types';
import { AnnotationStore } from './annotationStore';
import { OverlayManager } from './overlayManager';
import { SettingsStore } from './settingsStore';
import { ShortcutManager } from './shortcutManager';
import { WindowManager } from './windowManager';

export interface IpcDependencies {
  settingsStore: SettingsStore;
  annotationStore: AnnotationStore;
  overlayManager: OverlayManager;
  windowManager: WindowManager;
  shortcutManager: ShortcutManager;
  getRuntimeState: () => RuntimeState;
  setRuntimeState: (patch: Partial<RuntimeState>) => void;
  broadcastToAll: (channel: string, data: unknown) => void;
  onQuit: () => void;
}

export async function exportAnnotationsToPng(deps: {
  settingsStore: SettingsStore;
  overlayManager: OverlayManager;
  transparent: boolean;
}): Promise<{ ok: boolean; filePath?: string; error?: string }> {
  const { settingsStore, overlayManager, transparent } = deps;
  try {
    const overlay = overlayManager.getPrimaryOverlay();
    if (!overlay) {
      return { ok: false, error: 'No active overlay display available.' };
    }

    let backgroundDataUrl: string | undefined;
    if (!transparent) {
      const primary = screen.getPrimaryDisplay();
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.round(primary.size.width * primary.scaleFactor),
          height: Math.round(primary.size.height * primary.scaleFactor),
        },
      });
      const match =
        sources.find((s) => s.display_id === String(primary.id)) ?? sources[0];
      if (match && !match.thumbnail.isEmpty()) {
        backgroundDataUrl = match.thumbnail.toDataURL();
      }
    }

    const requestId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        ipcMain.removeAllListeners(`export:render-result:${requestId}`);
        reject(new Error('Export render timed out.'));
      }, 8000);

      ipcMain.once(`export:render-result:${requestId}`, (_e, resultUrl: string) => {
        clearTimeout(timer);
        resolve(resultUrl);
      });

      overlay.webContents.send('export:request-render', {
        requestId,
        transparent,
        backgroundDataUrl,
      });
    });

    const baseDir = settingsStore.getAll().general.exportDirectory || app.getPath('pictures');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const suffix = transparent ? 'transparent' : 'screen';
    const defaultPath = path.join(baseDir, `ProScreen-${suffix}-${stamp}.png`);

    const focusedWin = BrowserWindow.getFocusedWindow() ?? undefined;
    const saveResult = await dialog.showSaveDialog(focusedWin as BrowserWindow, {
      title: transparent ? 'Export Transparent PNG' : 'Save Annotations as PNG',
      defaultPath,
      filters: [{ name: 'PNG Image', extensions: ['png'] }],
    });

    if (saveResult.canceled || !saveResult.filePath) {
      return { ok: false, error: 'Export cancelled.' };
    }

    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(saveResult.filePath, Buffer.from(base64, 'base64'));
    return { ok: true, filePath: saveResult.filePath };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Export failed.',
    };
  }
}

export function registerIpcHandlers(deps: IpcDependencies): void {
  const {
    settingsStore,
    annotationStore,
    overlayManager,
    windowManager,
    shortcutManager,
    getRuntimeState,
    setRuntimeState,
    broadcastToAll,
    onQuit,
  } = deps;

  ipcMain.handle(IPC_CHANNELS.GET_INITIAL_DATA, () => ({
    settings: settingsStore.getAll(),
    runtime: getRuntimeState(),
    annotations: annotationStore.getAll(),
    displays: overlayManager.getDisplays(),
    appVersion: APP_VERSION,
  }));

  ipcMain.on(IPC_CHANNELS.SET_RUNTIME_STATE, (_evt, patch: Partial<RuntimeState>) => {
    setRuntimeState(patch);
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_SETTINGS, (_evt, patch: Partial<AppSettings>) => {
    const updated = settingsStore.update(patch);
    windowManager.applyOBSSettings(updated);
    overlayManager.applyOBSSettings();

    if (patch.shortcuts) {
      shortcutManager.registerAll(updated.shortcuts);
    }
    if (patch.multiMonitor) {
      overlayManager.syncDisplays();
    }

    broadcastToAll(IPC_CHANNELS.SETTINGS_UPDATED, updated);
    return updated;
  });

  ipcMain.handle(IPC_CHANNELS.RESET_SETTINGS, () => {
    const reset = settingsStore.reset();
    windowManager.applyOBSSettings(reset);
    overlayManager.applyOBSSettings();
    shortcutManager.registerAll(reset.shortcuts);
    overlayManager.syncDisplays();
    broadcastToAll(IPC_CHANNELS.SETTINGS_UPDATED, reset);
    return reset;
  });

  ipcMain.on(IPC_CHANNELS.COMMIT_ANNOTATION, (_evt, item: AnnotationItem) => {
    annotationStore.commit(item);
  });

  ipcMain.on(
    IPC_CHANNELS.UPDATE_ANNOTATION,
    (_evt, payload: { item: AnnotationItem; recordHistory: boolean }) => {
      annotationStore.update(payload.item, payload.recordHistory);
    }
  );

  ipcMain.on(
    IPC_CHANNELS.REPLACE_ANNOTATIONS,
    (_evt, payload: { items: AnnotationItem[]; recordHistory: boolean }) => {
      annotationStore.replaceAll(payload.items, payload.recordHistory);
    }
  );

  ipcMain.on(IPC_CHANNELS.DELETE_ANNOTATION, (_evt, id: string) => {
    annotationStore.delete(id);
    if (getRuntimeState().selectedAnnotationId === id) {
      setRuntimeState({ selectedAnnotationId: null });
    }
  });

  ipcMain.handle(IPC_CHANNELS.DUPLICATE_ANNOTATION, (_evt, id: string) => {
    const cloned = annotationStore.duplicate(id);
    if (cloned) {
      setRuntimeState({ selectedAnnotationId: cloned.id });
    }
    return cloned;
  });

  ipcMain.on(
    IPC_CHANNELS.REORDER_ANNOTATION,
    (_evt, payload: { id: string; direction: 'forward' | 'backward' }) => {
      annotationStore.reorder(payload.id, payload.direction);
    }
  );

  ipcMain.on(IPC_CHANNELS.UNDO, () => {
    annotationStore.undo();
  });

  ipcMain.on(IPC_CHANNELS.REDO, () => {
    annotationStore.redo();
  });

  ipcMain.on(IPC_CHANNELS.CLEAR_ALL, () => {
    annotationStore.clearAll();
    setRuntimeState({ selectedAnnotationId: null });
  });

  ipcMain.on(IPC_CHANNELS.BROADCAST_LIVE_PREVIEW, (evt, payload: LivePreviewPayload) => {
    for (const win of overlayManager.getAllWindows()) {
      if (win.webContents.id !== evt.sender.id && !win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.LIVE_PREVIEW_UPDATED, payload);
      }
    }
  });

  ipcMain.on(IPC_CHANNELS.TOGGLE_TOOLBAR, (_evt, expanded?: boolean) => {
    const current = getRuntimeState().toolbarExpanded;
    const next = typeof expanded === 'boolean' ? expanded : !current;
    windowManager.setToolbarVisible(next);
    setRuntimeState({ toolbarExpanded: next, activePopover: 'none' });
  });

  ipcMain.on(
    IPC_CHANNELS.SET_TOOLBAR_INTERACTIVE_BOUNDS,
    (_evt, bounds: { width: number; height: number }) => {
      windowManager.setToolbarBounds(bounds.width, bounds.height);
    }
  );

  ipcMain.on(IPC_CHANNELS.SET_IGNORE_MOUSE_FOR_TOOLBAR, (_evt, ignore: boolean) => {
    windowManager.setToolbarIgnoreMouse(ignore);
  });

  ipcMain.on(IPC_CHANNELS.MOVE_FLOATING_BUTTON, (_evt, delta: { dx: number; dy: number }) => {
    windowManager.moveFloatingButton(delta.dx, delta.dy);
  });

  ipcMain.on(IPC_CHANNELS.MOVE_TOOLBAR, (_evt, delta: { dx: number; dy: number }) => {
    windowManager.moveToolbar(delta.dx, delta.dy);
  });

  ipcMain.on(IPC_CHANNELS.OPEN_SETTINGS, (_evt, tab?: string) => {
    windowManager.openSettingsWindow(tab);
  });

  ipcMain.on(IPC_CHANNELS.CLOSE_SETTINGS, () => {
    windowManager.closeSettingsWindow();
  });

  ipcMain.on(IPC_CHANNELS.SET_OVERLAY_FOCUSABLE, (_evt, focusable: boolean) => {
    overlayManager.setFocusable(focusable);
  });

  ipcMain.handle(IPC_CHANNELS.CHOOSE_EXPORT_DIR, async () => {
    const res = await dialog.showOpenDialog({
      title: 'Choose Default Export Directory',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_PNG, (_evt, payload: { transparent: boolean }) =>
    exportAnnotationsToPng({
      settingsStore,
      overlayManager,
      transparent: payload.transparent,
    })
  );

  ipcMain.on(IPC_CHANNELS.QUIT_APP, () => {
    onQuit();
  });
}
