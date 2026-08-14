/**
 * Shared constants for DSH Desktop
 */

export const APP_NAME = 'DeepSeek Harness';
export const APP_ID = 'com.deepseek-ai.dsh-desktop';

export const DEFAULT_PORT = 3080;
export const DEFAULT_PROFILE = 'web';
export const DEFAULT_MODEL = 'deepseek-chat';

export const SERVICE_STARTUP_TIMEOUT = 90000; // 90 seconds (DSH is heavy with 190+ packages)
export const SERVICE_SHUTDOWN_TIMEOUT = 5000; // 5 seconds
export const HEALTH_CHECK_INTERVAL = 1000; // 1 second

export const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000; // 1 hour

export const DSH_PACKAGE_NAME = '@deepseek-ai/dsh';
export const DSH_WEB_APP_PACKAGE = '@deepseek-ai/dsh-web-app';

export const IPC_CHANNELS = {
  // Service management
  GET_SERVICE_STATUS: 'get-service-status',
  RESTART_SERVICE: 'restart-service',
  STOP_SERVICE: 'stop-service',
  SERVICE_STATUS_CHANGED: 'service-status-changed',

  // Configuration
  GET_CONFIG: 'get-config',
  SAVE_CONFIG: 'save-config',
  GET_VERSION: 'get-version',

  // Native dialogs
  SELECT_DIRECTORY: 'select-directory',
  SHOW_IN_FOLDER: 'show-in-folder',

  // Notifications
  SHOW_NOTIFICATION: 'show-notification',

  // Logs
  GET_LOGS: 'get-logs',
  CLEAR_LOGS: 'clear-logs',
} as const;
