/**
 * Native Menu Bar
 *
 * Creates the application menu bar with standard items
 * (File, Edit, View, Window, Help) plus DSH-specific actions.
 */

import { Menu, BrowserWindow, app, shell } from 'electron';
import { DSHService } from './dsh-service';
import { APP_NAME } from '../shared/constants';

/**
 * Create and set the application menu
 */
export function createMenu(
  service: DSHService,
  _mainWindow: BrowserWindow | null,
  onOpenSettings: () => void,
): void {
  const isMac = process.platform === 'darwin';

  const template: Electron.MenuItemConstructorOptions[] = [
    // macOS app menu
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' as const },
        { type: 'separator' as const },
        {
          label: 'Settings...',
          accelerator: 'CmdOrCtrl+,',
          click: onOpenSettings,
        },
        { type: 'separator' as const },
        { role: 'services' as const },
        { type: 'separator' as const },
        { role: 'hide' as const },
        { role: 'hideOthers' as const },
        { role: 'unhide' as const },
        { type: 'separator' as const },
        { role: 'quit' as const },
      ],
    }] : []),

    // File menu
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Workspace',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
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
          accelerator: 'CmdOrCtrl+Shift+R',
          click: async () => {
            try {
              await service.restart();
            } catch (err) {
              console.error('Failed to restart service:', err);
            }
          },
        },
        { type: 'separator' },
        ...(isMac ? [] : [
          {
            label: 'Settings...',
            accelerator: 'CmdOrCtrl+,',
            click: onOpenSettings,
          },
          { type: 'separator' as const },
          { role: 'quit' as const },
        ]),
      ],
    },

    // Edit menu
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac ? [
          { role: 'pasteAndMatchStyle' as const },
          { role: 'delete' as const },
          { role: 'selectAll' as const },
          { type: 'separator' as const },
          {
            label: 'Speech',
            submenu: [
              { role: 'startSpeaking' as const },
              { role: 'stopSpeaking' as const },
            ],
          },
        ] : [
          { role: 'delete' as const },
          { type: 'separator' as const },
          { role: 'selectAll' as const },
        ]),
      ],
    },

    // View menu
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },

    // Window menu
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [
          { type: 'separator' as const },
          { role: 'front' as const },
          { type: 'separator' as const },
          { role: 'window' as const },
        ] : [
          { role: 'close' as const },
        ]),
      ],
    },

    // Help menu
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: () => {
            shell.openExternal('https://github.com/deepseek-ai/deepseek-harness');
          },
        },
        {
          label: 'Report Issue',
          click: () => {
            shell.openExternal('https://github.com/deepseek-ai/deepseek-harness/issues');
          },
        },
        { type: 'separator' },
        {
          label: `About ${APP_NAME}`,
          click: () => {
            const status = service.getStatus();
            const info = [
              `${APP_NAME}`,
              ``,
              `Service Status: ${status.state}`,
              `Port: ${status.port || 'N/A'}`,
              ``,
              `Platform: ${process.platform} ${process.arch}`,
              `Electron: ${process.versions.electron}`,
              `Node.js: ${process.versions.node}`,
            ].join('\n');

            // Use a simple dialog
            const { dialog } = require('electron');
            dialog.showMessageBox({
              type: 'info',
              title: `About ${APP_NAME}`,
              message: info,
              buttons: ['OK'],
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}
