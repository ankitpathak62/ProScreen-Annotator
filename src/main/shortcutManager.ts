import { globalShortcut } from 'electron';
import { ShortcutConfig } from '../shared/types';

export interface ShortcutHandlers {
  onToggleAnnotation: () => void;
  onToggleToolbar: () => void;
  onClearScreen: () => void;
  onToggleHideAnnotations: () => void;
}

export class ShortcutManager {
  private registeredAccelerators: string[] = [];
  private handlers: ShortcutHandlers;

  constructor(handlers: ShortcutHandlers) {
    this.handlers = handlers;
  }

  public registerAll(config: ShortcutConfig): void {
    this.unregisterAll();

    const bindings: Array<[string, () => void]> = [
      [config.toggleAnnotation, this.handlers.onToggleAnnotation],
      [config.toggleToolbar, this.handlers.onToggleToolbar],
      [config.clearScreen, this.handlers.onClearScreen],
      [config.toggleHideAnnotations, this.handlers.onToggleHideAnnotations],
    ];

    for (const [accel, handler] of bindings) {
      if (!accel) continue;
      try {
        const ok = globalShortcut.register(accel, handler);
        if (ok) {
          this.registeredAccelerators.push(accel);
        }
      } catch {
        // Ignore invalid/colliding accelerator strings
      }
    }
  }

  public unregisterAll(): void {
    for (const accel of this.registeredAccelerators) {
      try {
        globalShortcut.unregister(accel);
      } catch {
        // Ignore
      }
    }
    this.registeredAccelerators = [];
  }
}
