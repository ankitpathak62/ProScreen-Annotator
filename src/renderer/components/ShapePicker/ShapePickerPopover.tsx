import React from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Circle,
  Diamond,
  Hexagon,
  Minus,
  Square,
  Triangle,
} from 'lucide-react';
import { AppSettings, ShapeType } from '@shared/types';

interface ShapePickerPopoverProps {
  activeShape: ShapeType;
  settings: AppSettings;
  onSelectShape: (shape: ShapeType) => void;
  onUpdatePolygonSides: (sides: number) => void;
}

const SHAPE_OPTIONS: Array<{
  type: ShapeType;
  label: string;
  icon: React.ReactNode;
}> = [
  { type: 'rectangle', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
  {
    type: 'rounded-rectangle',
    label: 'Rounded Rect',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="16" rx="5" />
      </svg>
    ),
  },
  { type: 'circle', label: 'Circle', icon: <Circle className="w-4 h-4" /> },
  {
    type: 'oval',
    label: 'Oval / Ellipse',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <ellipse cx="12" cy="12" rx="9" ry="6" />
      </svg>
    ),
  },
  { type: 'line', label: 'Straight Line', icon: <Minus className="w-4 h-4 -rotate-45" /> },
  { type: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-4 h-4" /> },
  { type: 'double-arrow', label: 'Double Arrow', icon: <ArrowLeftRight className="w-4 h-4 -rotate-45" /> },
  { type: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
  { type: 'diamond', label: 'Diamond', icon: <Diamond className="w-4 h-4" /> },
  { type: 'polygon', label: 'Polygon', icon: <Hexagon className="w-4 h-4" /> },
];

export const ShapePickerPopover: React.FC<ShapePickerPopoverProps> = ({
  activeShape,
  settings,
  onSelectShape,
  onUpdatePolygonSides,
}) => {
  return (
    <div
      data-interactive="true"
      className="w-[272px] rounded-2xl bg-zinc-950/95 border border-white/12 p-3 shadow-2xl backdrop-blur-2xl text-zinc-100"
    >
      <div className="flex items-center justify-between mb-2.5 px-0.5">
        <span className="text-xs font-semibold tracking-wide text-zinc-300">
          Shapes &amp; Arrows
        </span>
        <span className="text-[10px] text-zinc-500">Hold Shift for proportions</span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {SHAPE_OPTIONS.map((item) => {
          const active = activeShape === item.type;
          return (
            <button
              key={item.type}
              type="button"
              onClick={() => onSelectShape(item.type)}
              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition ${
                active
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                  : 'bg-white/4 text-zinc-300 border border-transparent hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {activeShape === 'polygon' && (
        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400">Polygon Sides</span>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={3}
              max={10}
              value={settings.brush.polygonSides}
              onChange={(e) => onUpdatePolygonSides(Number(e.target.value))}
              className="pro-slider w-24"
            />
            <span className="text-xs font-mono text-zinc-200 w-5 text-right">
              {settings.brush.polygonSides}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
