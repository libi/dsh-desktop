# DSH Desktop

**Desktop client for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)** — double-click to launch your AI agent workspace.

No command line required. No Node.js installation needed. Just download, install, and go.

![Electron](https://img.shields.io/badge/Electron-32-47848F?logo=electron&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

## Features

- 🖱️ **One-Click Launch** — Double-click the app icon to start your AI agent workspace
- 🔄 **Auto-Update** — Automatically checks for and installs updates
- 📦 **Version Following** — Build system follows upstream DSH releases automatically
- 🖥️ **Cross-Platform** — macOS (Intel + Apple Silicon), Windows, and Linux
- 🎨 **Native UI** — System tray, native menus, and OS-native dialogs
- ⚙️ **DSH Manages Configuration** — API keys, models, and workspace settings are configured through DSH's built-in web UI

## Quick Start

### For Users

1. Download the installer for your platform from the [Releases](../../releases) page
2. Install and launch the application
3. The web interface will open automatically — configure your API key and settings there
4. Start using DeepSeek Harness!

### For Developers

```bash
# Clone this repository
git clone https://github.com/deepseek-ai/dsh-desktop.git
cd dsh-desktop

# Install dependencies
npm install

# Resolve DSH version (defaults to npm latest)
node scripts/resolve-dsh-version.js

# Bundle DSH dependencies
node scripts/bundle-dsh.js

# Build TypeScript
npm run build

# Run in development mode
npm run dev

# Package for distribution
npm run package
```

## Architecture

DSH Desktop is a **thin Electron wrapper** around the DSH backend. DSH manages its own configuration (API keys, models, workspace) through its built-in web UI. The Desktop wrapper only handles:

- Service lifecycle (start/stop/restart)
- Native OS integration (system tray, menus, window management)
- Desktop-specific preferences (port, minimize-to-tray, window position)

```
DSH Desktop
├── Electron Main Process
│   ├── DSH Service Manager    ← Forks DSH as child process
│   ├── Config Store           ← Desktop-only settings (port, window bounds)
│   ├── System Tray            ← Status indicator + quick actions
│   ├── Auto-Updater           ← electron-updater + GitHub Releases
│   └── IPC Handlers           ← Bridge to renderer process
│
├── Preload Script
│   └── Context Bridge         ← Safe API exposure to web UI
│
└── Renderer Process
    ├── Splash Screen          ← Loading animation
    └── DSH Web UI             ← Loaded from local HTTP server
                                 (DSH handles all configuration here)
```

## Version Management

The build system supports four strategies for selecting which DSH version to bundle:

| Strategy | Description | Example |
|----------|-------------|---------|
| `latest` | Follow npm `latest` dist-tag | Always gets newest stable release |
| `next` | Follow npm `next` dist-tag | Gets preview/canary releases |
| `pin` | Lock to specific npm version | `"dshVersion": "0.1.0-rc.6"` |
| `branch` | Build from GitHub source | `"branch": "main"` |

Configure in `build.config.json`:

```json
{
  "versionStrategy": "latest",
  "dshVersion": "0.1.0-rc.6",
  "branch": "main"
}
```

### CI/CD

GitHub Actions workflow supports:
- **Manual trigger** with version selection
- **Automatic builds** when upstream DSH publishes new releases
- **Scheduled checks** (daily) for upstream updates
- **Multi-platform builds** (macOS, Windows, Linux)

## Configuration

### Desktop Settings

Desktop-specific settings are stored in:
- **macOS**: `~/Library/Application Support/DeepSeek Harness/desktop-config.json`
- **Windows**: `%APPDATA%/DeepSeek Harness/desktop-config.json`
- **Linux**: `~/.config/DeepSeek Harness/desktop-config.json`

```json
{
  "port": 3080,
  "autoStart": false,
  "minimizeToTray": true,
  "windowBounds": { "x": 100, "y": 100, "width": 1400, "height": 900 }
}
```

### DSH Settings (API Keys, Models, Workspace)

DSH manages its own configuration through the web UI at `http://127.0.0.1:3080`. This includes:
- API keys (stored securely by DSH in `DSH_HOME`)
- Model selection
- Workspace directory
- All other agent settings

DSH's configuration is stored in:
- **macOS**: `~/Library/Application Support/DeepSeek Harness/dsh-home/`
- **Windows**: `%APPDATA%/DeepSeek Harness/dsh-home/`
- **Linux**: `~/.config/DeepSeek Harness/dsh-home/`

## Development

### Project Structure

```
dsh-desktop/
├── src/
│   ├── main/                  # Electron main process
│   │   ├── index.ts           # Entry point
│   │   ├── dsh-service.ts     # DSH backend manager
│   │   ├── config-store.ts    # Desktop settings persistence
│   │   ├── tray.ts            # System tray
│   │   ├── menu.ts            # Application menu
│   │   ├── auto-update.ts     # Update management
│   │   └── ipc-handlers.ts    # IPC bridge
│   ├── preload/
│   │   └── index.ts           # Context bridge
│   ├── renderer/
│   │   └── splash.html        # Loading screen
│   └── shared/
│       ├── types.ts           # TypeScript types
│       └── constants.ts       # Shared constants
├── resources/
│   └── icons/                  # App and tray icons
├── scripts/
│   ├── bundle-dsh.js          # DSH dependency bundler
│   └── resolve-dsh-version.js # Version resolver
├── build.config.json          # Build configuration
├── electron-builder.yml       # Packaging config
└── package.json
```

### Building

```bash
# Install dev dependencies
npm install

# Resolve + bundle DSH
npm run bundle-dsh

# Compile TypeScript
npm run build

# Package for current platform
npm run package
```

### Platform-Specific Builds

```bash
# macOS (requires Apple Developer account for signing)
npx electron-builder --mac

# Windows
npx electron-builder --win

# Linux
npx electron-builder --linux
```

## Security

- **Context Isolation**: Renderer process cannot access Node.js directly
- **Local Binding**: HTTP server binds to `127.0.0.1` only
- **Process Isolation**: DSH runs in a separate child process
- **Code Signing**: macOS Notarization + Windows Code Signing in CI
- **DSH Security**: API keys and credentials are managed securely by DSH itself

## License

MIT — see [LICENSE](LICENSE) for details.

## Related

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — The AI agent runtime
- [Electron](https://www.electronjs.org/) — Desktop app framework
- [electron-builder](https://www.electron.build/) — App packaging and distribution
