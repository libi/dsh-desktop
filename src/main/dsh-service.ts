/**
 * DSH Service Manager
 *
 * Manages the DSH backend service lifecycle as a child process.
 * The DSH backend runs in an isolated fork for:
 *   1. Process isolation — DSH crashes don't affect the Electron main process
 *   2. Resource management — clean restarts without restarting the GUI
 *   3. Log isolation — backend output can be independently collected
 */

import { spawn, ChildProcess } from 'child_process';
import { app } from 'electron';
import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import * as net from 'net';
import * as http from 'http';
import {
  DSHServiceConfig,
  ServiceState,
  ServiceStatus,
} from '../shared/types';
import {
  SERVICE_STARTUP_TIMEOUT,
  SERVICE_SHUTDOWN_TIMEOUT,
  HEALTH_CHECK_INTERVAL,
} from '../shared/constants';

export class DSHService extends EventEmitter {
  private process: ChildProcess | null = null;
  private state: ServiceState = 'stopped';
  private config: DSHServiceConfig | null = null;
  private actualPort: number | null = null;
  private logs: string[] = [];
  private errorLogs: string[] = [];
  private readonly MAX_LOG_LINES = 5000;

  /**
   * Get the current service status
   */
  getStatus(): ServiceStatus {
    return {
      state: this.state,
      port: this.actualPort || this.config?.port,
      url: this.actualPort ? `http://127.0.0.1:${this.actualPort}` : undefined,
      startTime: this.state === 'running' ? Date.now() : undefined,
    };
  }

  /**
   * Get collected logs
   */
  getLogs(): { stdout: string[]; stderr: string[] } {
    return {
      stdout: [...this.logs],
      stderr: [...this.errorLogs],
    };
  }

  /**
   * Clear collected logs
   */
  clearLogs(): void {
    this.logs = [];
    this.errorLogs = [];
  }

  /**
   * Find an available port starting from the preferred port
   */
  private async findAvailablePort(preferred: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = net.createServer();
      server.unref();
      server.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') {
          // Port is in use, try the next one
          resolve(this.findAvailablePort(preferred + 1));
        } else {
          reject(err);
        }
      });
      server.listen(preferred, '127.0.0.1', () => {
        const port = (server.address() as net.AddressInfo).port;
        server.close(() => resolve(port));
      });
    });
  }

  /**
   * Get the path to the DSH binary
   */
  private getDSHBinPath(): string {
    const appPath = app.getAppPath();
    
    // For packaged apps, unpacked files are in app.asar.unpacked
    const basePath = appPath.includes('app.asar') 
      ? appPath.replace('app.asar', 'app.asar.unpacked')
      : appPath;
    
    const dshBin = path.join(basePath, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js');
    this.appendLog('info', `Looking for DSH binary at: ${dshBin}`);
    return dshBin;
  }

  /**
   * Verify package-owned files before spawning the backend. This produces a
   * useful packaging error immediately instead of a later module-resolution
   * or HTTP 404 failure.
   */
  private verifyRuntimeResources(dshBin: string, nodeModulesPath: string): void {
    const requiredFiles = [
      ['DSH entry point', dshBin],
      [
        'DSH web application manifest',
        path.join(nodeModulesPath, '@deepseek-ai', 'dsh-web-app', 'package.json'),
      ],
      [
        'DSH web frontend',
        path.join(nodeModulesPath, '@deepseek-ai', 'dsh-web-frontend', 'dist', 'index.html'),
      ],
      [
        'DSH built-in skill',
        path.join(
          nodeModulesPath,
          '@deepseek-ai',
          'dsh-skill-badge',
          'assets',
          'dsh-badge.md',
        ),
      ],
    ] as const;

    // Every path must exist in both development and packaged layouts.
    const missing = requiredFiles.filter(([, file]) => !fs.existsSync(file));
    if (missing.length > 0) {
      const details = missing.map(([label, file]) => `- ${label}: ${file}`).join('\n');
      throw new Error(`Packaged DSH resources are missing:\n${details}`);
    }
  }

  /**
   * Get DSH_HOME directory for storing profiles and config.
   * Uses ~/.dsh-desktop across all platforms for consistency.
   */
  private getDSHHome(): string {
    const homeDir = process.env.HOME || process.env.USERPROFILE || app.getPath('home');
    const dshHome = path.join(homeDir, '.dsh-desktop');
    
    try {
      fs.mkdirSync(dshHome, { recursive: true });
      this.appendLog('info', `Using DSH_HOME: ${dshHome}`);
      return dshHome;
    } catch (err) {
      this.appendLog('error', `Failed to create DSH_HOME at ${dshHome}: ${err}`);
      throw err;
    }
  }

  /**
   * Parse DSH output to extract the actual port from the URL line
   * DSH prints: "dsh web: http://127.0.0.1:XXXX"
   */
  private parsePortFromOutput(text: string): number | null {
    const match = text.match(/dsh web: http:\/\/127\.0\.0\.1:(\d+)/);
    if (match && match[1]) {
      return parseInt(match[1], 10);
    }
    return null;
  }

  /**
   * Start the DSH backend service
   */
  async start(config: DSHServiceConfig): Promise<void> {
    if (this.state === 'running' || this.state === 'starting') {
      throw new Error('DSH service is already running or starting');
    }

    this.state = 'starting';
    this.emit('state-change', this.state);

    try {
      // Find available port if preferred is in use
      const preferredPort = await this.findAvailablePort(config.port);
      this.config = { ...config, port: preferredPort };

      const dshBin = this.getDSHBinPath();
      const dshHome = this.getDSHHome();

      // dshBin = <app>/node_modules/@deepseek-ai/dsh/lib/bin.js
      // Keep <app>/node_modules authoritative for profiles and ESM imports.
      const dshNodeModules = path.resolve(dshBin, '..', '..', '..', '..');
      this.verifyRuntimeResources(dshBin, dshNodeModules);
      const existingNodePath = process.env.NODE_PATH || '';
      const fullNodePath = existingNodePath ? `${dshNodeModules}${path.delimiter}${existingNodePath}` : dshNodeModules;
      
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        DSH_HOME: dshHome,
        NODE_PATH: fullNodePath,
        NODE_ENV: 'production',
        // Reuse Electron's bundled Node runtime. This keeps the desktop app
        // self-contained and matches the ABI used to rebuild native addons.
        ELECTRON_RUN_AS_NODE: '1',
      };

      this.appendLog('info', `Starting DSH service (preferred port: ${preferredPort})...`);
      this.appendLog('info', `DSH bin: ${dshBin}`);
      this.appendLog('info', `DSH home: ${dshHome}`);

      // Use spawn instead of fork to have more control
      // Pass --port 0 to let DSH/OS pick an available port
      const nodePath = process.execPath;
      const spawnArgs = [
        '--expose-internals', // Required by @deepseek-ai/cordis-plugin-hmr
        dshBin,
        'web',
        '--port', '0', // Let OS assign a free port
      ];
      this.appendLog('info', `Using bundled Node runtime: ${nodePath}`);
      this.process = spawn(nodePath, spawnArgs, {
        env,
        cwd: app.getPath('home'),
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      // Set up log collection and port detection
      let detectedPort: number | null = null;

      if (this.process.stdout) {
        this.process.stdout.on('data', (data: Buffer) => {
          const text = data.toString();
          this.appendLog('stdout', text);

          // Try to detect the actual port from DSH output
          if (!detectedPort) {
            const port = this.parsePortFromOutput(text);
            if (port) {
              detectedPort = port;
              this.actualPort = port;
              this.appendLog('info', `Detected DSH running on port ${port}`);
            }
          }
        });
      }

      if (this.process.stderr) {
        this.process.stderr.on('data', (data: Buffer) => {
          const text = data.toString();
          this.appendLog('stderr', text);
        });
      }

      // Handle process exit
      this.process.on('exit', (code, signal) => {
        console.error(`[DSH Service] Process exited immediately! code=${code}, signal=${signal}`);
        console.error(`[DSH Service] Spawn args:`, spawnArgs);
        console.error(`[DSH Service] CWD:`, app.getPath('home'));
        console.error(`[DSH Service] Node path:`, nodePath);
        console.error(`[DSH Service] Collected stdout:`, this.logs.slice(-20).join('\n'));
        console.error(`[DSH Service] Collected stderr:`, this.errorLogs.slice(-20).join('\n'));
        
        this.appendLog('info', `DSH process exited (code: ${code}, signal: ${signal})`);
        this.appendLog('info', `Process spawn args: ${JSON.stringify(spawnArgs)}`);
        this.appendLog('info', `Process spawn cwd: ${app.getPath('home')}`);
        this.state = 'stopped';
        this.emit('state-change', this.state);
      });

      this.process.on('error', (err) => {
        this.appendLog('error', `DSH process error: ${err.message}`);
        this.appendLog('error', `Error stack: ${err.stack}`);
        this.state = 'error';
        this.emit('state-change', this.state);
        this.emit('error', err);
      });

      // Also log when process actually starts
      this.process.on('spawn', () => {
        this.appendLog('info', 'DSH process spawned successfully');
      });

      // Wait for service to be ready
      await this.waitForReady(SERVICE_STARTUP_TIMEOUT);

      if (!this.actualPort) {
        throw new Error('Failed to detect DSH port from output');
      }

      this.state = 'running';
      this.emit('state-change', this.state);
      this.emit('ready', { port: this.actualPort });

      this.appendLog('info', `DSH service is ready on http://127.0.0.1:${this.actualPort}`);

    } catch (err) {
      this.state = 'error';
      this.emit('state-change', this.state);
      this.emit('error', err);
      
      // Include recent logs in error for debugging
      const error = err as Error;
      const recentLogs = this.logs.slice(-10).join('\n');
      const recentErrors = this.errorLogs.slice(-5).join('\n');
      error.message += `\n\nRecent stdout:\n${recentLogs}\n\nRecent stderr:\n${recentErrors}`;
      
      throw error;
    }
  }

  /**
   * Wait for the DSH service to become ready
   */
  private async waitForReady(timeoutMs: number): Promise<void> {
    const start = Date.now();

    while (Date.now() - start < timeoutMs) {
      // Check if process has exited
      if (this.state === 'stopped' || this.state === 'error') {
        throw new Error(`DSH process exited unexpectedly during startup`);
      }

      // If we detected the port, try to connect
      if (this.actualPort) {
        try {
          await this.checkPort(this.actualPort);
          return; // Service is ready
        } catch {
          // Service not ready yet
        }
      }

      await new Promise(resolve => setTimeout(resolve, HEALTH_CHECK_INTERVAL));
    }

    throw new Error(`DSH service failed to start within ${timeoutMs / 1000} seconds`);
  }

  /**
   * Check if a port is accepting connections
   */
  private checkPort(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
        // Any response means the server is up (even 404 or 500)
        res.resume(); // Consume response data to free up memory
        resolve();
      });

      req.on('error', reject);
      req.setTimeout(2000, () => {
        req.destroy();
        reject(new Error('Timeout'));
      });
    });
  }

  /**
   * Stop the DSH service gracefully
   */
  async stop(): Promise<void> {
    if (!this.process || this.state === 'stopped') {
      return;
    }

    this.appendLog('info', 'Stopping DSH service...');

    return new Promise<void>((resolve) => {
      if (!this.process) {
        resolve();
        return;
      }

      const proc = this.process;

      // Set up exit handler
      const onExit = () => {
        this.state = 'stopped';
        this.process = null;
        this.actualPort = null;
        this.emit('state-change', this.state);
        resolve();
      };

      proc.once('exit', onExit);

      // Send SIGTERM for graceful shutdown
      proc.kill('SIGTERM');

      // Force kill after timeout
      setTimeout(() => {
        if (proc && !proc.killed) {
          this.appendLog('warn', 'DSH process did not exit gracefully, forcing kill...');
          proc.kill('SIGKILL');
        }
      }, SERVICE_SHUTDOWN_TIMEOUT);
    });
  }

  /**
   * Restart the DSH service
   */
  async restart(config?: Partial<DSHServiceConfig>): Promise<void> {
    const currentConfig = this.config;
    if (!currentConfig) {
      throw new Error('Cannot restart: no previous configuration');
    }

    await this.stop();

    const newConfig: DSHServiceConfig = {
      ...currentConfig,
      ...config,
    };

    await this.start(newConfig);
  }

  /**
   * Append a log entry
   */
  private appendLog(level: string, message: string): void {
    const timestamp = new Date().toISOString();
    const entry = `[${timestamp}] [${level.toUpperCase()}] ${message}`;

    if (level === 'stderr' || level === 'error') {
      this.errorLogs.push(entry);
      if (this.errorLogs.length > this.MAX_LOG_LINES) {
        this.errorLogs.shift();
      }
    } else {
      this.logs.push(entry);
      if (this.logs.length > this.MAX_LOG_LINES) {
        this.logs.shift();
      }
    }

    this.emit('log', { level, message, timestamp });
  }
}
