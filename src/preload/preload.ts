import { contextBridge, ipcRenderer } from 'electron';
import type {
  AnnotationItem,
  AppSettings,
  DisplayInfo,
  LivePreviewPayload,
  RuntimeState,
} from '../shared/types';

export interface InitialAppData {
  settings: AppSettings;
  runtime: RuntimeState;
  annotations: AnnotationItem[];
  displays: DisplayInfo[];
  appVersion: string;
}

// Keep channel names inline so Electron's sandboxed preload does not require local modules at runtime
const CH = {
  GET_INITIAL_DATA: 'app:get-initial-data',
  STATE_UPDATED: 'app:state-updated',
  SETTINGS_UPDATED: 'app:settings-updated',
  DISPLAYS_UPDATED: 'app:displays-updated',
  ANNOTATIONS_UPDATED: 'app:annotations-updated',
  LIVE_PREVIEW_UPDATED: 'app:live-preview-updated',
  SET_RUNTIME_STATE: 'app:set-runtime-state',
  UPDATE_SETTINGS: 'app:update-settings',
  RESET_SETTINGS: 'app:reset-settings',
  COMMIT_ANNOTATION: 'annotations:commit',
  UPDATE_ANNOTATION: 'annotations:update',
  REPLACE_ANNOTATIONS: 'annotations:replace',
  DELETE_ANNOTATION: 'annotations:delete',
  REORDER_ANNOTATION: 'annotations:reorder',
  DUPLICATE_ANNOTATION: 'annotations:duplicate',
  UNDO: 'annotations:undo',
  REDO: 'annotations:redo',
  CLEAR_ALL: 'annotations:clear-all',
  BROADCAST_LIVE_PREVIEW: 'annotations:live-preview',
  TOGGLE_TOOLBAR: 'window:toggle-toolbar',
  SET_TOOLBAR_INTERACTIVE_BOUNDS: 'window:toolbar-bounds',
  MOVE_FLOATING_BUTTON: 'window:move-floating-button',
  MOVE_TOOLBAR: 'window:move-toolbar',
  OPEN_SETTINGS: 'window:open-settings',
  CLOSE_SETTINGS: 'window:close-settings',
  SET_OVERLAY_FOCUSABLE: 'window:overlay-focusable',
  SET_IGNORE_MOUSE_FOR_TOOLBAR: 'window:toolbar-ignore-mouse',
  EXPORT_PNG: 'export:png',
  CHOOSE_EXPORT_DIR: 'export:choose-dir',
  QUIT_APP: 'app:quit',
} as const;

const api = {
  getInitialData: (): Promise<InitialAppData> =>
    ipcRenderer.invoke(CH.GET_INITIAL_DATA),

  setRuntimeState: (patch: Partial<RuntimeState>): void =>
    ipcRenderer.send(CH.SET_RUNTIME_STATE, patch),

  updateSettings: (patch: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke(CH.UPDATE_SETTINGS, patch),

  resetSettings: (): Promise<AppSettings> =>
    ipcRenderer.invoke(CH.RESET_SETTINGS),

  commitAnnotation: (item: AnnotationItem): void =>
    ipcRenderer.send(CH.COMMIT_ANNOTATION, item),

  updateAnnotation: (item: AnnotationItem, recordHistory = true): void =>
    ipcRenderer.send(CH.UPDATE_ANNOTATION, { item, recordHistory }),

  replaceAnnotations: (items: AnnotationItem[], recordHistory = true): void =>
    ipcRenderer.send(CH.REPLACE_ANNOTATIONS, { items, recordHistory }),

  deleteAnnotation: (id: string): void =>
    ipcRenderer.send(CH.DELETE_ANNOTATION, id),

  duplicateAnnotation: (id: string): Promise<AnnotationItem | null> =>
    ipcRenderer.invoke(CH.DUPLICATE_ANNOTATION, id),

  reorderAnnotation: (id: string, direction: 'forward' | 'backward'): void =>
    ipcRenderer.send(CH.REORDER_ANNOTATION, { id, direction }),

  undo: (): void => ipcRenderer.send(CH.UNDO),
  redo: (): void => ipcRenderer.send(CH.REDO),
  clearAll: (): void => ipcRenderer.send(CH.CLEAR_ALL),

  broadcastLivePreview: (payload: LivePreviewPayload): void =>
    ipcRenderer.send(CH.BROADCAST_LIVE_PREVIEW, payload),

  toggleToolbar: (expanded?: boolean): void =>
    ipcRenderer.send(CH.TOGGLE_TOOLBAR, expanded),

  setToolbarInteractiveBounds: (bounds: { width: number; height: number }): void =>
    ipcRenderer.send(CH.SET_TOOLBAR_INTERACTIVE_BOUNDS, bounds),

  setIgnoreMouseForToolbar: (ignore: boolean): void =>
    ipcRenderer.send(CH.SET_IGNORE_MOUSE_FOR_TOOLBAR, ignore),

  moveFloatingButton: (dx: number, dy: number): void =>
    ipcRenderer.send(CH.MOVE_FLOATING_BUTTON, { dx, dy }),

  moveToolbar: (dx: number, dy: number): void =>
    ipcRenderer.send(CH.MOVE_TOOLBAR, { dx, dy }),

  openSettings: (tab?: string): void =>
    ipcRenderer.send(CH.OPEN_SETTINGS, tab),

  closeSettings: (): void => ipcRenderer.send(CH.CLOSE_SETTINGS),

  setOverlayFocusable: (focusable: boolean): void =>
    ipcRenderer.send(CH.SET_OVERLAY_FOCUSABLE, focusable),

  exportPng: (transparent: boolean): Promise<{ ok: boolean; filePath?: string; error?: string }> =>
    ipcRenderer.invoke(CH.EXPORT_PNG, { transparent }),

  chooseExportDir: (): Promise<string | null> =>
    ipcRenderer.invoke(CH.CHOOSE_EXPORT_DIR),

  quitApp: (): void => ipcRenderer.send(CH.QUIT_APP),

  onStateUpdated: (cb: (state: RuntimeState) => void): (() => void) => {
    const listener = (_: Electron.IpcRendererEvent, state: RuntimeState) => cb(state);
    ipcRenderer.on(CH.STATE_UPDATED, listener);
    return () => ipcRenderer.removeListener(CH.STATE_UPDATED, listener);
  },

  onSettingsUpdated: (cb: (settings: AppSettings) => void): (() => void) => {
    const listener = (_: Electron.IpcRendererEvent, settings: AppSettings) => cb(settings);
    ipcRenderer.on(CH.SETTINGS_UPDATED, listener);
    return () => ipcRenderer.removeListener(CH.SETTINGS_UPDATED, listener);
  },

  onDisplaysUpdated: (cb: (displays: DisplayInfo[]) => void): (() => void) => {
    const listener = (_: Electron.IpcRendererEvent, displays: DisplayInfo[]) => cb(displays);
    ipcRenderer.on(CH.DISPLAYS_UPDATED, listener);
    return () => ipcRenderer.removeListener(CH.DISPLAYS_UPDATED, listener);
  },

  onAnnotationsUpdated: (cb: (items: AnnotationItem[]) => void): (() => void) => {
    const listener = (_: Electron.IpcRendererEvent, items: AnnotationItem[]) => cb(items);
    ipcRenderer.on(CH.ANNOTATIONS_UPDATED, listener);
    return () => ipcRenderer.removeListener(CH.ANNOTATIONS_UPDATED, listener);
  },

  onLivePreviewUpdated: (cb: (payload: LivePreviewPayload) => void): (() => void) => {
    const listener = (_: Electron.IpcRendererEvent, payload: LivePreviewPayload) => cb(payload);
    ipcRenderer.on(CH.LIVE_PREVIEW_UPDATED, listener);
    return () => ipcRenderer.removeListener(CH.LIVE_PREVIEW_UPDATED, listener);
  },

  onOpenSettingsTab: (cb: (tab: string) => void): (() => void) => {
    const listener = (_: Electron.IpcRendererEvent, tab: string) => cb(tab);
    ipcRenderer.on('settings:navigate-tab', listener);
    return () => ipcRenderer.removeListener('settings:navigate-tab', listener);
  },

  onRequestExportCanvas: (
    cb: (req: { requestId: string; transparent: boolean; backgroundDataUrl?: string }) => void
  ): (() => void) => {
    const listener = (
      _: Electron.IpcRendererEvent,
      req: { requestId: string; transparent: boolean; backgroundDataUrl?: string }
    ) => cb(req);
    ipcRenderer.on('export:request-render', listener);
    return () => ipcRenderer.removeListener('export:request-render', listener);
  },

  sendRenderedExportData: (requestId: string, dataUrl: string): void => {
    ipcRenderer.send(`export:render-result:${requestId}`, dataUrl);
  },
};

contextBridge.exposeInMainWorld('proscreen', api);

export type ProScreenAPI = typeof api;
