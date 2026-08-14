/**
 * Configuration Store
 *
 * Persists Desktop-specific settings only. DSH manages its own configuration
 * (API keys, models, workspace, etc.) through its built-in web UI and
 * credential management system.
 */

import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { DesktopConfig } from '../shared/types';
import { DEFAULT_PORT } from '../shared/constants';

const CONFIG_FILENAME = 'desktop-config.json';

/**
 * Get the unified app data directory: ~/.dsh-desktop
 * Used across all platforms (macOS, Windows, Linux) for consistency.
 */
function getAppDataDir(): string {
  const homeDir = process.env.HOME || process.env.USERPROFILE || app.getPath('home');
  return path.join(homeDir, '.dsh-desktop');
}

interface StoredConfig {
  port: number;
  autoStart: boolean;
  minimizeToTray: boolean;
  windowBounds?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export class ConfigStore {
  private configPath: string;
  private config: StoredConfig;

  constructor() {
    const appDataDir = getAppDataDir();
    this.configPath = path.join(appDataDir, CONFIG_FILENAME);
    this.config = this.load();
  }

  /**
   * Load config from disk, creating defaults if needed
   */
  private load(): StoredConfig {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        return JSON.parse(data);
      }
    } catch (err) {
      console.error('Failed to load config:', err);
    }

    // Return default config
    return {
      port: DEFAULT_PORT,
      autoStart: false,
      minimizeToTray: true,
    };
  }

  /**
   * Save config to disk
   */
  private save(): void {
    try {
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
    } catch (err) {
      console.error('Failed to save config:', err);
    }
  }

  /**
   * Get the Desktop config
   */
  getConfig(): DesktopConfig {
    return {
      port: this.config.port,
      autoStart: this.config.autoStart,
      minimizeToTray: this.config.minimizeToTray,
      windowBounds: this.config.windowBounds,
    };
  }

  /**
   * Update and persist config
   */
  updateConfig(updates: Partial<DesktopConfig>): void {
    if (updates.port !== undefined) {
      this.config.port = updates.port;
    }
    if (updates.autoStart !== undefined) {
      this.config.autoStart = updates.autoStart;
    }
    if (updates.minimizeToTray !== undefined) {
      this.config.minimizeToTray = updates.minimizeToTray;
    }
    if (updates.windowBounds !== undefined) {
      this.config.windowBounds = updates.windowBounds;
    }
    this.save();
  }

  /**
   * Save current window bounds
   */
  saveWindowBounds(bounds: { x: number; y: number; width: number; height: number }): void {
    this.config.windowBounds = bounds;
    this.save();
  }
}
