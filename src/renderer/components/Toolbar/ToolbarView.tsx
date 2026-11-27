import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BoxSelect,
  Download,
  Eraser,
  Eye,
  EyeOff,
  GripVertical,
  Highlighter,
  Image as ImageIcon,
  Minimize2,
  MoreHorizontal,
  MousePointer,
  PenTool,
  Redo2,
  Settings,
  Shapes,
  SlidersHorizontal,
  Timer,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import {
  AnnotationItem,
  AppSettings,
  BrushMode,
  BrushSettings,
  ColorTarget,
  GradientConfig,
  PopoverType,
  RuntimeState,
  ShapeType,
  TemporarySettings,
  ToolColorSettings,
  ToolType,
} from '@shared/types';
import { BrushSettingsPopover } from '@renderer/components/BrushSettings/BrushSettingsPopover';
import { ColorPickerPopover } from '@renderer/components/ColorPicker/ColorPickerPopover';
import { EraserPopover } from '@renderer/components/EraserPicker/EraserPopover';
import { ShapePickerPopover } from '@renderer/components/ShapePicker/ShapePickerPopover';
import { TimerPopover } from '@renderer/components/TimerPopover/TimerPopover';
import { ToolButton } from '@renderer/components/ToolButton/ToolButton';
import { gradientToCss } from '@renderer/utils/colorUtils';

interface ToolbarViewProps {
  settings: AppSettings;
  runtime: RuntimeState;
  annotations: AnnotationItem[];
}

export const ToolbarView: React.FC<ToolbarViewProps> = ({
  settings,
  runtime,
  annotations,
}) => {
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const draggingRef = useRef(false);
  const lastScreenRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);

  const hasPopover = runtime.activePopover !== 'none';

  // Resize transparent toolbar window cleanly to fit pill or pill + popover
  useEffect(() => {
    const width = 760;
    const height = hasPopover ? 590 : 92;
    window.proscreen.setToolbarInteractiveBounds({ width, height });
    if (!hasPopover) {
      window.proscreen.setIgnoreMouseForToolbar(false);
    }
  }, [hasPopover]);

  // Smart click-through on transparent margins when a popover expands the window
  useEffect(() => {
    if (!hasPopover) return;
    const handleMove = (e: MouseEvent) => {
      if (draggingRef.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const overInteractive = Boolean(el?.closest('[data-interactive="true"]'));
      window.proscreen.setIgnoreMouseForToolbar(!overInteractive);
    };
    window.addEventListener('mousemove', handleMove);
    return () => window.removeEventListener('mousemove', handleMove);
  }, [hasPopover]);

  // Keyboard shortcuts while toolbar is focused
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        window.proscreen.undo();
      } else if (e.ctrlKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        window.proscreen.redo();
      } else if (e.key === 'Escape') {
        if (runtime.activePopover !== 'none') {
          window.proscreen.setRuntimeState({ activePopover: 'none' });
        } else {
          window.proscreen.setRuntimeState({ activeTool: 'cursor' });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [runtime.activePopover]);

  const selectTool = (tool: ToolType) => {
    const nextColorTarget: ColorTarget =
      tool === 'highlighter'
        ? 'highlighter'
        : tool === 'shape' || tool === 'arrow'
        ? 'shapeBorder'
        : 'pencil';
    window.proscreen.setRuntimeState({
      activeTool: tool,
      activePopover: 'none',
      colorTarget: nextColorTarget,
      selectedAnnotationId: tool === 'selection' ? runtime.selectedAnnotationId : null,
    });
  };

  const togglePopover = (pop: PopoverType) => {
    window.proscreen.setRuntimeState({
      activePopover: runtime.activePopover === pop ? 'none' : pop,
    });
  };

  const applyToSelectedIfAny = (patch: {
    colorTarget?: ColorTarget;
    color?: ToolColorSettings;
    brush?: Partial<BrushSettings>;
  }) => {
    if (!runtime.selectedAnnotationId) return;
    const item = annotations.find((it) => it.id === runtime.selectedAnnotationId);
    if (!item) return;

    if (item.kind === 'pencil' || item.kind === 'highlighter') {
      const updated = { ...item };
      if (patch.color && (patch.colorTarget === 'pencil' || patch.colorTarget === 'highlighter')) {
        updated.color = structuredClone(patch.color);
      }
      if (patch.brush) {
        if (patch.brush.brushMode) updated.brushMode = patch.brush.brushMode;
        if (patch.brush.neon) updated.neon = { ...patch.brush.neon };
        if (item.kind === 'pencil' && patch.brush.pencilSize !== undefined) {
          updated.size = patch.brush.pencilSize;
        }
        if (item.kind === 'highlighter' && patch.brush.highlighterSize !== undefined) {
          updated.size = patch.brush.highlighterSize;
        }
        if (item.kind === 'highlighter' && patch.brush.highlighterGlow !== undefined) {
          updated.highlighterGlow = patch.brush.highlighterGlow;
        }
      }
      window.proscreen.updateAnnotation(updated, true);
    } else if (item.kind === 'shape') {
      const updated = { ...item };
      if (patch.color && patch.colorTarget === 'shapeBorder') {
        updated.borderColor = structuredClone(patch.color);
      }
      if (patch.color && patch.colorTarget === 'shapeFill') {
        updated.fillColor = structuredClone(patch.color);
      }
      if (patch.brush) {
        if (patch.brush.brushMode) updated.brushMode = patch.brush.brushMode;
        if (patch.brush.neon) updated.neon = { ...patch.brush.neon };
        if (patch.brush.shapeBorderThickness !== undefined) {
          updated.borderThickness = patch.brush.shapeBorderThickness;
        }
        if (patch.brush.shapeFillEnabled !== undefined) {
          updated.fillEnabled = patch.brush.shapeFillEnabled;
        }
      }
      window.proscreen.updateAnnotation(updated, true);
    } else if (item.kind === 'text') {
      const updated = { ...item };
      if (patch.color && patch.colorTarget === 'pencil') {
        updated.color = patch.color.solidColor;
        updated.opacity = patch.color.opacity;
      }
      if (patch.brush?.neon) {
        updated.neon = { ...patch.brush.neon };
      }
      window.proscreen.updateAnnotation(updated, true);
    }
  };

  const handleUpdateColor = (
    target: ColorTarget,
    next: ToolColorSettings,
    meta?: {
      recentColor?: string;
      recentGradient?: GradientConfig;
      savedGradient?: GradientConfig;
      brushMode?: BrushMode;
    }
  ) => {
    const nextRecentColors = meta?.recentColor
      ? [
          meta.recentColor,
          ...settings.colors.recentColors.filter(
            (c) => c.toUpperCase() !== meta.recentColor!.toUpperCase()
          ),
        ].slice(0, 12)
      : settings.colors.recentColors;

    const nextRecentGrads = meta?.recentGradient
      ? [
          meta.recentGradient,
          ...settings.colors.recentGradients.filter((g) => g.id !== meta.recentGradient!.id),
        ].slice(0, 8)
      : settings.colors.recentGradients;

    const nextSavedGrads = meta?.savedGradient
      ? [meta.savedGradient, ...settings.colors.savedGradients].slice(0, 12)
      : settings.colors.savedGradients;

    void window.proscreen.updateSettings({
      brush: meta?.brushMode ? { ...settings.brush, brushMode: meta.brushMode } : settings.brush,
      colors: {
        ...settings.colors,
        [target]: next,
        recentColors: nextRecentColors,
        recentGradients: nextRecentGrads,
        savedGradients: nextSavedGrads,
      },
    });

    applyToSelectedIfAny({
      colorTarget: target,
      color: next,
      brush: meta?.brushMode ? { brushMode: meta.brushMode } : undefined,
    });
  };

  const handleUpdateBrush = (patch: Partial<BrushSettings>) => {
    void window.proscreen.updateSettings({
      brush: { ...settings.brush, ...patch },
    });
    applyToSelectedIfAny({ brush: patch });
  };

  const handleUpdateTemporary = (next: TemporarySettings) => {
    void window.proscreen.updateSettings({ temporary: next });
  };

  const handleExport = async (transparent: boolean) => {
    window.proscreen.setRuntimeState({ activePopover: 'none' });
    const res = await window.proscreen.exportPng(transparent);
    if (res.ok) {
      setExportStatus('Saved PNG!');
      setTimeout(() => setExportStatus(null), 2200);
    }
  };

  const activeColorSetting = settings.colors[runtime.colorTarget];
  const colorOrbStyle = useMemo(() => {
    if (activeColorSetting.activeMode === 'gradient') {
      return {
        background: gradientToCss(activeColorSetting.gradient),
        boxShadow: `0 0 12px ${activeColorSetting.gradient.stops[0]?.color ?? '#38BDF8'}88`,
      };
    }
    return {
      backgroundColor: activeColorSetting.solidColor,
      boxShadow:
        settings.brush.brushMode === 'neon' || settings.brush.brushMode === 'neon-gradient'
          ? `0 0 12px ${activeColorSetting.solidColor}`
          : undefined,
    };
  }, [activeColorSetting, settings.brush.brushMode]);

  const accent = activeColorSetting.activeMode === 'gradient'
    ? activeColorSetting.gradient.stops[0]?.color ?? '#38BDF8'
    : activeColorSetting.solidColor;

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex flex-col items-center pt-2 bg-transparent pointer-events-none"
    >
      {/* Main Compact Toolbar Pill */}
      <motion.div
        data-interactive="true"
        initial={{ opacity: 0, y: -10, scale: 0.96 }}
        animate={{ opacity: settings.appearance.toolbarOpacity, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="pointer-events-auto flex items-center gap-0.5 px-2 py-1.5 rounded-2xl bg-zinc-950/92 border border-white/14 shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        {/* Drag Handle */}
        <div
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            draggingRef.current = true;
            lastScreenRef.current = { x: e.screenX, y: e.screenY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const dx = e.screenX - lastScreenRef.current.x;
            const dy = e.screenY - lastScreenRef.current.y;
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
              lastScreenRef.current = { x: e.screenX, y: e.screenY };
              window.proscreen.moveToolbar(dx, dy);
            }
          }}
          onPointerUp={(e) => {
            draggingRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
          }}
          className="flex items-center justify-center w-5 h-8 text-zinc-500 hover:text-zinc-300 cursor-grab active:cursor-grabbing"
          title="Drag Toolbar"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>

        {/* 1. Cursor / Interaction */}
        <ToolButton
          icon={<MousePointer className="w-4 h-4" />}
          label="Cursor / Interaction"
          shortcut="Esc"
          active={runtime.activeTool === 'cursor'}
          accentColor="#94A3B8"
          onClick={() => selectTool('cursor')}
        />

        <div className="w-px h-5 bg-white/10 mx-0.5" />

        {/* 2. Pencil */}
        <ToolButton
          icon={<PenTool className="w-4 h-4" />}
          label="Neon / Freehand Pencil"
          active={runtime.activeTool === 'pencil'}
          accentColor={accent}
          onClick={() => selectTool('pencil')}
        />

        {/* 3. Highlighter */}
        <ToolButton
          icon={<Highlighter className="w-4 h-4" />}
          label="Highlighter"
          active={runtime.activeTool === 'highlighter'}
          accentColor={settings.colors.highlighter.solidColor}
          onClick={() => selectTool('highlighter')}
        />

        {/* 4. Eraser */}
        <ToolButton
          icon={<Eraser className="w-4 h-4" />}
          label={
            settings.brush.eraserMode === 'stroke'
              ? 'Eraser (Stroke Erase)'
              : 'Eraser (Normal Erase)'
          }
          hasPopover
          active={runtime.activeTool === 'eraser' || runtime.activePopover === 'eraser'}
          accentColor="#F43F5E"
          onClick={() => {
            if (runtime.activeTool !== 'eraser') {
              selectTool('eraser');
            }
            togglePopover('eraser');
          }}
          onAuxClick={() => togglePopover('eraser')}
        />

        {/* 5. Shapes */}
        <ToolButton
          icon={<Shapes className="w-4 h-4" />}
          label="Shapes"
          hasPopover
          active={runtime.activeTool === 'shape' || runtime.activePopover === 'shapes'}
          accentColor={settings.colors.shapeBorder.solidColor}
          onClick={() => {
            if (runtime.activeTool !== 'shape') {
              selectTool('shape');
            }
            togglePopover('shapes');
          }}
          onAuxClick={() => togglePopover('shapes')}
        />

        {/* 6. Arrow */}
        <ToolButton
          icon={<ArrowUpRight className="w-4 h-4" />}
          label="Arrow"
          active={runtime.activeTool === 'arrow'}
          accentColor={settings.colors.shapeBorder.solidColor}
          onClick={() => selectTool('arrow')}
        />

        {/* 7. Text */}
        <ToolButton
          icon={<Type className="w-4 h-4" />}
          label="Text Annotation"
          active={runtime.activeTool === 'text'}
          accentColor={accent}
          onClick={() => selectTool('text')}
        />

        {/* 8. Selection */}
        <ToolButton
          icon={<BoxSelect className="w-4 h-4" />}
          label="Select & Edit"
          active={runtime.activeTool === 'selection'}
          accentColor="#38BDF8"
          onClick={() => selectTool('selection')}
        />

        <div className="w-px h-5 bg-white/10 mx-0.5" />

        {/* 9. Temporary / Marquee Annotation */}
        <ToolButton
          icon={<Timer className="w-4 h-4" />}
          label={
            settings.temporary.enabled
              ? `Marquee Mode ON (${settings.temporary.duration}s)`
              : 'Temporary / Marquee Mode'
          }
          hasPopover
          badge={settings.temporary.enabled ? `${settings.temporary.duration}s` : undefined}
          active={settings.temporary.enabled || runtime.activePopover === 'timer'}
          accentColor="#F59E0B"
          onClick={() => togglePopover('timer')}
        />

        {/* 10. Color Picker */}
        <ToolButton
          icon={
            <span
              className="w-4 h-4 rounded-full border border-white/60 block"
              style={colorOrbStyle}
            />
          }
          label="Color & Gradient Studio"
          hasPopover
          active={runtime.activePopover === 'color'}
          onClick={() => togglePopover('color')}
        />

        {/* 11. Brush Settings */}
        <ToolButton
          icon={<SlidersHorizontal className="w-4 h-4" />}
          label="Brush & Neon Settings"
          hasPopover
          active={runtime.activePopover === 'brush'}
          onClick={() => togglePopover('brush')}
        />

        <div className="w-px h-5 bg-white/10 mx-0.5" />

        {/* 12. Undo */}
        <ToolButton
          icon={<Undo2 className="w-4 h-4" />}
          label="Undo"
          shortcut="Ctrl+Z"
          disabled={!runtime.canUndo}
          onClick={() => window.proscreen.undo()}
        />

        {/* 13. Redo */}
        <ToolButton
          icon={<Redo2 className="w-4 h-4" />}
          label="Redo"
          shortcut="Ctrl+Y"
          disabled={!runtime.canRedo}
          onClick={() => window.proscreen.redo()}
        />

        {/* 14. Clear Screen */}
        <ToolButton
          icon={<Trash2 className="w-4 h-4" />}
          label="Clear All Annotations"
          danger
          disabled={runtime.annotationCount === 0}
          onClick={() => window.proscreen.clearAll()}
        />

        {/* Extra Quick Actions (Hide/Restore Annotations + Export PNG) */}
        <ToolButton
          icon={
            runtime.annotationsVisible ? (
              <MoreHorizontal className="w-4 h-4" />
            ) : (
              <EyeOff className="w-4 h-4 text-amber-400" />
            )
          }
          label="Hide / Export Actions"
          active={runtime.activePopover === 'more' || !runtime.annotationsVisible}
          onClick={() => togglePopover('more')}
        />

        <div className="w-px h-5 bg-white/10 mx-0.5" />

        {/* 15. Hide / Minimize Toolbar */}
        <ToolButton
          icon={<Minimize2 className="w-4 h-4" />}
          label="Minimize Toolbar"
          onClick={() => window.proscreen.toggleToolbar(false)}
        />

        {/* 16. Settings */}
        <ToolButton
          icon={<Settings className="w-4 h-4" />}
          label="Settings"
          onClick={() => {
            window.proscreen.setRuntimeState({ activePopover: 'none' });
            window.proscreen.openSettings();
          }}
        />
      </motion.div>

      {/* Export toast */}
      {exportStatus && (
        <div className="mt-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-medium shadow-lg">
          {exportStatus}
        </div>
      )}

      {/* Active Popover Area */}
      <div className="mt-2.5 pointer-events-auto">
        <AnimatePresence mode="wait">
          {runtime.activePopover === 'eraser' && (
            <motion.div
              key="eraser"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14 }}
            >
              <EraserPopover
                mode={settings.brush.eraserMode}
                size={settings.brush.eraserSize}
                onChangeMode={(mode) => {
                  handleUpdateBrush({ eraserMode: mode });
                  window.proscreen.setRuntimeState({ activeTool: 'eraser' });
                }}
                onChangeSize={(size) => handleUpdateBrush({ eraserSize: size })}
              />
            </motion.div>
          )}

          {runtime.activePopover === 'shapes' && (
            <motion.div
              key="shapes"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14 }}
            >
              <ShapePickerPopover
                activeShape={runtime.activeShape}
                settings={settings}
                onSelectShape={(shape: ShapeType) => {
                  window.proscreen.setRuntimeState({
                    activeTool: 'shape',
                    activeShape: shape,
                    activePopover: 'none',
                    colorTarget: 'shapeBorder',
                  });
                }}
                onUpdatePolygonSides={(sides) =>
                  handleUpdateBrush({ polygonSides: sides })
                }
              />
            </motion.div>
          )}

          {runtime.activePopover === 'timer' && (
            <motion.div
              key="timer"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14 }}
            >
              <TimerPopover
                temporary={settings.temporary}
                onChange={handleUpdateTemporary}
              />
            </motion.div>
          )}

          {runtime.activePopover === 'color' && (
            <motion.div
              key="color"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14 }}
            >
              <ColorPickerPopover
                settings={settings}
                colorTarget={runtime.colorTarget}
                onChangeTarget={(target) =>
                  window.proscreen.setRuntimeState({ colorTarget: target })
                }
                onUpdateColor={handleUpdateColor}
              />
            </motion.div>
          )}

          {runtime.activePopover === 'brush' && (
            <motion.div
              key="brush"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14 }}
            >
              <BrushSettingsPopover
                settings={settings}
                onUpdateBrush={handleUpdateBrush}
                onUpdateOpacity={(target, opacity) =>
                  handleUpdateColor(target, { ...settings.colors[target], opacity })
                }
                onOpenColorPicker={(target) =>
                  window.proscreen.setRuntimeState({
                    activePopover: 'color',
                    colorTarget: target,
                  })
                }
              />
            </motion.div>
          )}

          {runtime.activePopover === 'more' && (
            <motion.div
              key="more"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              data-interactive="true"
              className="w-[240px] rounded-2xl bg-zinc-950/95 border border-white/12 p-2 shadow-2xl backdrop-blur-2xl text-zinc-100 space-y-1"
            >
              <button
                type="button"
                onClick={() =>
                  window.proscreen.setRuntimeState({
                    annotationsVisible: !runtime.annotationsVisible,
                    activePopover: 'none',
                  })
                }
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-white/10 transition"
              >
                {runtime.annotationsVisible ? (
                  <>
                    <EyeOff className="w-4 h-4 text-amber-400" />
                    <span>Hide All Annotations</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4 text-emerald-400" />
                    <span>Restore Annotations</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={runtime.annotationCount === 0}
                onClick={() => void handleExport(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-white/10 disabled:opacity-40 transition"
              >
                <ImageIcon className="w-4 h-4 text-sky-400" />
                <span>Save Screen + Annotations PNG</span>
              </button>

              <button
                type="button"
                disabled={runtime.annotationCount === 0}
                onClick={() => void handleExport(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-white/10 disabled:opacity-40 transition"
              >
                <Download className="w-4 h-4 text-fuchsia-400" />
                <span>Export Transparent PNG</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
