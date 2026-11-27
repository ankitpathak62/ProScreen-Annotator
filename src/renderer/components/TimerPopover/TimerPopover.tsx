import React from 'react';
import { Timer } from 'lucide-react';
import { TemporaryDuration, TemporarySettings } from '@shared/types';

interface TimerPopoverProps {
  temporary: TemporarySettings;
  onChange: (next: TemporarySettings) => void;
}

const DURATIONS: TemporaryDuration[] = [3, 4, 5, 10, 15];

export const TimerPopover: React.FC<TimerPopoverProps> = ({ temporary, onChange }) => {
  return (
    <div
      data-interactive="true"
      className="w-[260px] rounded-2xl bg-zinc-950/95 border border-white/12 p-3.5 shadow-2xl backdrop-blur-2xl text-zinc-100"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-semibold text-zinc-100">
            Marquee / Temporary
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...temporary, enabled: !temporary.enabled })}
          className={`relative w-9 h-5 rounded-full transition-colors ${
            temporary.enabled ? 'bg-amber-500' : 'bg-white/15'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
              temporary.enabled ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <p className="text-[11px] text-zinc-400 leading-relaxed mb-3">
        Auto-fade pencil strokes, highlights, shapes, and arrows after completion.
      </p>

      <div className="text-[11px] font-medium text-zinc-400 mb-1.5">
        Auto-Disappear Duration
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {DURATIONS.map((sec) => {
          const active = temporary.duration === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => onChange({ enabled: true, duration: sec })}
              className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                active
                  ? 'bg-amber-500/25 text-amber-300 border border-amber-400/60'
                  : 'bg-white/5 text-zinc-300 border border-transparent hover:bg-white/10'
              }`}
            >
              {sec}s
            </button>
          );
        })}
      </div>
    </div>
  );
};
