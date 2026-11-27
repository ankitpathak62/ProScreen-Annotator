import React from 'react';

interface TooltipProps {
  label: string;
  shortcut?: string;
  visible: boolean;
}

export const Tooltip: React.FC<TooltipProps> = ({ label, shortcut, visible }) => {
  if (!visible) return null;
  return (
    <div className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-lg bg-zinc-950/95 border border-white/15 px-2 py-1 text-[11px] font-medium text-zinc-100 shadow-xl flex items-center gap-1.5">
      <span>{label}</span>
      {shortcut && (
        <kbd className="rounded bg-white/10 px-1 py-0.2 text-[10px] text-zinc-400 font-mono">
          {shortcut}
        </kbd>
      )}
    </div>
  );
};
