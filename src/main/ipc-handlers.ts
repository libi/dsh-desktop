/**
 * IPC Handlers
 *
 * Registers all IPC (Inter-Process Communication) handlers between
 * the main process and the renderer process (preload bridge).
 * 
 * Note: DSH manages its own configuration (API keys, models, workspace)
 * through its web UI. These handlers only expose Desktop-specific functionality.
 */

import { ipcMain, dialog, shell, app, BrowserWindow, Notification } from 'electron';
import { DSHService } from './dsh-service';
import { ConfigStore } from './config-store';
import { IPC_CHANNELS } from '../shared/constants';
import { DesktopConfig } from '../shared/types';

/**
 * Register all IPC handlers
 */
export function registerIpcHandlers(
  service: DSHService,
  configStore: ConfigStore,
  mainWindow: BrowserWindow | null,
): void {
  // ── Service Management ──

  ipcMain.handle(IPC_CHANNELS.GET_SERVICE_STATUS, () => {
    return service.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.RESTART_SERVICE, async () => {
    try {
      await service.restart();
      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.STOP_SERVICE, async () => {
    try {
      await service.stop();
      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  });

  // Forward service state changes to renderer
  service.on('state-change', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.SERVICE_STATUS_CHANGED, service.getStatus());
    }
  });

  // ── Configuration ──

  ipcMain.handle(IPC_CHANNELS.GET_CONFIG, () => {
    return configStore.getConfig();
  });

  ipcMain.handle(IPC_CHANNELS.SAVE_CONFIG, (_event, updates: Partial<DesktopConfig>) => {
    configStore.updateConfig(updates);
    return { success: true };
  });

  ipcMain.handle(IPC_CHANNELS.GET_VERSION, () => {
    return {
      desktopVersion: app.getVersion(),
      electron: process.versions.electron,
      node: process.versions.node,
      platform: process.platform,
      arch: process.arch,
    };
  });

  // ── Native Dialogs ──

  ipcMain.handle(IPC_CHANNELS.SELECT_DIRECTORY, async () => {
    if (!mainWindow) return null;

    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Select Workspace Directory',
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle(IPC_CHANNELS.SHOW_IN_FOLDER, (_event, filePath: string) => {
    shell.showItemInFolder(filePath);
  });

  // ── Notifications ──

  ipcMain.handle(IPC_CHANNELS.SHOW_NOTIFICATION, (_event, title: string, body: string) => {
    if (Notification.isSupported()) {
      const notification = new Notification({
        title,
        body,
        icon: undefined, // Use default app icon
      });
      notification.show();
    }
  });

  // ── Logs ──

  ipcMain.handle(IPC_CHANNELS.GET_LOGS, () => {
    return service.getLogs();
  });

  ipcMain.handle(IPC_CHANNELS.CLEAR_LOGS, () => {
    service.clearLogs();
    return { success: true };
  });
}
