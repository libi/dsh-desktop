/**
 * Shared type definitions for DSH Desktop
 *
 * DSH Desktop is a thin Electron wrapper around the DSH backend.
 * DSH manages its own configuration (API keys, models, workspace, etc.)
 * through its built-in web UI. The Desktop wrapper only handles:
 * - Service lifecycle (start/stop/restart)
 * - Native OS integration (tray, menus, window management)
 * - Desktop-specific preferences (port, minimize-to-tray, window bounds)
 */

export interface DSHServiceConfig {
  port: number;
  profile: string;
}

export type ServiceState = 'stopped' | 'starting' | 'running' | 'error';

export interface ServiceStatus {
  state: ServiceState;
  port?: number;
  url?: string;
  error?: string;
  startTime?: number;
}

/**
 * Desktop-only configuration.
 * DSH-specific settings (API keys, models, workspace) are managed by DSH itself.
 */
export interface DesktopConfig {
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

export interface BuildMeta {
  dshVersion: string;
  dshSource: 'npm' | 'git';
  dshBranch?: string;
  dshCommit?: string;
  buildTime: string;
}

export interface VersionInfo {
  desktopVersion: string;
  dshVersion: string;
  platform: string;
  arch: string;
  buildTime: string;
}

export interface DSHVersionResolution {
  version: string;
  source: 'npm' | 'git';
  distTag?: string;
  branch?: string;
  commit?: string;
}

export interface UpdateInfo {
  current: string;
  latest: string;
  hasUpdate: boolean;
}
