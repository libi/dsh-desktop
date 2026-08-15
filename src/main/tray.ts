/**
 * System Tray Module
 *
 * Creates a system tray icon with status indicator and quick actions.
 * The app minimizes to tray when the main window is closed.
 */

import { app, Tray, Menu, nativeImage, BrowserWindow, shell } from 'electron';
import * as path from 'path';
import { DSHService } from './dsh-service';
import { APP_NAME } from '../shared/constants';

let tray: Tray | null = null;

/**
 * Get the tray icon path based on the current state
 */
function getTrayIconPath(state: 'running' | 'error' | 'stopped'): string {
  const iconName = state === 'running' ? 'tray-green' :
                   state === 'error' ? 'tray-red' : 'tray-gray';

  // Try platform-specific icons first, fall back to generic
  const platform = process.platform;
  const resourcesPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icons')
    : path.join(__dirname, '..', '..', 'resources', 'icons');

  if (platform === 'darwin') {
    // macOS uses template icons (monochrome)
    return path.join(resourcesPath, `${iconName}-template.png`);
  }

  return path.join(resourcesPath, `${iconName}.png`);
}

/**
 * Create a fallback icon if the resource file doesn't exist
 */
function getTrayIcon(state: 'running' | 'error' | 'stopped'): Electron.NativeImage {
  const iconPath = getTrayIconPath(state);

  try {
    const icon = nativeImage.createFromPath(iconPath);
    if (!icon.isEmpty()) {
      return icon;
    }
  } catch {
    // Icon file not found
  }

  // Use a simple 1x1 pixel PNG as absolute fallback
  return nativeImage.createEmpty();
}

/**
 * Build the context menu for the tray
 */
function buildContextMenu(
  service: DSHService,
  mainWindow: BrowserWindow | null,
  onQuit: () => void,
): Menu {
  const status = service.getStatus();
  const stateLabel = status.state === 'running' ? '✅ Running' :
                     status.state === 'starting' ? '⏳ Starting...' :
                     status.state === 'error' ? '❌ Error' : '⏹ Stopped';

  return Menu.buildFromTemplate([
    {
      label: `${APP_NAME}`,
      enabled: false,
    },
    {
      label: `Status: ${stateLabel}`,
      enabled: false,
    },
    { type: 'separator' },
    {
      label: 'Show Window',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: 'Open Workspace',
      click: () => {
        const status = service.getStatus();
        if (status.url) {
          shell.openExternal(status.url);
        } else if (status.port) {
          shell.openExternal(`http://127.0.0.1:${status.port}`);
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Restart Service',
      click: async () => {
        try {
          await service.restart();
        } catch (err) {
          console.error('Failed to restart service:', err);
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        onQuit();
      },
    },
  ]);
}

/**
 * Create and configure the system tray
 */
export function createTray(
  service: DSHService,
  mainWindow: BrowserWindow | null,
  onQuit: () => void,
): Tray {
  if (tray) {
    tray.destroy();
  }

  const status = service.getStatus();
  const iconState: 'running' | 'error' | 'stopped' =
    status.state === 'running' ? 'running' :
    status.state === 'error' ? 'error' : 'stopped';

  tray = new Tray(getTrayIcon(iconState));
  tray.setToolTip(`${APP_NAME} - ${status.state}`);
  tray.setContextMenu(buildContextMenu(service, mainWindow, onQuit));

  // Double-click to show window (Windows/Linux)
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Update tray when service state changes
  service.on('state-change', (state: string) => {
    if (!tray) return;

    const iconState: 'running' | 'error' | 'stopped' =
      state === 'running' ? 'running' :
      state === 'error' ? 'error' : 'stopped';

    tray.setImage(getTrayIcon(iconState));
    tray.setToolTip(`${APP_NAME} - ${state}`);
    tray.setContextMenu(buildContextMenu(service, mainWindow, onQuit));
  });

  return tray;
}

/**
 * Destroy the tray icon
 */
export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}
