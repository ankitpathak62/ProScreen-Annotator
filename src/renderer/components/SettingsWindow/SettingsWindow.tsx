import React, { useEffect, useState } from 'react';
import {
  Camera,
  FolderOpen,
  Info,
  Keyboard,
  Monitor,
  Palette,
  PenTool,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { APP_NAME, PRESET_SOLID_COLORS } from '@shared/constants';
import { AppSettings, BrushMode, DisplayInfo, EraserMode } from '@shared/types';

interface SettingsWindowProps {
  settings: AppSettings;
  displays: DisplayInfo[];
  appVersion: string;
  initialTab?: string;
}

type SettingsTab =
  | 'general'
  | 'appearance'
  | 'drawing'
  | 'shortcuts'
  | 'monitors'
  | 'obs'
  | 'about';

const NAV_ITEMS: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
  { id: 'general', label: 'General', icon: <SettingsIcon className="w-4 h-4" /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette className="w-4 h-4" /> },
  { id: 'drawing', label: 'Drawing & Neon', icon: <PenTool className="w-4 h-4" /> },
  { id: 'shortcuts', label: 'Shortcuts', icon: <Keyboard className="w-4 h-4" /> },
  { id: 'monitors', label: 'Multi-Monitor', icon: <Monitor className="w-4 h-4" /> },
  { id: 'obs', label: 'OBS Compatibility', icon: <Camera className="w-4 h-4" /> },
  { id: 'about', label: 'About', icon: <Info className="w-4 h-4" /> },
];

export const SettingsWindow: React.FC<SettingsWindowProps> = ({
  settings,
  displays,
  appVersion,
  initialTab,
}) => {
  const [tab, setTab] = useState<SettingsTab>(
    (initialTab as SettingsTab) || 'general'
  );
  const [recordingKey, setRecordingKey] = useState<keyof AppSettings['shortcuts'] | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    return window.proscreen.onOpenSettingsTab((nextTab) => {
      if (NAV_ITEMS.some((n) => n.id === nextTab)) {
        setTab(nextTab as SettingsTab);
      }
    });
  }, []);

  const update = (patch: Partial<AppSettings>) => {
    void window.proscreen.updateSettings(patch);
  };

  const handleShortcutCapture = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    key: keyof AppSettings['shortcuts']
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');

    let k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === ' ') k = 'Space';
    parts.push(k);

    const accelerator = parts.join('+');
    update({
      shortcuts: {
        ...settings.shortcuts,
        [key]: accelerator,
      },
    });
    setRecordingKey(null);
  };

  const toggleDisplay = (displayId: number) => {
    const disabled = new Set(settings.multiMonitor.disabledDisplayIds);
    if (disabled.has(displayId)) {
      disabled.delete(displayId);
    } else {
      // Prevent disabling the last enabled display
      const enabledCount = displays.filter((d) => !disabled.has(d.id)).length;
      if (enabledCount <= 1) return;
      disabled.add(displayId);
    }
    update({
      multiMonitor: {
        disabledDisplayIds: Array.from(disabled),
      },
    });
  };

  const handleExport = async (transparent: boolean) => {
    const res = await window.proscreen.exportPng(transparent);
    if (res.ok && res.filePath) {
      setStatusMessage(`Exported to ${res.filePath}`);
      setTimeout(() => setStatusMessage(null), 3500);
    }
  };

  return (
    <div className="w-screen h-screen bg-[#0A0C10] text-zinc-100 flex flex-col border border-white/10 overflow-hidden select-none">
      {/* Custom Frameless Titlebar */}
      <div
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        className="h-12 px-4 flex items-center justify-between border-b border-white/8 bg-zinc-950/80 shrink-0"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-500 to-fuchsia-500 flex items-center justify-center shadow-[0_0_16px_rgba(56,189,248,0.4)]">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-wide text-zinc-100">
              {APP_NAME}
            </div>
            <div className="text-[10px] text-zinc-500">Preferences &amp; Studio Config</div>
          </div>
        </div>

        <button
          type="button"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          onClick={() => window.proscreen.closeSettings()}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          title="Close Settings"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Content Split */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside className="w-56 border-r border-white/8 bg-zinc-950/40 p-3 flex flex-col justify-between shrink-0">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition ${
                    active
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                      : 'text-zinc-400 border border-transparent hover:bg-white/5 hover:text-zinc-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => void window.proscreen.resetSettings()}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 border border-white/8 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Defaults</span>
          </button>
        </aside>

        {/* Settings Panel */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {statusMessage && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs">
              {statusMessage}
            </div>
          )}

          {tab === 'general' && (
            <Section title="General Settings" subtitle="Startup, window behavior, and exports">
              <ToggleSetting
                label="Start with Windows"
                description="Automatically launch ProScreen Annotator when signing in to Windows 10/11."
                checked={settings.general.startWithWindows}
                onChange={(v) =>
                  update({ general: { ...settings.general, startWithWindows: v } })
                }
              />
              <ToggleSetting
                label="Minimize to System Tray"
                description="Keep running unobtrusively in the Windows notification tray."
                checked={settings.general.minimizeToTray}
                onChange={(v) =>
                  update({ general: { ...settings.general, minimizeToTray: v } })
                }
              />
              <ToggleSetting
                label="Remember Toolbar & Floating Button Position"
                description="Restore your last screen position across restarts."
                checked={settings.general.rememberToolbarPosition}
                onChange={(v) =>
                  update({
                    general: { ...settings.general, rememberToolbarPosition: v },
                  })
                }
              />
              <ToggleSetting
                label="Launch Collapsed to Floating Button"
                description="Start with only the compact floating orb until clicked."
                checked={settings.general.launchCollapsed}
                onChange={(v) =>
                  update({ general: { ...settings.general, launchCollapsed: v } })
                }
              />

              <div className="pt-3 border-t border-white/8 space-y-2">
                <div className="text-xs font-medium text-zinc-200">
                  Default PNG Export Folder
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-zinc-300 truncate font-mono">
                    {settings.general.exportDirectory || 'Default Pictures Folder'}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const dir = await window.proscreen.chooseExportDir();
                      if (dir) {
                        update({ general: { ...settings.general, exportDirectory: dir } });
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 transition"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Browse
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleExport(false)}
                    className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-xs font-medium transition"
                  >
                    Save Annotations PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport(true)}
                    className="px-3.5 py-2 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/40 text-fuchsia-300 text-xs font-medium transition"
                  >
                    Export Transparent PNG
                  </button>
                </div>
              </div>
            </Section>
          )}

          {tab === 'appearance' && (
            <Section title="Appearance" subtitle="Customize floating UI opacity, size, and accent">
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-200">Interface Accent</div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_SOLID_COLORS.slice(0, 8).map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() =>
                        update({ appearance: { ...settings.appearance, accentColor: c.hex } })
                      }
                      style={{ backgroundColor: c.hex }}
                      className={`w-7 h-7 rounded-xl border-2 transition ${
                        settings.appearance.accentColor === c.hex
                          ? 'border-white scale-110'
                          : 'border-white/15'
                      }`}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>

              <SliderSetting
                label="Toolbar Opacity"
                value={Math.round(settings.appearance.toolbarOpacity * 100)}
                min={50}
                max={100}
                unit="%"
                onChange={(v) =>
                  update({ appearance: { ...settings.appearance, toolbarOpacity: v / 100 } })
                }
              />
              <SliderSetting
                label="Floating Button Idle Opacity"
                value={Math.round(settings.appearance.floatingButtonOpacity * 100)}
                min={25}
                max={100}
                unit="%"
                onChange={(v) =>
                  update({
                    appearance: { ...settings.appearance, floatingButtonOpacity: v / 100 },
                  })
                }
              />
              <SliderSetting
                label="Floating Button Size"
                value={settings.appearance.floatingButtonSize}
                min={40}
                max={68}
                unit="px"
                onChange={(v) =>
                  update({ appearance: { ...settings.appearance, floatingButtonSize: v } })
                }
              />
            </Section>
          )}

          {tab === 'drawing' && (
            <Section title="Drawing & Neon Engine" subtitle="Pen pressure, smoothing, and luminous defaults">
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-200">Default Brush Mode</div>
                <div className="grid grid-cols-4 gap-2">
                  {(['normal', 'neon', 'gradient', 'neon-gradient'] as BrushMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => update({ brush: { ...settings.brush, brushMode: mode } })}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold capitalize transition ${
                          settings.brush.brushMode === mode
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                            : 'bg-white/5 text-zinc-400 border border-white/8 hover:text-white'
                        }`}
                      >
                        {mode.replace('-', ' ')}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-200">Default Eraser Mode</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'stroke', label: 'Stroke Erase (Default)' },
                      { id: 'normal', label: 'Normal Erase (Freehand)' },
                    ] as Array<{ id: EraserMode; label: string }>
                  ).map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => update({ brush: { ...settings.brush, eraserMode: em.id } })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition ${
                        settings.brush.eraserMode === em.id
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                          : 'bg-white/5 text-zinc-400 border border-white/8 hover:text-white'
                      }`}
                    >
                      {em.label}
                    </button>
                  ))}
                </div>
              </div>

              <ToggleSetting
                label="Windows Pen Pressure Sensitivity"
                description="Vary stroke thickness dynamically with stylus pressure when supported."
                checked={settings.brush.pressureSensitivity}
                onChange={(v) =>
                  update({ brush: { ...settings.brush, pressureSensitivity: v } })
                }
              />

              <SliderSetting
                label="Stroke Smoothing"
                value={Math.round(settings.brush.smoothing * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  update({ brush: { ...settings.brush, smoothing: v / 100 } })
                }
              />

              <SliderSetting
                label="Neon Glow Intensity"
                value={settings.brush.neon.glowIntensity}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  update({
                    brush: {
                      ...settings.brush,
                      neon: { ...settings.brush.neon, glowIntensity: v },
                    },
                  })
                }
              />

              <SliderSetting
                label="Neon Glow Radius"
                value={settings.brush.neon.glowRadius}
                min={2}
                max={48}
                unit="px"
                onChange={(v) =>
                  update({
                    brush: {
                      ...settings.brush,
                      neon: { ...settings.brush.neon, glowRadius: v },
                    },
                  })
                }
              />

              <SliderSetting
                label="Neon Core Brightness"
                value={settings.brush.neon.coreBrightness}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  update({
                    brush: {
                      ...settings.brush,
                      neon: { ...settings.brush.neon, coreBrightness: v },
                    },
                  })
                }
              />
            </Section>
          )}

          {tab === 'shortcuts' && (
            <Section title="Keyboard Shortcuts" subtitle="Global hotkeys work across any Windows application">
              {(
                [
                  { key: 'toggleAnnotation', label: 'Toggle Annotation Mode' },
                  { key: 'toggleToolbar', label: 'Show / Hide Floating Toolbar' },
                  { key: 'clearScreen', label: 'Clear All Annotations' },
                  { key: 'toggleHideAnnotations', label: 'Hide / Restore Annotations' },
                ] as const
              ).map((item) => {
                const isRec = recordingKey === item.key;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between py-2.5 border-b border-white/8"
                  >
                    <span className="text-xs font-medium text-zinc-200">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => setRecordingKey(item.key)}
                      onKeyDown={(e) => {
                        if (isRec) handleShortcutCapture(e, item.key);
                      }}
                      onBlur={() => setRecordingKey(null)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono transition ${
                        isRec
                          ? 'bg-sky-500/25 border border-sky-400 text-sky-200 animate-pulse'
                          : 'bg-white/8 border border-white/12 text-zinc-300 hover:bg-white/14'
                      }`}
                    >
                      {isRec
                        ? 'Press new shortcut...'
                        : settings.shortcuts[item.key].replace('CommandOrControl', 'Ctrl')}
                    </button>
                  </div>
                );
              })}

              <div className="pt-2 space-y-1.5 text-xs text-zinc-400">
                <div className="font-semibold text-zinc-300">Active Canvas Shortcuts</div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Ctrl + Z</kbd> Undo</div>
                  <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Ctrl + Y</kbd> Redo</div>
                  <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Delete</kbd> Delete selected</div>
                  <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Ctrl + D</kbd> Duplicate selected</div>
                  <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Shift + Drag</kbd> Constrain shape</div>
                  <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Escape</kbd> Exit annotation mode</div>
                </div>
              </div>
            </Section>
          )}

          {tab === 'monitors' && (
            <Section title="Multi-Monitor Settings" subtitle="Per-display DPI scaling and overlay control">
              <div className="space-y-2.5">
                {displays.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                        <span>{d.label}</span>
                        {d.isPrimary && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px]">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 font-mono">
                        {d.bounds.width}×{d.bounds.height} @ {Math.round(d.scaleFactor * 100)}% DPI
                        &nbsp;·&nbsp;Origin ({d.bounds.x}, {d.bounds.y})
                      </div>
                    </div>
                    <TogglePill checked={d.enabled} onChange={() => toggleDisplay(d.id)} />
                  </div>
                ))}
              </div>
            </Section>
          )}

          {tab === 'obs' && (
            <Section title="OBS Studio Compatibility" subtitle="Control capture visibility for recordings and livestreams">
              <ToggleSetting
                label="Show Toolbar in Recording"
                description="When OFF, the floating toolbar is excluded from OBS Display/Window Capture via Windows Display Affinity while remaining visible to you."
                checked={settings.obs.showToolbarInRecording}
                onChange={(v) =>
                  update({ obs: { ...settings.obs, showToolbarInRecording: v } })
                }
              />
              <ToggleSetting
                label="Show Floating Button in Recording"
                description="When OFF, the compact floating button stays hidden from screen recordings and streams."
                checked={settings.obs.showFloatingButtonInRecording}
                onChange={(v) =>
                  update({ obs: { ...settings.obs, showFloatingButtonInRecording: v } })
                }
              />
              <ToggleSetting
                label="Expose Drawing Overlay in Window Capture List"
                description="Allows OBS Window Capture (Windows Graphics Capture) to target the transparent Drawing Overlay window separately."
                checked={settings.obs.exposeOverlayInWindowCapture}
                onChange={(v) =>
                  update({ obs: { ...settings.obs, exposeOverlayInWindowCapture: v } })
                }
              />

              <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-400/25 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>OBS Studio Recommended Setup (Windows 10 / 11)</span>
                </div>
                <ul className="text-[11px] text-zinc-300 space-y-1 list-disc pl-4 leading-relaxed">
                  <li>
                    <strong>Display Capture (Recommended):</strong> Captures all neon strokes,
                    gradients, shapes, and highlights directly over every app at full resolution.
                  </li>
                  <li>
                    <strong>Separate Overlay Window Capture:</strong> Add a Window Capture source,
                    select <em>ProScreen Annotator - Drawing Overlay</em>, and set Capture Method
                    to <strong>Windows 10 (1903 and up) / Windows Graphics Capture</strong>.
                  </li>
                  <li>
                    <strong>Presenter Privacy:</strong> Toggle <em>Show Toolbar in Recording</em>{' '}
                    OFF to hide your controls from viewers while keeping all drawings visible.
                  </li>
                </ul>
              </div>
            </Section>
          )}

          {tab === 'about' && (
            <Section title="About ProScreen Annotator" subtitle={`Version ${appVersion}`}>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-fuchsia-500 flex items-center justify-center shadow-lg">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">{APP_NAME}</div>
                    <div className="text-xs text-zinc-400">
                      Professional Windows 10 &amp; 11 Screen Annotation Studio · v{appVersion}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Built with Electron, React 19, TypeScript, Tailwind CSS, and a custom layered
                  HTML5 Canvas Neon Glow &amp; Arc-Length Gradient Engine for lag-free annotations
                  across multi-monitor setups and OBS Studio recordings.
                </p>
              </div>
            </Section>
          )}
        </main>
      </div>
    </div>
  );
};

const Section: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="space-y-4">
    <div>
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>
    </div>
    <div className="space-y-3">{children}</div>
  </div>
);

const TogglePill: React.FC<{ checked: boolean; onChange: (v: boolean) => void }> = ({
  checked,
  onChange,
}) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`relative w-10 h-5.5 rounded-full transition-colors shrink-0 ${
      checked ? 'bg-sky-500' : 'bg-white/15'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform ${
        checked ? 'translate-x-4.5' : 'translate-x-0'
      }`}
    />
  </button>
);

const ToggleSetting: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-white/4 border border-white/8">
    <div>
      <div className="text-xs font-medium text-zinc-100">{label}</div>
      <div className="text-[11px] text-zinc-400 mt-0.5">{description}</div>
    </div>
    <TogglePill checked={checked} onChange={onChange} />
  </div>
);

const SliderSetting: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="p-3 rounded-xl bg-white/4 border border-white/8 space-y-2">
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-zinc-200">{label}</span>
      <span className="font-mono text-sky-300">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="pro-slider w-full"
    />
  </div>
);
