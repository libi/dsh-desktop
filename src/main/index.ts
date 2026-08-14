/**
 * DSH Desktop - Main Process Entry Point
 *
 * This is a thin Electron wrapper around the DSH backend.
 * DSH manages its own configuration (API keys, models, workspace, etc.)
 * through its built-in web UI at http://127.0.0.1:<port>.
 *
 * This wrapper handles:
 * 1. Application lifecycle
 * 2. Starting/stopping the DSH backend service
 * 3. Creating the main window that loads the DSH web UI
 * 4. Native OS integration (system tray, menus)
 * 5. Desktop-specific preferences (window position, minimize-to-tray)
 */

import { app, BrowserWindow, shell, dialog } from 'electron';
import * as path from 'path';
import { DSHService } from './dsh-service';
import { ConfigStore } from './config-store';
import { createTray, destroyTray } from './tray';
import { createMenu } from './menu';
import { setupAutoUpdate, destroyAutoUpdate } from './auto-update';
import { registerIpcHandlers } from './ipc-handlers';
import { APP_NAME, DEFAULT_PROFILE } from '../shared/constants';

// Disable sandbox immediately (required for packaged apps on macOS)
// This must be called before any BrowserWindow is created
app.commandLine.appendSwitch('no-sandbox');

let mainWindow: BrowserWindow | null = null;
let dshService: DSHService;
let configStore: ConfigStore;
let isQuitting = false;

/**
 * Create the main application window
 */
async function createWindow(): Promise<BrowserWindow> {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    title: APP_NAME,
    frame: false, // Remove all window chrome (close/minimize/maximize buttons)
    show: false, // Don't show until ready
    backgroundColor: '#1b1b1d', // Match DSH dark theme
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // Disable sandbox for packaged app
    },
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Minimize to tray on close (instead of quitting)
  mainWindow.on('close', (event) => {
    if (!isQuitting && configStore.getConfig().minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  // Open external links in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Handle navigation to external URLs
  mainWindow.webContents.on('will-navigate', (event, url) => {
    // Allow navigation within the DSH web UI (localhost)
    if (!url.startsWith('http://127.0.0.1') && !url.startsWith('file://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  return mainWindow;
}

/**
 * Show an error dialog
 */
function showError(title: string, message: string): void {
  dialog.showErrorBox(title, message);
}

/**
 * Initialize the application
 */
async function initialize(): Promise<void> {
  // Create config store (Desktop-specific settings only)
  configStore = new ConfigStore();

  // Get current config
  const config = configStore.getConfig();

  // Create DSH service
  dshService = new DSHService();

  // Create main window
  const window = await createWindow();

  // Show splash screen
  const splashPath = path.join(__dirname, '..', 'renderer', 'splash.html');
  await window.loadFile(splashPath);

  // Register IPC handlers
  registerIpcHandlers(dshService, configStore, window);

  // Set up system tray
  createTray(dshService, window, () => {
    isQuitting = true;
    app.quit();
  });

  // Set up menu
  createMenu(dshService, window, () => {
    // Open settings - DSH handles its own settings via web UI
    const status = dshService.getStatus();
    if (status.url) {
      shell.openExternal(status.url);
    }
  });

  // Set up auto-updater
  setupAutoUpdate(window);

  // Start DSH service
  try {
    await dshService.start({
      port: config.port,
      profile: DEFAULT_PROFILE,
    });

    // Service is ready, load the web UI
    const status = dshService.getStatus();
    const url = status.url || `http://127.0.0.1:${status.port}`;
    await window.loadURL(url);

  } catch (err) {
    const error = err as Error;
    console.error('Failed to start DSH service:', error);

    // Show error in the window
    showError(
      'Failed to Start Service',
      `The DSH service failed to start:\n\n${error.message}\n\nPlease check your configuration and try again.`
    );

    // Show error page with DSH design system
    const errorHtml = `
      <!DOCTYPE html>
      <html lang="zh-CN">
        <head>
          <meta charset="UTF-8">
          <style>
            :root {
              --dsw-static-neutral-bluish-50: rgb(235, 238, 242);
              --dsw-static-neutral-bluish-300: rgb(173, 178, 184);
              --dsw-static-neutral-bluish-400: rgb(151, 157, 166);
              --dsw-static-neutral-bluish-700: rgb(67, 69, 74);
              --dsw-static-neutral-bluish-800: rgb(44, 44, 46);
              --dsw-static-neutral-bluish-850: rgb(35, 35, 36);
              --dsw-static-neutral-bluish-950: rgb(15, 15, 17);
              --dsw-static-red-400: rgb(242, 90, 90);
              --dsw-static-deepseek-400: rgb(83, 141, 247);
              --dsw-alias-label-primary: var(--dsw-static-neutral-bluish-50);
              --dsw-alias-label-secondary: var(--dsw-static-neutral-bluish-300);
              --dsw-alias-label-tertiary: var(--dsw-static-neutral-bluish-400);
              --dsw-alias-bg-base: var(--dsw-static-neutral-bluish-950);
              --dsw-alias-bg-layer-2: var(--dsw-static-neutral-bluish-850);
              --dsw-font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            }

            * { margin: 0; padding: 0; box-sizing: border-box; }

            body {
              font-family: var(--dsw-font-family);
              -webkit-font-smoothing: antialiased;
              background: var(--dsw-alias-bg-base);
              color: var(--dsw-alias-label-primary);
              padding: 2rem;
              line-height: 1.6;
              user-select: text;
            }

            .container {
              max-width: 640px;
              margin: 0 auto;
            }

            .error-icon {
              font-size: 48px;
              margin-bottom: 1rem;
              opacity: 0.9;
            }

            h1 {
              font-size: 20px;
              font-weight: 500;
              margin-bottom: 0.5rem;
              color: var(--dsw-static-red-400);
            }

            .message {
              font-size: 14px;
              color: var(--dsw-alias-label-secondary);
              margin-bottom: 1.5rem;
            }

            .error-details {
              background: var(--dsw-alias-bg-layer-2);
              border: 1px solid rgba(255, 255, 255, 0.12);
              border-radius: 8px;
              padding: 1rem;
              margin-bottom: 1.5rem;
              overflow-x: auto;
            }

            pre {
              font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace;
              font-size: 13px;
              line-height: 1.5;
              white-space: pre-wrap;
              word-wrap: break-word;
              color: var(--dsw-alias-label-primary);
            }

            .actions {
              display: flex;
              gap: 0.75rem;
            }

            button {
              font-family: var(--dsw-font-family);
              font-size: 14px;
              font-weight: 500;
              padding: 0.625rem 1.25rem;
              border-radius: 8px;
              border: none;
              cursor: pointer;
              transition: all 0.2s;
            }

            button.primary {
              background: var(--dsw-static-deepseek-400);
              color: white;
            }

            button.primary:hover {
              background: rgb(103, 161, 255);
              transform: translateY(-1px);
            }

            button.secondary {
              background: transparent;
              color: var(--dsw-alias-label-primary);
              border: 1px solid rgba(255, 255, 255, 0.2);
            }

            button.secondary:hover {
              background: rgba(255, 255, 255, 0.05);
              border-color: rgba(255, 255, 255, 0.3);
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error-icon">⚠️</div>
            <h1>服务启动失败</h1>
            <p class="message">DSH 后端服务无法启动，请检查以下信息：</p>
            <div class="error-details">
              <pre>${error.message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
            </div>
            <div class="actions">
              <button class="primary" onclick="location.reload()">重试</button>
              <button class="secondary" onclick="navigator.clipboard.writeText(\`${error.message.replace(/`/g, '\\`')}\`).then(() => alert('错误信息已复制到剪贴板'))">复制错误信息</button>
            </div>
          </div>
        </body>
      </html>
    `;
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(errorHtml)}`);
  }
}

// ── App Lifecycle ──

app.whenReady().then(async () => {
  try {
    await initialize();
  } catch (err) {
    console.error('Initialization failed:', err);
    showError('Initialization Error', (err as Error).message);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  // On macOS, keep the app running in the dock
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On macOS, re-show the window when dock icon is clicked
  if (mainWindow) {
    mainWindow.show();
  }
});

app.on('before-quit', async () => {
  if (!isQuitting) {
    isQuitting = true;
  }

  // Stop the DSH service gracefully
  if (dshService) {
    try {
      await dshService.stop();
    } catch (err) {
      console.error('Error stopping DSH service:', err);
    }
  }

  // Clean up
  destroyTray();
  destroyAutoUpdate();
});

// Handle uncaught errors
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  showError('Unexpected Error', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
