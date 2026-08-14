/**
 * Auto Update Module
 *
 * Uses electron-updater to check for, download, and install
 * application updates from GitHub Releases.
 */

import { autoUpdater, UpdateInfo } from 'electron-updater';
import { dialog, BrowserWindow, app } from 'electron';
import { UPDATE_CHECK_INTERVAL } from '../shared/constants';

let mainWindow: BrowserWindow | null = null;
let updateCheckTimer: NodeJS.Timeout | null = null;

/**
 * Set up the auto-update system
 */
export function setupAutoUpdate(window: BrowserWindow | null): void {
  mainWindow = window;

  // Configure auto-updater
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  // Set up event handlers
  autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...');
  });

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    console.log(`Update available: v${info.version}`);
    promptUserForUpdate(info);
  });

  autoUpdater.on('update-not-available', () => {
    console.log('No updates available');
  });

  autoUpdater.on('error', (err) => {
    console.error('Auto-update error:', err);
  });

  autoUpdater.on('download-progress', (progress) => {
    console.log(`Download progress: ${Math.round(progress.percent)}%`);
  });

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    console.log(`Update downloaded: v${info.version}`);
    promptUserToInstall(info);
  });

  // Check for updates on startup (after a delay to not slow down launch)
  setTimeout(() => {
    checkForUpdates();
  }, 10_000);

  // Set up periodic checks
  updateCheckTimer = setInterval(() => {
    checkForUpdates();
  }, UPDATE_CHECK_INTERVAL);
}

/**
 * Check for updates
 */
export async function checkForUpdates(): Promise<void> {
  try {
    // Don't check for updates in development
    if (!app.isPackaged) {
      console.log('Skipping update check in development mode');
      return;
    }

    await autoUpdater.checkForUpdates();
  } catch (err) {
    console.error('Failed to check for updates:', err);
  }
}

/**
 * Prompt user when an update is available
 */
async function promptUserForUpdate(info: UpdateInfo): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Available',
    message: `DeepSeek Harness v${info.version} is available`,
    detail: 'Would you like to download and install it now?',
    buttons: ['Download Now', 'Later'],
    defaultId: 0,
    cancelId: 1,
  });

  if (response === 0) {
    autoUpdater.downloadUpdate();
  }
}

/**
 * Prompt user to install a downloaded update
 */
async function promptUserToInstall(info: UpdateInfo): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Ready',
    message: `DeepSeek Harness v${info.version} has been downloaded`,
    detail: 'The application will restart to install the update.',
    buttons: ['Restart Now', 'Later'],
    defaultId: 0,
    cancelId: 1,
  });

  if (response === 0) {
    autoUpdater.quitAndInstall();
  }
}

/**
 * Clean up auto-update resources
 */
export function destroyAutoUpdate(): void {
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
}
