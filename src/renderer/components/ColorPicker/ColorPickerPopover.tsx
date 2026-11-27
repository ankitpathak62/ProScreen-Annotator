import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  NEON_PALETTE,
  PRESET_GRADIENTS,
  PRESET_SOLID_COLORS,
} from '@shared/constants';
import {
  AppSettings,
  BrushMode,
  ColorPickerTab,
  ColorTarget,
  GradientConfig,
  GradientStop,
  GradientType,
  ToolColorSettings,
} from '@shared/types';
import { renderLivePreviewSnippet } from '@renderer/canvas/DrawingEngine';
import {
  gradientToCss,
  hexToRgb,
  hsvToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsv,
  sortStops,
} from '@renderer/utils/colorUtils';

interface ColorPickerPopoverProps {
  settings: AppSettings;
  colorTarget: ColorTarget;
  onChangeTarget: (target: ColorTarget) => void;
  onUpdateColor: (
    target: ColorTarget,
    next: ToolColorSettings,
    meta?: {
      recentColor?: string;
      recentGradient?: GradientConfig;
      savedGradient?: GradientConfig;
      brushMode?: BrushMode;
    }
  ) => void;
}

const TARGET_LABELS: Array<{ id: ColorTarget; label: string }> = [
  { id: 'pencil', label: 'Pencil' },
  { id: 'highlighter', label: 'Highlighter' },
  { id: 'shapeBorder', label: 'Border' },
  { id: 'shapeFill', label: 'Fill' },
];

const BRUSH_MODES: Array<{ id: BrushMode; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'neon', label: 'Neon' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'neon-gradient', label: 'Neon Grad' },
];

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  settings,
  colorTarget,
  onChangeTarget,
  onUpdateColor,
}) => {
  const current = settings.colors[colorTarget];
  const [tab, setTab] = useState<ColorPickerTab>(
    current.activeMode === 'gradient'
      ? 'gradient'
      : settings.brush.brushMode === 'neon'
      ? 'neon'
      : 'solid'
  );
  const [hexInput, setHexInput] = useState(current.solidColor);
  const [selectedStopId, setSelectedStopId] = useState<string>(
    current.gradient.stops[0]?.id ?? 's1'
  );

  const svCanvasRef = useRef<HTMLDivElement | null>(null);
  const gradBarRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingSvRef = useRef(false);
  const draggingStopIdRef = useRef<string | null>(null);

  useEffect(() => {
    setHexInput(current.solidColor);
    if (!current.gradient.stops.some((s) => s.id === selectedStopId)) {
      setSelectedStopId(current.gradient.stops[0]?.id ?? 's1');
    }
  }, [colorTarget, current.solidColor, current.gradient.stops]);

  const rgb = useMemo(() => hexToRgb(current.solidColor), [current.solidColor]);
  const hsv = useMemo(() => rgbToHsv(rgb.r, rgb.g, rgb.b), [rgb]);

  // Live brush preview inside color panel
  useEffect(() => {
    if (!previewCanvasRef.current) return;
    renderLivePreviewSnippet(previewCanvasRef.current, {
      kind: colorTarget === 'highlighter' ? 'highlighter' : 'pencil',
      color: current,
      brushMode: settings.brush.brushMode,
      size:
        colorTarget === 'highlighter'
          ? Math.min(18, settings.brush.highlighterSize)
          : settings.brush.pencilSize,
      neon: settings.brush.neon,
      highlighterGlow: settings.brush.highlighterGlow,
    });
  }, [current, settings.brush, colorTarget]);

  const commitSolidColor = (hex: string, addToRecent = false) => {
    const norm = normalizeHex(hex);
    setHexInput(norm);
    onUpdateColor(
      colorTarget,
      {
        ...current,
        activeMode: 'solid',
        solidColor: norm,
      },
      { recentColor: addToRecent ? norm : undefined }
    );
  };

  const commitGradient = (nextGrad: GradientConfig, addRecent = false, saveCustom = false) => {
    const sorted: GradientConfig = {
      ...nextGrad,
      stops: sortStops(nextGrad.stops),
    };
    const nextMode: BrushMode =
      settings.brush.brushMode === 'neon' || settings.brush.brushMode === 'neon-gradient'
        ? 'neon-gradient'
        : 'gradient';
    onUpdateColor(
      colorTarget,
      {
        ...current,
        activeMode: 'gradient',
        gradient: sorted,
      },
      {
        recentGradient: addRecent ? sorted : undefined,
        savedGradient: saveCustom ? sorted : undefined,
        brushMode: nextMode,
      }
    );
  };

  const handleSvPointer = (clientX: number, clientY: number) => {
    const el = svCanvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const nextRgb = hsvToRgb(hsv.h, s, v);
    commitSolidColor(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b));
  };

  const handleStopDrag = (clientX: number, stopId: string) => {
    const bar = gradBarRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const offset = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nextStops = current.gradient.stops.map((s) =>
      s.id === stopId ? { ...s, offset: Number(offset.toFixed(2)) } : s
    );
    commitGradient({ ...current.gradient, stops: nextStops });
  };

  const selectedStop =
    current.gradient.stops.find((s) => s.id === selectedStopId) ??
    current.gradient.stops[0];

  const addGradientStop = () => {
    if (current.gradient.stops.length >= 6) return;
    const id = `stop-${Date.now().toString(36)}`;
    const nextStop: GradientStop = {
      id,
      offset: 0.5,
      color: '#FFFFFF',
    };
    setSelectedStopId(id);
    commitGradient({
      ...current.gradient,
      type: current.gradient.stops.length + 1 > 2 ? 'multi' : current.gradient.type,
      stops: [...current.gradient.stops, nextStop],
    });
  };

  const removeSelectedStop = () => {
    if (current.gradient.stops.length <= 2 || !selectedStop) return;
    const remaining = current.gradient.stops.filter((s) => s.id !== selectedStop.id);
    setSelectedStopId(remaining[0].id);
    commitGradient({ ...current.gradient, stops: remaining });
  };

  const neonPresets = useMemo(
    () => [
      PRESET_GRADIENTS[0], // Red to Orange
      PRESET_GRADIENTS[1], // Blue to Purple
      PRESET_GRADIENTS[7], // Neon Cyberpunk
      PRESET_GRADIENTS[8], // Neon Green to Yellow
      PRESET_GRADIENTS[4], // Green to Cyan
    ],
    []
  );

  return (
    <div
      data-interactive="true"
      className="w-[340px] rounded-2xl bg-zinc-950/95 border border-white/12 p-3.5 shadow-2xl backdrop-blur-2xl text-zinc-100 select-none"
    >
      {/* Target Category Selector */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/5 mb-2.5">
        {TARGET_LABELS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeTarget(t.id)}
            className={`py-1 rounded-lg text-[11px] font-medium transition ${
              colorTarget === t.id
                ? 'bg-white/15 text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Main 3 Tabs: Solid / Gradients / Neon Colors */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-900 border border-white/8 mb-3">
        {(
          [
            { id: 'solid', label: 'Solid Colors' },
            { id: 'gradient', label: 'Gradients' },
            { id: 'neon', label: 'Neon Colors' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
              tab === item.id
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                : 'text-zinc-400 border border-transparent hover:text-zinc-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SOLID COLORS */}
      {tab === 'solid' && (
        <div className="space-y-2.5">
          {/* 2D Saturation/Value Picker */}
          <div
            ref={svCanvasRef}
            onPointerDown={(e) => {
              draggingSvRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleSvPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (draggingSvRef.current) handleSvPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (draggingSvRef.current) {
                draggingSvRef.current = false;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                commitSolidColor(current.solidColor, true);
              }
            }}
            style={{
              backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
            }}
            className="relative h-28 w-full rounded-xl overflow-hidden cursor-crosshair border border-white/10"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
            <div
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: current.solidColor,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_6px_rgba(0,0,0,0.9)]"
            />
          </div>

          {/* Hue Slider */}
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg border border-white/15 shrink-0"
              style={{ backgroundColor: current.solidColor, opacity: current.opacity }}
            />
            <div className="flex-1 space-y-1.5">
              <input
                type="range"
                min={0}
                max={359}
                value={Math.round(hsv.h)}
                onChange={(e) => {
                  const nextRgb = hsvToRgb(Number(e.target.value), hsv.s, hsv.v);
                  commitSolidColor(rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b));
                }}
                style={{
                  background:
                    'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
                }}
                className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
              />
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-zinc-400 w-10">Opacity</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(current.opacity * 100)}
                  onChange={(e) =>
                    onUpdateColor(colorTarget, {
                      ...current,
                      opacity: Number(e.target.value) / 100,
                    })
                  }
                  className="pro-slider flex-1"
                />
                <span className="text-[10px] font-mono text-zinc-300 w-8 text-right">
                  {Math.round(current.opacity * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* HEX and RGB Inputs */}
          <div className="grid grid-cols-5 gap-1.5 items-center">
            <div className="col-span-2 flex items-center bg-white/6 border border-white/10 rounded-lg px-2 py-1">
              <span className="text-[10px] text-zinc-500 mr-1">HEX</span>
              <input
                type="text"
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                onBlur={() => commitSolidColor(hexInput, true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitSolidColor(hexInput, true);
                }}
                className="w-full bg-transparent text-xs font-mono text-zinc-100 outline-none uppercase"
              />
            </div>
            {(['r', 'g', 'b'] as const).map((chan) => (
              <div
                key={chan}
                className="flex items-center bg-white/6 border border-white/10 rounded-lg px-1.5 py-1"
              >
                <span className="text-[10px] text-zinc-500 uppercase mr-1">{chan}</span>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={rgb[chan]}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                    const next = { ...rgb, [chan]: val };
                    commitSolidColor(rgbToHex(next.r, next.g, next.b), true);
                  }}
                  className="w-full bg-transparent text-xs font-mono text-zinc-100 outline-none"
                />
              </div>
            ))}
          </div>

          {/* Preset Solid Swatches */}
          <div>
            <div className="text-[10px] font-medium text-zinc-400 mb-1.5">
              Standard Palette
            </div>
            <div className="grid grid-cols-10 gap-1.5">
              {PRESET_SOLID_COLORS.map((c) => {
                const active =
                  current.activeMode === 'solid' &&
                  current.solidColor.toUpperCase() === c.hex.toUpperCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => commitSolidColor(c.hex, true)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-lg border transition hover:scale-110 ${
                      active
                        ? 'border-white ring-2 ring-sky-400/70'
                        : 'border-white/20'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Recent Colors */}
          {settings.colors.recentColors.length > 0 && (
            <div>
              <div className="text-[10px] font-medium text-zinc-400 mb-1">
                Recent Colors
              </div>
              <div className="flex flex-wrap gap-1.5">
                {settings.colors.recentColors.slice(0, 10).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => commitSolidColor(hex, false)}
                    style={{ backgroundColor: hex }}
                    className="w-5 h-5 rounded-md border border-white/20 hover:scale-110 transition"
                    title={hex}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GRADIENTS */}
      {tab === 'gradient' && (
        <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-0.5">
          {/* Gradient Type */}
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'linear', label: 'Linear' },
                { id: 'radial', label: 'Radial' },
                { id: 'multi', label: 'Multi-Color' },
              ] as Array<{ id: GradientType; label: string }>
            ).map((gt) => (
              <button
                key={gt.id}
                type="button"
                onClick={() => commitGradient({ ...current.gradient, type: gt.id })}
                className={`py-1 rounded-lg text-[11px] font-medium transition ${
                  current.gradient.type === gt.id
                    ? 'bg-white/15 text-white'
                    : 'bg-white/5 text-zinc-400 hover:text-white'
                }`}
              >
                {gt.label}
              </button>
            ))}
          </div>

          {/* Interactive Gradient Preview Bar + Stops */}
          <div className="space-y-2">
            <div
              ref={gradBarRef}
              style={{ background: gradientToCss(current.gradient) }}
              className="relative h-7 w-full rounded-xl border border-white/20 shadow-inner"
            >
              {current.gradient.stops.map((stop) => {
                const isSel = stop.id === selectedStop?.id;
                return (
                  <button
                    key={stop.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedStopId(stop.id);
                      draggingStopIdRef.current = stop.id;
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (draggingStopIdRef.current === stop.id) {
                        handleStopDrag(e.clientX, stop.id);
                      }
                    }}
                    onPointerUp={(e) => {
                      if (draggingStopIdRef.current === stop.id) {
                        draggingStopIdRef.current = null;
                        try {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        } catch {
                          // Ignore
                        }
                      }
                    }}
                    style={{
                      left: `${stop.offset * 100}%`,
                      backgroundColor: stop.color,
                    }}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-7 rounded-md border-2 cursor-ew-resize shadow-md ${
                      isSel ? 'border-white scale-110 z-10' : 'border-zinc-900'
                    }`}
                  />
                );
              })}
            </div>

            {/* Selected Stop Controls */}
            {selectedStop && (
              <div className="flex items-center gap-1.5 bg-white/5 rounded-xl p-2 border border-white/8">
                <input
                  type="color"
                  value={selectedStop.color}
                  onChange={(e) => {
                    const nextStops = current.gradient.stops.map((s) =>
                      s.id === selectedStop.id
                        ? { ...s, color: normalizeHex(e.target.value) }
                        : s
                    );
                    commitGradient({ ...current.gradient, stops: nextStops });
                  }}
                  className="w-7 h-7 rounded-md bg-transparent cursor-pointer border-0 p-0"
                />
                <input
                  type="text"
                  value={selectedStop.color}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^#?[0-9a-fA-F]{6}$/.test(val)) {
                      const nextStops = current.gradient.stops.map((s) =>
                        s.id === selectedStop.id ? { ...s, color: normalizeHex(val) } : s
                      );
                      commitGradient({ ...current.gradient, stops: nextStops });
                    }
                  }}
                  className="w-20 bg-white/8 rounded-md px-1.5 py-1 text-[11px] font-mono outline-none uppercase"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(selectedStop.offset * 100)}
                  onChange={(e) => {
                    const nextStops = current.gradient.stops.map((s) =>
                      s.id === selectedStop.id
                        ? { ...s, offset: Number(e.target.value) / 100 }
                        : s
                    );
                    commitGradient({ ...current.gradient, stops: nextStops });
                  }}
                  className="pro-slider flex-1"
                />
                <button
                  type="button"
                  onClick={addGradientStop}
                  title="Add Color Stop"
                  className="p-1 rounded-md bg-white/8 hover:bg-white/15 text-zinc-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={current.gradient.stops.length <= 2}
                  onClick={removeSelectedStop}
                  title="Remove Color Stop"
                  className="p-1 rounded-md bg-white/8 hover:bg-rose-500/20 text-zinc-300 disabled:opacity-30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Angle & Opacity */}
          <div className="space-y-1.5">
            {current.gradient.type !== 'radial' && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-zinc-400 w-10">Angle</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={current.gradient.angle}
                  onChange={(e) =>
                    commitGradient({
                      ...current.gradient,
                      angle: Number(e.target.value),
                    })
                  }
                  className="pro-slider flex-1"
                />
                <span className="text-[10px] font-mono text-zinc-300 w-8 text-right">
                  {current.gradient.angle}°
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-zinc-400 w-10">Opacity</span>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(current.opacity * 100)}
                onChange={(e) =>
                  onUpdateColor(colorTarget, {
                    ...current,
                    opacity: Number(e.target.value) / 100,
                  })
                }
                className="pro-slider flex-1"
              />
              <span className="text-[10px] font-mono text-zinc-300 w-8 text-right">
                {Math.round(current.opacity * 100)}%
              </span>
            </div>
          </div>

          {/* Preset Gradients */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-medium text-zinc-400">
                Preset Gradients
              </span>
              <button
                type="button"
                onClick={() =>
                  commitGradient(
                    {
                      ...current.gradient,
                      id: `custom-${Date.now()}`,
                      name: 'Custom Gradient',
                    },
                    true,
                    true
                  )
                }
                className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300"
              >
                <BookmarkPlus className="w-3 h-3" /> Save Current
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PRESET_GRADIENTS.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => commitGradient(structuredClone(pg), true)}
                  className="group relative h-7 rounded-lg overflow-hidden border border-white/15 hover:border-white/50 transition"
                  title={pg.name}
                >
                  <div
                    className="absolute inset-0"
                    style={{ background: gradientToCss(pg) }}
                  />
                  <span className="relative z-10 text-[9px] font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] px-1 truncate block">
                    {pg.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Saved & Recent Gradients */}
          {(settings.colors.savedGradients.length > 0 ||
            settings.colors.recentGradients.length > 0) && (
            <div>
              <div className="text-[10px] font-medium text-zinc-400 mb-1">
                Saved &amp; Recent Gradients
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ...settings.colors.savedGradients,
                  ...settings.colors.recentGradients,
                ]
                  .slice(0, 8)
                  .map((g, i) => (
                    <button
                      key={`${g.id}-${i}`}
                      type="button"
                      onClick={() => commitGradient(structuredClone(g))}
                      style={{ background: gradientToCss(g) }}
                      className="w-8 h-5 rounded-md border border-white/20 hover:scale-105 transition"
                      title={g.name}
                    />
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NEON COLORS */}
      {tab === 'neon' && (
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-medium text-zinc-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-fuchsia-400" /> Luminous Neon Palette
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {NEON_PALETTE.map((nc) => {
                const active =
                  current.activeMode === 'solid' &&
                  current.solidColor.toUpperCase() === nc.hex.toUpperCase() &&
                  settings.brush.brushMode === 'neon';
                return (
                  <button
                    key={nc.hex}
                    type="button"
                    onClick={() =>
                      onUpdateColor(
                        colorTarget,
                        { ...current, activeMode: 'solid', solidColor: nc.hex },
                        { recentColor: nc.hex, brushMode: 'neon' }
                      )
                    }
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-xl border text-left transition ${
                      active
                        ? 'bg-white/14 border-white/40'
                        : 'bg-white/4 border-white/8 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: nc.hex,
                        boxShadow: `0 0 10px ${nc.hex}, 0 0 4px #fff`,
                      }}
                    />
                    <span className="text-[11px] text-zinc-200 truncate">
                      {nc.name.replace('Neon ', '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-medium text-zinc-400 mb-1.5">
              Neon Gradient Presets
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {neonPresets.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() =>
                    onUpdateColor(
                      colorTarget,
                      { ...current, activeMode: 'gradient', gradient: structuredClone(pg) },
                      { recentGradient: pg, brushMode: 'neon-gradient' }
                    )
                  }
                  className="flex items-center gap-2 px-2 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:border-white/35 transition"
                >
                  <span
                    className="w-6 h-3.5 rounded-full shrink-0"
                    style={{
                      background: gradientToCss(pg),
                      boxShadow: `0 0 10px ${pg.stops[0].color}88`,
                    }}
                  />
                  <span className="text-[11px] text-zinc-200 truncate">{pg.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-medium text-zinc-400 mb-1">
              Active Brush Engine Mode
            </div>
            <div className="grid grid-cols-4 gap-1">
              {BRUSH_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateColor(colorTarget, current, { brushMode: m.id })
                  }
                  className={`py-1 rounded-lg text-[10px] font-semibold transition ${
                    settings.brush.brushMode === m.id
                      ? 'bg-fuchsia-500/25 text-fuchsia-300 border border-fuchsia-400/50'
                      : 'bg-white/5 text-zinc-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Brush Preview Bar */}
      <div className="mt-3 pt-2.5 border-t border-white/10">
        <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
          <span>Live Stroke Preview</span>
          <span className="uppercase tracking-wider text-sky-400 font-semibold">
            {settings.brush.brushMode}
          </span>
        </div>
        <div className="h-12 rounded-xl bg-[#07090E] border border-white/10 overflow-hidden">
          <canvas ref={previewCanvasRef} className="w-full h-full block" />
        </div>
      </div>
    </div>
  );
};
