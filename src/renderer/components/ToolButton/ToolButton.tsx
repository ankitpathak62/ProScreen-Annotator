import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Tooltip } from '@renderer/components/Tooltip/Tooltip';

interface ToolButtonProps {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  badge?: string;
  hasPopover?: boolean;
  accentColor?: string;
  danger?: boolean;
  onClick: () => void;
  onAuxClick?: () => void;
}

export const ToolButton: React.FC<ToolButtonProps> = ({
  icon,
  label,
  shortcut,
  active = false,
  disabled = false,
  badge,
  hasPopover = false,
  accentColor,
  danger = false,
  onClick,
  onAuxClick,
}) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="relative flex items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        onContextMenu={(e) => {
          if (onAuxClick) {
            e.preventDefault();
            onAuxClick();
          }
        }}
        className={`relative flex items-center justify-center h-9 px-2 rounded-xl transition-all duration-150 ${
          disabled
            ? 'opacity-35 cursor-not-allowed text-zinc-500'
            : active
            ? 'bg-white/14 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]'
            : danger
            ? 'text-zinc-300 hover:text-rose-300 hover:bg-rose-500/15'
            : 'text-zinc-300 hover:text-white hover:bg-white/10'
        }`}
        style={
          active && accentColor
            ? {
                boxShadow: `0 0 14px ${accentColor}44, inset 0 0 0 1px ${accentColor}88`,
              }
            : undefined
        }
      >
        <span className="flex items-center justify-center">{icon}</span>
        {hasPopover && (
          <ChevronDown className="w-2.5 h-2.5 ml-0.5 opacity-60" />
        )}
        {badge && (
          <span className="ml-1 px-1 py-0.2 rounded bg-sky-500/25 text-sky-300 text-[9px] font-semibold leading-none">
            {badge}
          </span>
        )}
        {active && (
          <span
            className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-3.5 h-0.5 rounded-full"
            style={{ backgroundColor: accentColor ?? '#38BDF8' }}
          />
        )}
      </button>
      <Tooltip label={label} shortcut={shortcut} visible={hovered && !disabled} />
    </div>
  );
};
