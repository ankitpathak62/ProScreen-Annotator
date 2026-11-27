import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnnotationItem,
  AppSettings,
  DisplayInfo,
  RuntimeState,
  TextAnnotation,
} from '@shared/types';
import { CanvasManager } from '@renderer/canvas/CanvasManager';
import { CoordinateManager } from '@renderer/canvas/CoordinateManager';
import { EraserTool } from '@renderer/tools/EraserTool';
import { HighlighterTool } from '@renderer/tools/HighlighterTool';
import { PencilTool } from '@renderer/tools/PencilTool';
import { SelectionTool } from '@renderer/tools/SelectionTool';
import { ShapeTool } from '@renderer/tools/ShapeTool';
import { TextTool } from '@renderer/tools/TextTool';
import { getAnnotationBounds } from '@renderer/utils/geometry';

interface OverlayViewProps {
  displayId: number;
  settings: AppSettings;
  runtime: RuntimeState;
  annotations: AnnotationItem[];
  displays: DisplayInfo[];
}

export const OverlayView: React.FC<OverlayViewProps> = ({
  displayId,
  settings,
  runtime,
  annotations,
  displays,
}) => {
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dynamicCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const managerRef = useRef<CanvasManager | null>(null);
  const coordRef = useRef<CoordinateManager | null>(null);

  const pencilTool = useRef(new PencilTool());
  const highlighterTool = useRef(new HighlighterTool());
  const eraserTool = useRef(new EraserTool());
  const shapeTool = useRef(new ShapeTool());
  const textTool = useRef(new TextTool());
  const selectionTool = useRef(new SelectionTool());

  const activePointerId = useRef<number | null>(null);
  const lastLiveBroadcastRef = useRef<number>(0);

  const [textDraft, setTextDraft] = useState<TextAnnotation | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);

  const currentDisplay = useMemo<DisplayInfo>(() => {
    return (
      displays.find((d) => d.id === displayId) ?? {
        id: displayId,
        label: 'Primary',
        bounds: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        workArea: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        scaleFactor: window.devicePixelRatio || 1,
        isPrimary: true,
        enabled: true,
      }
    );
  }, [displays, displayId]);

  useEffect(() => {
    if (!staticCanvasRef.current || !dynamicCanvasRef.current) return;
    const coord = new CoordinateManager(currentDisplay);
    const mgr = new CanvasManager(
      staticCanvasRef.current,
      dynamicCanvasRef.current,
      currentDisplay
    );
    coordRef.current = coord;
    managerRef.current = mgr;

    return () => {
      mgr.dispose();
      managerRef.current = null;
      coordRef.current = null;
    };
  }, []);

  useEffect(() => {
    coordRef.current?.updateDisplay(currentDisplay);
    managerRef.current?.updateDisplay(currentDisplay);
  }, [currentDisplay]);

  useEffect(() => {
    managerRef.current?.setAnnotations(annotations);
  }, [annotations]);

  useEffect(() => {
    managerRef.current?.setAnnotationsVisible(runtime.annotationsVisible);
  }, [runtime.annotationsVisible]);

  useEffect(() => {
    managerRef.current?.setSelectedId(runtime.selectedAnnotationId);
  }, [runtime.selectedAnnotationId]);

  useEffect(() => {
    if (runtime.activeTool !== 'eraser') {
      managerRef.current?.setEraserCursor(null);
    }
  }, [runtime.activeTool]);

  // Cross-monitor live preview listener
  useEffect(() => {
    return window.proscreen.onLivePreviewUpdated((payload) => {
      if (payload.sourceDisplayId === displayId) return;
      managerRef.current?.setRemoteLiveItem(payload.item);
    });
  }, [displayId]);

  // PNG Export listener
  useEffect(() => {
    return window.proscreen.onRequestExportCanvas(async (req) => {
      if (!managerRef.current) {
        window.proscreen.sendRenderedExportData(req.requestId, '');
        return;
      }
      const dataUrl = await managerRef.current.exportToPngDataUrl(
        req.transparent ? undefined : req.backgroundDataUrl
      );
      window.proscreen.sendRenderedExportData(req.requestId, dataUrl);
    });
  }, []);

  // Keyboard shortcuts while overlay is active
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (textDraft) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setTextDraft(null);
          window.proscreen.setOverlayFocusable(false);
        } else if (e.key === 'Enter' && (e.ctrlKey || !e.shiftKey)) {
          // Commit text on Enter (Shift+Enter adds newline)
          e.preventDefault();
          commitTextDraft();
        }
        return;
      }

      if (runtime.activeTool === 'cursor') return;

      if (e.ctrlKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        window.proscreen.undo();
      } else if (e.ctrlKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        window.proscreen.redo();
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        runtime.selectedAnnotationId
      ) {
        e.preventDefault();
        window.proscreen.deleteAnnotation(runtime.selectedAnnotationId);
      } else if (e.ctrlKey && e.key.toLowerCase() === 'd' && runtime.selectedAnnotationId) {
        e.preventDefault();
        void window.proscreen.duplicateAnnotation(runtime.selectedAnnotationId);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (runtime.selectedAnnotationId) {
          window.proscreen.setRuntimeState({ selectedAnnotationId: null });
        } else {
          window.proscreen.setRuntimeState({ activeTool: 'cursor', activePopover: 'none' });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const commitTextDraft = useCallback(() => {
    if (!textDraft) return;
    const trimmed = textDraft.text.trim();
    if (trimmed.length > 0) {
      const approxWidth = Math.max(
        100,
        Math.min(900, Math.round(trimmed.length * textDraft.fontSize * 0.62 + 24))
      );
      const lineCount = textDraft.text.split('\n').length;
      const approxHeight = Math.max(
        36,
        Math.round(lineCount * textDraft.fontSize * 1.3 + 12)
      );
      const finalText: TextAnnotation = {
        ...textDraft,
        width: approxWidth,
        height: approxHeight,
        temporary: settings.temporary.enabled
          ? {
              durationMs: settings.temporary.duration * 1000,
              expiresAt: Date.now() + settings.temporary.duration * 1000,
            }
          : undefined,
      };
      window.proscreen.commitAnnotation(finalText);
    }
    setTextDraft(null);
    window.proscreen.setOverlayFocusable(false);
  }, [textDraft, settings.temporary]);

  const broadcastLive = useCallback(
    (item: AnnotationItem | null) => {
      if (displays.length <= 1) return;
      const now = performance.now();
      if (item !== null && now - lastLiveBroadcastRef.current < 16) return;
      lastLiveBroadcastRef.current = now;
      window.proscreen.broadcastLivePreview({
        sourceDisplayId: displayId,
        item,
      });
    },
    [displayId, displays.length]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || runtime.activeTool === 'cursor') return;
    if ((e.target as HTMLElement).closest('[data-overlay-ui="true"]')) return;

    if (textDraft) {
      commitTextDraft();
      return;
    }

    if (runtime.activePopover !== 'none') {
      window.proscreen.setRuntimeState({ activePopover: 'none' });
    }

    const coord = coordRef.current;
    if (!coord) return;
    const pt = coord.localToGlobal(
      e.clientX,
      e.clientY,
      e.pointerType === 'pen' ? Math.max(0.15, e.pressure) : 1
    );

    if (runtime.activeTool === 'text') {
      const draft = textTool.current.createDraft(pt, settings);
      setTextDraft(draft);
      window.proscreen.setOverlayFocusable(true);
      setTimeout(() => textAreaRef.current?.focus(), 20);
      return;
    }

    activePointerId.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    switch (runtime.activeTool) {
      case 'pencil': {
        const stroke = pencilTool.current.onPointerDown(pt, settings);
        managerRef.current?.setActiveItem(stroke);
        broadcastLive(stroke);
        break;
      }
      case 'highlighter': {
        const hl = highlighterTool.current.onPointerDown(pt, settings);
        managerRef.current?.setActiveItem(hl);
        broadcastLive(hl);
        break;
      }
      case 'shape':
      case 'arrow': {
        const shapeType = runtime.activeTool === 'arrow' ? 'arrow' : runtime.activeShape;
        const shape = shapeTool.current.onPointerDown(pt, shapeType, settings);
        managerRef.current?.setActiveItem(shape);
        broadcastLive(shape);
        break;
      }
      case 'eraser': {
        const radius = settings.brush.eraserSize * 0.5;
        managerRef.current?.setEraserCursor({ x: pt.x, y: pt.y, radius });
        const nextItems = eraserTool.current.onPointerDown(
          pt,
          radius,
          annotations,
          settings.brush.eraserMode
        );
        if (nextItems) {
          managerRef.current?.setAnnotations(nextItems);
        }
        break;
      }
      case 'selection': {
        window.proscreen.setOverlayFocusable(true);
        const res = selectionTool.current.onPointerDown(
          pt,
          annotations,
          runtime.selectedAnnotationId
        );
        window.proscreen.setRuntimeState({ selectedAnnotationId: res.selectedId });
        break;
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coord = coordRef.current;
    if (!coord) return;
    const pt = coord.localToGlobal(
      e.clientX,
      e.clientY,
      e.pointerType === 'pen' ? Math.max(0.15, e.pressure) : 1
    );

    if (runtime.activeTool === 'eraser') {
      const radius = settings.brush.eraserSize * 0.5;
      managerRef.current?.setEraserCursor({ x: pt.x, y: pt.y, radius });
    }

    if (activePointerId.current !== e.pointerId) return;

    switch (runtime.activeTool) {
      case 'pencil': {
        const stroke = pencilTool.current.onPointerMove(pt, settings);
        if (stroke) {
          managerRef.current?.setActiveItem({ ...stroke, points: [...stroke.points] });
          broadcastLive(stroke);
        }
        break;
      }
      case 'highlighter': {
        const hl = highlighterTool.current.onPointerMove(pt, settings);
        if (hl) {
          managerRef.current?.setActiveItem({ ...hl, points: [...hl.points] });
          broadcastLive(hl);
        }
        break;
      }
      case 'shape':
      case 'arrow': {
        const shape = shapeTool.current.onPointerMove(pt, e.shiftKey);
        if (shape) {
          managerRef.current?.setActiveItem({ ...shape });
          broadcastLive(shape);
        }
        break;
      }
      case 'eraser': {
        const radius = settings.brush.eraserSize * 0.5;
        const nextItems = eraserTool.current.onPointerMove(
          pt,
          radius,
          settings.brush.eraserMode
        );
        if (nextItems) {
          managerRef.current?.setAnnotations(nextItems);
        }
        break;
      }
      case 'selection': {
        const updated = selectionTool.current.onPointerMove(pt);
        if (updated) {
          const preview = annotations.map((it) => (it.id === updated.id ? updated : it));
          managerRef.current?.setAnnotations(preview);
        }
        break;
      }
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    broadcastLive(null);

    if (cancelled) {
      pencilTool.current.cancel();
      highlighterTool.current.cancel();
      shapeTool.current.cancel();
      managerRef.current?.setActiveItem(null);
      managerRef.current?.setAnnotations(annotations);
      return;
    }

    switch (runtime.activeTool) {
      case 'pencil': {
        const finished = pencilTool.current.onPointerUp();
        managerRef.current?.setActiveItem(null);
        if (finished && finished.points.length >= 1) {
          window.proscreen.commitAnnotation(finished);
        }
        break;
      }
      case 'highlighter': {
        const finished = highlighterTool.current.onPointerUp();
        managerRef.current?.setActiveItem(null);
        if (finished && finished.points.length >= 1) {
          window.proscreen.commitAnnotation(finished);
        }
        break;
      }
      case 'shape':
      case 'arrow': {
        const finished = shapeTool.current.onPointerUp();
        managerRef.current?.setActiveItem(null);
        if (finished) {
          window.proscreen.commitAnnotation(finished);
        }
        break;
      }
      case 'eraser': {
        const res = eraserTool.current.onPointerUp();
        if (res.changed) {
          window.proscreen.replaceAnnotations(res.after, true);
        }
        break;
      }
      case 'selection': {
        const res = selectionTool.current.onPointerUp();
        if (res.updated && res.original) {
          window.proscreen.updateAnnotation(res.updated, true);
        }
        break;
      }
    }
  };

  const selectedAnnotation = useMemo(
    () => annotations.find((it) => it.id === runtime.selectedAnnotationId) ?? null,
    [annotations, runtime.selectedAnnotationId]
  );

  const selectionBarPos = useMemo(() => {
    if (!selectedAnnotation || runtime.activeTool !== 'selection') return null;
    const b = getAnnotationBounds(selectedAnnotation);
    const local = {
      x: b.x - currentDisplay.bounds.x,
      y: b.y - currentDisplay.bounds.y,
    };
    if (
      local.x + b.width < 0 ||
      local.x > currentDisplay.bounds.width ||
      local.y + b.height < 0 ||
      local.y > currentDisplay.bounds.height
    ) {
      return null;
    }
    return {
      left: Math.max(12, Math.min(currentDisplay.bounds.width - 240, local.x)),
      top: local.y > 56 ? local.y - 46 : local.y + b.height + 12,
    };
  }, [selectedAnnotation, runtime.activeTool, currentDisplay]);

  const cursorClass = useMemo(() => {
    switch (runtime.activeTool) {
      case 'cursor':
        return 'cursor-default pointer-events-none';
      case 'eraser':
        return 'cursor-none';
      case 'text':
        return 'cursor-text';
      case 'selection':
        return 'cursor-default';
      default:
        return 'cursor-crosshair';
    }
  }, [runtime.activeTool]);

  const localTextDraftPos = textDraft
    ? {
        x: textDraft.x - currentDisplay.bounds.x,
        y: textDraft.y - currentDisplay.bounds.y,
      }
    : null;

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden touch-none select-none ${cursorClass}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      onPointerLeave={() => {
        if (runtime.activeTool === 'eraser') {
          managerRef.current?.setEraserCursor(null);
        }
      }}
    >
      <canvas
        ref={staticCanvasRef}
        className="absolute inset-0 pointer-events-none"
      />
      <canvas
        ref={dynamicCanvasRef}
        className="absolute inset-0 pointer-events-none"
      />

      {/* Inline floating text editor */}
      {textDraft && localTextDraftPos && (
        <div
          data-overlay-ui="true"
          style={{
            left: Math.max(8, Math.min(currentDisplay.bounds.width - 280, localTextDraftPos.x)),
            top: Math.max(8, Math.min(currentDisplay.bounds.height - 120, localTextDraftPos.y)),
          }}
          className="absolute z-50 flex flex-col gap-1.5 p-2 rounded-xl bg-zinc-950/90 border border-sky-400/60 shadow-2xl backdrop-blur-md"
        >
          <textarea
            ref={textAreaRef}
            value={textDraft.text}
            onChange={(e) => setTextDraft({ ...textDraft, text: e.target.value })}
            placeholder="Type annotation text..."
            rows={2}
            style={{
              fontSize: `${Math.min(48, textDraft.fontSize)}px`,
              fontWeight: textDraft.bold ? 700 : 500,
              color: textDraft.color,
              textShadow: textDraft.useNeon ? `0 0 12px ${textDraft.color}` : undefined,
            }}
            className="min-w-[220px] max-w-[520px] bg-transparent outline-none resize leading-tight px-1"
          />
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTextDraft({ ...textDraft, bold: !textDraft.bold })}
                className={`px-2 py-0.5 rounded font-bold transition ${
                  textDraft.bold
                    ? 'bg-sky-500/30 text-sky-300 border border-sky-400/50'
                    : 'bg-white/5 text-zinc-400 hover:text-white'
                }`}
              >
                B
              </button>
              <button
                type="button"
                onClick={() => setTextDraft({ ...textDraft, useNeon: !textDraft.useNeon })}
                className={`px-2 py-0.5 rounded flex items-center gap-1 transition ${
                  textDraft.useNeon
                    ? 'bg-fuchsia-500/30 text-fuchsia-300 border border-fuchsia-400/50'
                    : 'bg-white/5 text-zinc-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" /> Neon
              </button>
              <input
                type="number"
                min={12}
                max={96}
                value={textDraft.fontSize}
                onChange={(e) =>
                  setTextDraft({
                    ...textDraft,
                    fontSize: Math.max(12, Math.min(96, Number(e.target.value) || 24)),
                  })
                }
                className="w-12 px-1.5 py-0.5 rounded bg-white/10 text-zinc-100 text-center outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setTextDraft(null);
                  window.proscreen.setOverlayFocusable(false);
                }}
                className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white"
                title="Cancel (Esc)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={commitTextDraft}
                className="px-2 py-0.5 rounded bg-sky-500 hover:bg-sky-400 text-white font-medium flex items-center gap-1"
                title="Apply (Enter)"
              >
                <Check className="w-3.5 h-3.5" /> Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selection quick action bar */}
      {selectionBarPos && selectedAnnotation && (
        <div
          data-overlay-ui="true"
          style={{ left: selectionBarPos.left, top: selectionBarPos.top }}
          className="absolute z-40 flex items-center gap-1 px-2 py-1 rounded-xl bg-zinc-950/95 border border-white/15 shadow-2xl backdrop-blur-xl text-zinc-200"
        >
          <button
            type="button"
            onClick={() => void window.proscreen.duplicateAnnotation(selectedAnnotation.id)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-white transition"
            title="Duplicate (Ctrl+D)"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => window.proscreen.reorderAnnotation(selectedAnnotation.id, 'forward')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-white transition"
            title="Bring Forward"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => window.proscreen.reorderAnnotation(selectedAnnotation.id, 'backward')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-white transition"
            title="Send Backward"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const target =
                selectedAnnotation.kind === 'shape'
                  ? 'shapeBorder'
                  : selectedAnnotation.kind === 'highlighter'
                  ? 'highlighter'
                  : 'pencil';
              window.proscreen.setRuntimeState({
                toolbarExpanded: true,
                activePopover: 'color',
                colorTarget: target,
              });
              window.proscreen.toggleToolbar(true);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-sky-400 hover:text-sky-300 transition"
            title="Change Color / Style"
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-0.5" />
          <button
            type="button"
            onClick={() => window.proscreen.deleteAnnotation(selectedAnnotation.id)}
            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition"
            title="Delete (Del)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
