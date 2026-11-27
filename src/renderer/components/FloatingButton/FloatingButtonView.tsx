import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MousePointer, PenTool, Timer } from 'lucide-react';
import { AppSettings, RuntimeState } from '@shared/types';

interface FloatingButtonViewProps {
  settings: AppSettings;
  runtime: RuntimeState;
}

export const FloatingButtonView: React.FC<FloatingButtonViewProps> = ({
  settings,
  runtime,
}) => {
  const [hovered, setHovered] = useState(false);
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const lastScreenRef = useRef({ x: 0, y: 0 });

  const isAnnotating = runtime.activeTool !== 'cursor';
  const accent = settings.colors.pencil.solidColor || settings.appearance.accentColor;
  const idleOpacity = settings.appearance.floatingButtonOpacity;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    draggingRef.current = true;
    movedRef.current = false;
    lastScreenRef.current = { x: e.screenX, y: e.screenY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    const dx = e.screenX - lastScreenRef.current.x;
    const dy = e.screenY - lastScreenRef.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      movedRef.current = true;
      lastScreenRef.current = { x: e.screenX, y: e.screenY };
      window.proscreen.moveFloatingButton(dx, dy);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (!movedRef.current) {
      window.proscreen.toggleToolbar();
    }
  };

  return (
    <div className="w-full h-full flex items-center justify-center bg-transparent">
      <motion.button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onContextMenu={(e) => {
          e.preventDefault();
          window.proscreen.openSettings();
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        animate={{
          opacity: hovered || runtime.toolbarExpanded || isAnnotating ? 1 : idleOpacity,
        }}
        transition={{ duration: 0.18 }}
        style={{
          width: `${settings.appearance.floatingButtonSize}px`,
          height: `${settings.appearance.floatingButtonSize}px`,
          boxShadow: isAnnotating
            ? `0 0 22px ${accent}66, 0 8px 24px rgba(0,0,0,0.6)`
            : '0 8px 24px rgba(0,0,0,0.55)',
          borderColor: isAnnotating ? `${accent}AA` : 'rgba(255,255,255,0.16)',
        }}
        className="relative flex items-center justify-center rounded-2xl bg-zinc-950/90 border backdrop-blur-xl cursor-grab active:cursor-grabbing text-white"
        title="ProScreen Annotator — Click to toggle toolbar, drag to move"
      >
        {isAnnotating ? (
          <PenTool className="w-5 h-5" style={{ color: accent }} />
        ) : (
          <MousePointer className="w-5 h-5 text-zinc-200" />
        )}

        {settings.temporary.enabled && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
            <Timer className="w-2.5 h-2.5 stroke-[2.5]" />
          </span>
        )}

        <span
          className={`absolute -bottom-0.5 right-1.5 w-2 h-2 rounded-full border border-zinc-950 ${
            isAnnotating ? 'bg-emerald-400' : 'bg-zinc-500'
          }`}
        />
      </motion.button>
    </div>
  );
};
