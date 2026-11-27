import React from 'react';
import { Eraser, Zap } from 'lucide-react';
import { EraserMode } from '@shared/types';

interface EraserPopoverProps {
  mode: EraserMode;
  size: number;
  onChangeMode: (mode: EraserMode) => void;
  onChangeSize: (size: number) => void;
}

export const EraserPopover: React.FC<EraserPopoverProps> = ({
  mode,
  size,
  onChangeMode,
  onChangeSize,
}) => {
  return (
    <div
      data-interactive="true"
      className="w-[276px] rounded-2xl bg-zinc-950/95 border border-white/12 p-3.5 shadow-2xl backdrop-blur-2xl text-zinc-100 space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-200">Eraser Mode</span>
        <span className="text-[10px] text-rose-300 font-medium">
          {mode === 'stroke' ? 'Stroke Erase' : 'Normal Erase'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChangeMode('stroke')}
          className={`flex flex-col items-start gap-1 p-2.5 rounded-xl border text-left transition ${
            mode === 'stroke'
              ? 'bg-rose-500/20 border-rose-400/60 text-white'
              : 'bg-white/4 border-white/8 text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Zap className="w-3.5 h-3.5 text-rose-400" />
            <span>Stroke Erase</span>
          </div>
          <span className="text-[10px] leading-tight text-zinc-400">
            Removes entire stroke on touch (Default)
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeMode('normal')}
          className={`flex flex-col items-start gap-1 p-2.5 rounded-xl border text-left transition ${
            mode === 'normal'
              ? 'bg-rose-500/20 border-rose-400/60 text-white'
              : 'bg-white/4 border-white/8 text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Eraser className="w-3.5 h-3.5 text-rose-400" />
            <span>Normal Erase</span>
          </div>
          <span className="text-[10px] leading-tight text-zinc-400">
            Freehand partial erasing along cursor
          </span>
        </button>
      </div>

      <div className="pt-2 border-t border-white/10 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-400">Eraser Size</span>
          <span className="font-mono text-zinc-200">{size}px</span>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={8}
            max={96}
            value={size}
            onChange={(e) => onChangeSize(Number(e.target.value))}
            className="pro-slider flex-1"
          />
          <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
            <span
              className="rounded-full border border-white/80 bg-white/15 block"
              style={{
                width: `${Math.max(6, Math.min(26, size * 0.28))}px`,
                height: `${Math.max(6, Math.min(26, size * 0.28))}px`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
