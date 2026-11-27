import { AppSettings, GradientConfig, NeonSettings, ToolColorSettings } from './types';

export const APP_NAME = 'ProScreen Annotator';
export const APP_VERSION = '1.0.0';

export const PRESET_SOLID_COLORS = [
  { name: 'Red', hex: '#FF2D55' },
  { name: 'Blue', hex: '#00A3FF' },
  { name: 'Green', hex: '#00F57A' },
  { name: 'Yellow', hex: '#FFE600' },
  { name: 'Orange', hex: '#FF7A00' },
  { name: 'Purple', hex: '#9D4EDD' },
  { name: 'Pink', hex: '#FF4DFF' },
  { name: 'Cyan', hex: '#00F0FF' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Black', hex: '#111115' },
] as const;

export const NEON_PALETTE = [
  { name: 'Neon Red', hex: '#FF1744' },
  { name: 'Neon Blue', hex: '#00B0FF' },
  { name: 'Neon Green', hex: '#00FF87' },
  { name: 'Neon Yellow', hex: '#FFEA00' },
  { name: 'Neon Orange', hex: '#FF6D00' },
  { name: 'Neon Purple', hex: '#B347FF' },
  { name: 'Neon Pink', hex: '#FF2CF1' },
  { name: 'Neon Cyan', hex: '#00F5FF' },
  { name: 'Neon White', hex: '#F8FBFF' },
] as const;

export const PRESET_GRADIENTS: GradientConfig[] = [
  {
    id: 'preset-red-orange',
    name: 'Red to Orange',
    type: 'linear',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#FF1744' },
      { id: 's2', offset: 1, color: '#FF8C00' },
    ],
  },
  {
    id: 'preset-blue-purple',
    name: 'Blue to Purple',
    type: 'linear',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#00B4FF' },
      { id: 's2', offset: 1, color: '#9D4EDD' },
    ],
  },
  {
    id: 'preset-cyan-blue',
    name: 'Cyan to Blue',
    type: 'linear',
    angle: 90,
    stops: [
      { id: 's1', offset: 0, color: '#00F5FF' },
      { id: 's2', offset: 1, color: '#0066FF' },
    ],
  },
  {
    id: 'preset-pink-purple',
    name: 'Pink to Purple',
    type: 'linear',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#FF2CF1' },
      { id: 's2', offset: 1, color: '#7B2CBF' },
    ],
  },
  {
    id: 'preset-green-cyan',
    name: 'Green to Cyan',
    type: 'linear',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#00FF87' },
      { id: 's2', offset: 1, color: '#00E5FF' },
    ],
  },
  {
    id: 'preset-sunset',
    name: 'Sunset',
    type: 'multi',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#FF2D55' },
      { id: 's2', offset: 0.5, color: '#FF7A00' },
      { id: 's3', offset: 1, color: '#FFE600' },
    ],
  },
  {
    id: 'preset-rainbow',
    name: 'Rainbow',
    type: 'multi',
    angle: 90,
    stops: [
      { id: 's1', offset: 0, color: '#FF1744' },
      { id: 's2', offset: 0.25, color: '#FFEA00' },
      { id: 's3', offset: 0.5, color: '#00FF87' },
      { id: 's4', offset: 0.75, color: '#00B0FF' },
      { id: 's5', offset: 1, color: '#D500F9' },
    ],
  },
  {
    id: 'preset-neon-cyberpunk',
    name: 'Neon Cyberpunk',
    type: 'multi',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#FF2CF1' },
      { id: 's2', offset: 0.5, color: '#7B2CBF' },
      { id: 's3', offset: 1, color: '#00F5FF' },
    ],
  },
  {
    id: 'preset-neon-green-yellow',
    name: 'Neon Green to Yellow',
    type: 'linear',
    angle: 45,
    stops: [
      { id: 's1', offset: 0, color: '#00FF87' },
      { id: 's2', offset: 1, color: '#EAFF00' },
    ],
  },
];

export const DEFAULT_NEON_SETTINGS: NeonSettings = {
  glowIntensity: 85,
  glowRadius: 16,
  coreBrightness: 78,
  outerGlowOpacity: 0.75,
  innerGlowIntensity: 0.85,
};

const createColorSetting = (hex: string, opacity = 1, gradient = PRESET_GRADIENTS[0]): ToolColorSettings => ({
  activeMode: 'solid',
  solidColor: hex,
  opacity,
  gradient,
});

export const DEFAULT_SETTINGS: AppSettings = {
  general: {
    startWithWindows: false,
    minimizeToTray: true,
    rememberToolbarPosition: true,
    launchCollapsed: true,
    exportDirectory: '',
  },
  appearance: {
    accentColor: '#6366F1',
    toolbarOpacity: 0.94,
    floatingButtonOpacity: 0.72,
    floatingButtonSize: 52,
    compactMode: false,
  },
  obs: {
    showToolbarInRecording: true,
    showFloatingButtonInRecording: true,
    exposeOverlayInWindowCapture: true,
  },
  shortcuts: {
    toggleAnnotation: 'CommandOrControl+Shift+A',
    toggleToolbar: 'CommandOrControl+Shift+T',
    clearScreen: 'CommandOrControl+Shift+C',
    toggleHideAnnotations: 'CommandOrControl+Shift+H',
    undo: 'CommandOrControl+Z',
    redo: 'CommandOrControl+Y',
  },
  multiMonitor: {
    disabledDisplayIds: [],
  },
  brush: {
    brushMode: 'neon',
    pencilSize: 4,
    eraserSize: 28,
    eraserMode: 'stroke',
    highlighterSize: 22,
    highlighterOpacity: 0.36,
    highlighterGlow: false,
    shapeBorderThickness: 4,
    shapeFillEnabled: false,
    polygonSides: 6,
    textFontSize: 24,
    textBold: true,
    pressureSensitivity: true,
    smoothing: 0.55,
    neon: { ...DEFAULT_NEON_SETTINGS },
  },
  temporary: {
    enabled: false,
    duration: 3,
  },
  colors: {
    pencil: createColorSetting('#FF1744', 1, PRESET_GRADIENTS[7]),
    highlighter: createColorSetting('#FFE600', 0.36, PRESET_GRADIENTS[5]),
    shapeBorder: createColorSetting('#00F5FF', 1, PRESET_GRADIENTS[2]),
    shapeFill: createColorSetting('#00B0FF', 0.2, PRESET_GRADIENTS[1]),
    recentColors: ['#FF1744', '#00F5FF', '#00FF87', '#FFE600', '#FF2CF1', '#FF7A00'],
    recentGradients: [PRESET_GRADIENTS[7], PRESET_GRADIENTS[0], PRESET_GRADIENTS[2]],
    savedGradients: [],
  },
  windowPositions: {},
};

export const IPC_CHANNELS = {
  // State queries & updates
  GET_INITIAL_DATA: 'app:get-initial-data',
  STATE_UPDATED: 'app:state-updated',
  SETTINGS_UPDATED: 'app:settings-updated',
  DISPLAYS_UPDATED: 'app:displays-updated',
  ANNOTATIONS_UPDATED: 'app:annotations-updated',
  LIVE_PREVIEW_UPDATED: 'app:live-preview-updated',

  // Runtime actions
  SET_RUNTIME_STATE: 'app:set-runtime-state',
  UPDATE_SETTINGS: 'app:update-settings',
  RESET_SETTINGS: 'app:reset-settings',

  // Annotation mutations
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

  // Window & interaction controls
  TOGGLE_TOOLBAR: 'window:toggle-toolbar',
  SET_TOOLBAR_INTERACTIVE_BOUNDS: 'window:toolbar-bounds',
  MOVE_FLOATING_BUTTON: 'window:move-floating-button',
  MOVE_TOOLBAR: 'window:move-toolbar',
  OPEN_SETTINGS: 'window:open-settings',
  CLOSE_SETTINGS: 'window:close-settings',
  SET_OVERLAY_FOCUSABLE: 'window:overlay-focusable',
  SET_IGNORE_MOUSE_FOR_TOOLBAR: 'window:toolbar-ignore-mouse',

  // Export & dialogs
  EXPORT_PNG: 'export:png',
  CHOOSE_EXPORT_DIR: 'export:choose-dir',
  QUIT_APP: 'app:quit',
} as const;
