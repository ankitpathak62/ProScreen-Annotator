import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { DEFAULT_SETTINGS } from '../shared/constants';
import { AppSettings } from '../shared/types';

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function deepMerge<T>(target: T, source: Partial<T>): T {
  const result = { ...target } as Record<string, unknown>;
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (value === undefined) continue;
    const existing = result[key];
    if (isPlainObject(existing) && isPlainObject(value)) {
      result[key] = deepMerge(existing, value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}

export class SettingsStore {
  private filePath: string;
  private settings: AppSettings;

  constructor() {
    const userData = app.getPath('userData');
    this.filePath = path.join(userData, 'proscreen-settings.json');
    this.settings = this.load();
  }

  private load(): AppSettings {
    const defaults: AppSettings = {
      ...DEFAULT_SETTINGS,
      general: {
        ...DEFAULT_SETTINGS.general,
        exportDirectory: app.getPath('pictures'),
      },
    };

    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        return deepMerge(defaults, parsed);
      }
    } catch {
      // Fall back to defaults if file is corrupted
    }
    return defaults;
  }

  public getAll(): AppSettings {
    return this.settings;
  }

  public update(patch: Partial<AppSettings>): AppSettings {
    const prevAutoStart = this.settings.general.startWithWindows;
    this.settings = deepMerge(this.settings, patch);
    this.save();

    if (this.settings.general.startWithWindows !== prevAutoStart) {
      this.applyAutoStart(this.settings.general.startWithWindows);
    }

    return this.settings;
  }

  public reset(): AppSettings {
    this.settings = {
      ...DEFAULT_SETTINGS,
      general: {
        ...DEFAULT_SETTINGS.general,
        exportDirectory: app.getPath('pictures'),
      },
    };
    this.save();
    this.applyAutoStart(this.settings.general.startWithWindows);
    return this.settings;
  }

  public applyAutoStart(enabled: boolean): void {
    try {
      if (app.isPackaged) {
        app.setLoginItemSettings({
          openAtLogin: enabled,
          path: process.execPath,
        });
      }
    } catch {
      // Ignore in unsupported dev environments
    }
  }

  private save(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), 'utf8');
    } catch {
      // Non-fatal write error
    }
  }
}
