/**
 * Preload Script
 *
 * Runs in the renderer process before the page loads.
 * Exposes a safe, limited API to the web content via contextBridge.
 * This is the bridge between the main process and the web UI.
 */

import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/constants';

/**
 * Expose the dshDesktop API to the renderer process
 */
contextBridge.exposeInMainWorld('dshDesktop', {
  // ── Service Management ──
  getServiceStatus: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SERVICE_STATUS),
  restartService: () => ipcRenderer.invoke(IPC_CHANNELS.RESTART_SERVICE),
  stopService: () => ipcRenderer.invoke(IPC_CHANNELS.STOP_SERVICE),

  // Listen for service state changes
  onServiceStatusChange: (callback: (status: any) => void) => {
    const listener = (_event: any, status: any) => callback(status);
    ipcRenderer.on(IPC_CHANNELS.SERVICE_STATUS_CHANGED, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SERVICE_STATUS_CHANGED, listener);
  },

  // ── Configuration ──
  getConfig: () => ipcRenderer.invoke(IPC_CHANNELS.GET_CONFIG),
  saveConfig: (updates: any) => ipcRenderer.invoke(IPC_CHANNELS.SAVE_CONFIG, updates),
  getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.GET_VERSION),

  // ── Native Dialogs ──
  selectDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.SELECT_DIRECTORY),
  showItemInFolder: (filePath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SHOW_IN_FOLDER, filePath),

  // ── Notifications ──
  showNotification: (title: string, body: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SHOW_NOTIFICATION, title, body),

  // ── Logs ──
  getLogs: () => ipcRenderer.invoke(IPC_CHANNELS.GET_LOGS),
  clearLogs: () => ipcRenderer.invoke(IPC_CHANNELS.CLEAR_LOGS),

  // ── Platform Info ──
  platform: process.platform,
  arch: process.arch,
});
