import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sparkles, Sun } from 'lucide-react';
import { AppSettings, BrushMode, BrushSettings, ColorTarget } from '@shared/types';
import { renderLivePreviewSnippet } from '@renderer/canvas/DrawingEngine';

interface BrushSettingsPopoverProps {
  settings: AppSettings;
  onUpdateBrush: (patch: Partial<BrushSettings>) => void;
  onUpdateOpacity: (target: ColorTarget, opacity: number) => void;
  onOpenColorPicker: (target: ColorTarget) => void;
}

const MODES: Array<{ id: BrushMode; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'neon', label: 'Neon' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'neon-gradient', label: 'Neon Grad' },
];

export const BrushSettingsPopover: React.FC<BrushSettingsPopoverProps> = ({
  settings,
  onUpdateBrush,
  onUpdateOpacity,
  onOpenColorPicker,
}) => {
  const { brush, colors } = settings;
  const [darkBackdrop, setDarkBackdrop] = useState(true);
  const [previewKind, setPreviewKind] = useState<'pencil' | 'highlighter'>('pencil');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderLivePreviewSnippet(canvasRef.current, {
      kind: previewKind,
      color: previewKind === 'highlighter' ? colors.highlighter : colors.pencil,
      brushMode: brush.brushMode,
      size:
        previewKind === 'highlighter'
          ? Math.min(22, brush.highlighterSize)
          : brush.pencilSize,
      neon: brush.neon,
      highlighterGlow: brush.highlighterGlow,
    });
  }, [brush, colors, previewKind, darkBackdrop]);

  const updateNeon = (key: keyof BrushSettings['neon'], value: number) => {
    onUpdateBrush({
      neon: {
        ...brush.neon,
        [key]: value,
      },
    });
  };

  return (
    <div
      data-interactive="true"
      className="w-[332px] max-h-[500px] overflow-y-auto rounded-2xl bg-zinc-950/95 border border-white/12 p-3.5 shadow-2xl backdrop-blur-2xl text-zinc-100 space-y-3"
    >
      {/* Live Preview Header */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-200">
              Brush &amp; Neon Engine
            </span>
            <button
              type="button"
              onClick={() =>
                setPreviewKind(previewKind === 'pencil' ? 'highlighter' : 'pencil')
              }
              className="px-1.5 py-0.5 rounded bg-white/8 text-[10px] text-zinc-300 hover:text-white"
            >
              {previewKind === 'pencil' ? 'Pencil' : 'Highlighter'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setDarkBackdrop(!darkBackdrop)}
            className="p-1 rounded-lg bg-white/8 hover:bg-white/15 text-zinc-300"
            title="Toggle Preview Backdrop"
          >
            {darkBackdrop ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div
          className={`h-16 rounded-xl border border-white/12 overflow-hidden transition-colors ${
            darkBackdrop ? 'bg-[#07090F]' : 'bg-zinc-100'
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
      </div>

      {/* Brush Mode */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onUpdateBrush({ brushMode: m.id })}
            className={`py-1 rounded-lg text-[10px] font-semibold transition ${
              brush.brushMode === m.id
                ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Core Thickness & Opacity Sliders */}
      <div className="space-y-2">
        <SliderRow
          label="Brush Thickness"
          value={brush.pencilSize}
          min={1}
          max={36}
          unit="px"
          onChange={(v) => onUpdateBrush({ pencilSize: v })}
        />
        <SliderRow
          label="Eraser Size"
          value={brush.eraserSize}
          min={8}
          max={96}
          unit="px"
          onChange={(v) => onUpdateBrush({ eraserSize: v })}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-400 w-28 shrink-0">Eraser Mode</span>
          <div className="grid grid-cols-2 gap-1 flex-1 p-0.5 rounded-lg bg-white/5">
            <button
              type="button"
              onClick={() => onUpdateBrush({ eraserMode: 'stroke' })}
              className={`py-1 rounded-md text-[10px] font-semibold transition ${
                brush.eraserMode === 'stroke'
                  ? 'bg-rose-500/25 text-rose-300 border border-rose-400/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Stroke Erase
            </button>
            <button
              type="button"
              onClick={() => onUpdateBrush({ eraserMode: 'normal' })}
              className={`py-1 rounded-md text-[10px] font-semibold transition ${
                brush.eraserMode === 'normal'
                  ? 'bg-rose-500/25 text-rose-300 border border-rose-400/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Normal Erase
            </button>
          </div>
        </div>
        <SliderRow
          label="Highlighter Width"
          value={brush.highlighterSize}
          min={8}
          max={64}
          unit="px"
          onChange={(v) => onUpdateBrush({ highlighterSize: v })}
        />
        <SliderRow
          label="Highlighter Opacity"
          value={Math.round(brush.highlighterOpacity * 100)}
          min={10}
          max={80}
          unit="%"
          onChange={(v) => onUpdateBrush({ highlighterOpacity: v / 100 })}
        />
        <SliderRow
          label="Shape Border"
          value={brush.shapeBorderThickness}
          min={1}
          max={24}
          unit="px"
          onChange={(v) => onUpdateBrush({ shapeBorderThickness: v })}
        />
        <SliderRow
          label="Pencil Opacity"
          value={Math.round(colors.pencil.opacity * 100)}
          min={10}
          max={100}
          unit="%"
          onChange={(v) => onUpdateOpacity('pencil', v / 100)}
        />
      </div>

      {/* Shape Fill & Highlighter Glow Toggles */}
      <div className="pt-2 border-t border-white/10 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">Shape Fill</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenColorPicker('shapeBorder')}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/8 hover:bg-white/15 text-[10px]"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: colors.shapeBorder.solidColor }}
              />
              Border
            </button>
            <button
              type="button"
              onClick={() => onOpenColorPicker('shapeFill')}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/8 hover:bg-white/15 text-[10px]"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: colors.shapeFill.solidColor }}
              />
              Fill
            </button>
            <TogglePill
              enabled={brush.shapeFillEnabled}
              onClick={() => onUpdateBrush({ shapeFillEnabled: !brush.shapeFillEnabled })}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">Highlighter Soft Glow</span>
          <TogglePill
            enabled={brush.highlighterGlow}
            onClick={() => onUpdateBrush({ highlighterGlow: !brush.highlighterGlow })}
          />
        </div>
      </div>

      {/* Advanced Neon Settings */}
      <div className="pt-2 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-fuchsia-300">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Advanced Neon Glow</span>
        </div>

        <SliderRow
          label="Glow Intensity"
          value={brush.neon.glowIntensity}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => updateNeon('glowIntensity', v)}
        />
        <SliderRow
          label="Glow Radius"
          value={brush.neon.glowRadius}
          min={2}
          max={48}
          unit="px"
          onChange={(v) => updateNeon('glowRadius', v)}
        />
        <SliderRow
          label="Core Brightness"
          value={brush.neon.coreBrightness}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => updateNeon('coreBrightness', v)}
        />
        <SliderRow
          label="Outer Glow Opacity"
          value={Math.round(brush.neon.outerGlowOpacity * 100)}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => updateNeon('outerGlowOpacity', v / 100)}
        />
        <SliderRow
          label="Inner Glow Intensity"
          value={Math.round(brush.neon.innerGlowIntensity * 100)}
          min={0}
          max={100}
          unit="%"
          onChange={(v) => updateNeon('innerGlowIntensity', v / 100)}
        />
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex items-center gap-2">
    <span className="text-[11px] text-zinc-400 w-28 shrink-0">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="pro-slider flex-1"
    />
    <span className="text-[11px] font-mono text-zinc-200 w-10 text-right">
      {value}
      {unit}
    </span>
  </div>
);

const TogglePill: React.FC<{ enabled: boolean; onClick: () => void }> = ({
  enabled,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative w-8 h-4.5 rounded-full transition-colors ${
      enabled ? 'bg-sky-500' : 'bg-white/15'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white transition-transform ${
        enabled ? 'translate-x-3.5' : 'translate-x-0'
      }`}
    />
  </button>
);
