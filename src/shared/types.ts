export type ToolType =
  | 'cursor'
  | 'pencil'
  | 'highlighter'
  | 'eraser'
  | 'shape'
  | 'arrow'
  | 'text'
  | 'selection';

export type ShapeType =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'oval'
  | 'line'
  | 'arrow'
  | 'double-arrow'
  | 'triangle'
  | 'diamond'
  | 'polygon';

export type BrushMode = 'normal' | 'neon' | 'gradient' | 'neon-gradient';

export type EraserMode = 'stroke' | 'normal';

export type ColorTarget = 'pencil' | 'highlighter' | 'shapeBorder' | 'shapeFill';

export type ColorPickerTab = 'solid' | 'gradient' | 'neon';

export type GradientType = 'linear' | 'radial' | 'multi';

export type TemporaryDuration = 3 | 4 | 5 | 10 | 15;

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface GradientStop {
  id: string;
  offset: number; // 0 to 1
  color: string; // #RRGGBB
}

export interface GradientConfig {
  id: string;
  name: string;
  type: GradientType;
  angle: number; // 0 to 360
  stops: GradientStop[];
}

export interface ToolColorSettings {
  activeMode: 'solid' | 'gradient';
  solidColor: string;
  opacity: number; // 0 to 1
  gradient: GradientConfig;
}

export interface NeonSettings {
  glowIntensity: number; // 0 to 100
  glowRadius: number; // 2 to 48
  coreBrightness: number; // 0 to 100
  outerGlowOpacity: number; // 0 to 1
  innerGlowIntensity: number; // 0 to 1
}

export interface BrushSettings {
  brushMode: BrushMode;
  pencilSize: number;
  eraserSize: number;
  eraserMode: EraserMode;
  highlighterSize: number;
  highlighterOpacity: number;
  highlighterGlow: boolean;
  shapeBorderThickness: number;
  shapeFillEnabled: boolean;
  polygonSides: number;
  textFontSize: number;
  textBold: boolean;
  pressureSensitivity: boolean;
  smoothing: number; // 0 to 1
  neon: NeonSettings;
}

export interface TemporarySettings {
  enabled: boolean;
  duration: TemporaryDuration;
}

export interface TemporaryMeta {
  durationMs: number;
  expiresAt: number; // timestamp ms, 0 while actively drawing
}

export interface BaseAnnotation {
  id: string;
  zIndex: number;
  createdAt: number;
  temporary?: TemporaryMeta;
}

export interface StrokeAnnotation extends BaseAnnotation {
  kind: 'pencil' | 'highlighter';
  points: Point[];
  size: number;
  brushMode: BrushMode;
  color: ToolColorSettings;
  neon: NeonSettings;
  highlighterGlow?: boolean;
}

export interface ShapeAnnotation extends BaseAnnotation {
  kind: 'shape';
  shapeType: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  // Used for directional shapes (line, arrow, double-arrow)
  startPoint?: Point;
  endPoint?: Point;
  brushMode: BrushMode;
  borderThickness: number;
  borderColor: ToolColorSettings;
  fillEnabled: boolean;
  fillColor: ToolColorSettings;
  neon: NeonSettings;
  polygonSides?: number;
}

export interface TextAnnotation extends BaseAnnotation {
  kind: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  bold: boolean;
  color: string;
  opacity: number;
  useNeon: boolean;
  neon: NeonSettings;
}

export type AnnotationItem = StrokeAnnotation | ShapeAnnotation | TextAnnotation;

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  workArea: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  scaleFactor: number;
  isPrimary: boolean;
  enabled: boolean;
}

export interface ShortcutConfig {
  toggleAnnotation: string;
  toggleToolbar: string;
  clearScreen: string;
  toggleHideAnnotations: string;
  undo: string;
  redo: string;
}

export interface OBSSettings {
  showToolbarInRecording: boolean;
  showFloatingButtonInRecording: boolean;
  exposeOverlayInWindowCapture: boolean;
}

export interface GeneralSettings {
  startWithWindows: boolean;
  minimizeToTray: boolean;
  rememberToolbarPosition: boolean;
  launchCollapsed: boolean;
  exportDirectory: string;
}

export interface AppearanceSettings {
  accentColor: string;
  toolbarOpacity: number;
  floatingButtonOpacity: number;
  floatingButtonSize: number;
  compactMode: boolean;
}

export interface ColorCollectionSettings {
  pencil: ToolColorSettings;
  highlighter: ToolColorSettings;
  shapeBorder: ToolColorSettings;
  shapeFill: ToolColorSettings;
  recentColors: string[];
  recentGradients: GradientConfig[];
  savedGradients: GradientConfig[];
}

export interface WindowPositions {
  floatingButton?: { x: number; y: number };
  toolbar?: { x: number; y: number };
}

export interface AppSettings {
  general: GeneralSettings;
  appearance: AppearanceSettings;
  obs: OBSSettings;
  shortcuts: ShortcutConfig;
  multiMonitor: {
    disabledDisplayIds: number[];
  };
  brush: BrushSettings;
  temporary: TemporarySettings;
  colors: ColorCollectionSettings;
  windowPositions: WindowPositions;
}

export type WindowRole = 'floating-button' | 'toolbar' | 'overlay' | 'settings';

export type PopoverType =
  | 'none'
  | 'shapes'
  | 'eraser'
  | 'color'
  | 'brush'
  | 'timer'
  | 'more';

export interface RuntimeState {
  activeTool: ToolType;
  activeShape: ShapeType;
  toolbarExpanded: boolean;
  annotationsVisible: boolean;
  selectedAnnotationId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  annotationCount: number;
  activePopover: PopoverType;
  colorTarget: ColorTarget;
}

export interface LivePreviewPayload {
  sourceDisplayId: number;
  item: AnnotationItem | null;
}

export interface ExportRequestPayload {
  dataUrl: string;
  transparent: boolean;
}
