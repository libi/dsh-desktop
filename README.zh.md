# DSH 桌面客户端

**[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的桌面客户端** — 双击即可启动您的 AI 智能体工作区。

无需命令行，无需安装 Node.js。下载、安装、开始使用。

![Electron](https://img.shields.io/badge/Electron-32-47848F?logo=electron&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

[English](README.md) | 中文

## ✨ 特性

- 🖱️ **一键启动** — 双击应用图标即可启动 AI 智能体工作区
- 🔄 **自动更新** — 自动检查并安装更新
- 📦 **版本跟随** — 构建系统自动跟随上游 DSH 发布
- 🖥️ **跨平台** — 支持 macOS（Intel + Apple Silicon）、Windows 和 Linux
- 🎨 **原生 UI** — 系统托盘、原生菜单和操作系统原生对话框
- ⚙️ **DSH 自行管理配置** — API Key、模型和工作目录等设置通过 DSH 内置的 Web UI 完成

## 🚀 快速开始

### 普通用户

1. 从 [Releases](../../releases) 页面下载适合您平台的安装包
2. 安装并启动应用
3. Web 界面会自动打开 — 在其中配置您的 API Key 和设置
4. 开始使用 DeepSeek Harness！

### 开发者

```bash
# 克隆本仓库
git clone https://github.com/deepseek-ai/dsh-desktop.git
cd dsh-desktop

# 安装依赖
npm install

# 解析 DSH 版本（默认使用 npm 最新版）
node scripts/resolve-dsh-version.js

# 打包 DSH 依赖
node scripts/bundle-dsh.js

# 编译 TypeScript
npm run build

# 开发模式运行
npm run dev

# 打包分发
npm run package
```

## 🏗️ 架构设计

DSH Desktop 是 DSH 后端的**轻量级 Electron 包装器**。DSH 自行管理其配置（API Key、模型、工作目录）通过内置的 Web UI。Desktop 包装器仅处理：

- 服务生命周期（启动/停止/重启）
- 原生操作系统集成（系统托盘、菜单、窗口管理）
- Desktop 特有的偏好设置（端口、最小化到托盘、窗口位置）

```
DSH Desktop
├── Electron 主进程
│   ├── DSH 服务管理器       ← 以子进程方式运行 DSH
│   ├── 配置存储             ← 仅 Desktop 设置（端口、窗口位置）
│   ├── 系统托盘             ← 状态指示器 + 快捷操作
│   ├── 自动更新器           ← electron-updater + GitHub Releases
│   └── IPC 处理器           ← 与渲染进程的桥接
│
├── Preload 脚本
│   └── 上下文桥接           ← 向 Web UI 安全暴露 API
│
└── 渲染进程
    ├── 启动画面             ← 加载动画
    └── DSH Web UI           ← 从本地 HTTP 服务器加载
                               (DSH 在此处理所有配置)
```

## 📋 版本管理

构建系统支持四种策略来选择要打包的 DSH 版本：

| 策略 | 说明 | 示例 |
|------|------|------|
| `latest` | 跟随 npm `latest` dist-tag | 始终获取最新稳定版 |
| `next` | 跟随 npm `next` dist-tag | 获取预览版/金丝雀版 |
| `pin` | 锁定到指定 npm 版本 | `"dshVersion": "0.1.0-rc.6"` |
| `branch` | 从 GitHub 源码构建 | `"branch": "main"` |

在 `build.config.json` 中配置：

```json
{
  "versionStrategy": "latest",
  "dshVersion": "0.1.0-rc.6",
  "branch": "main"
}
```

### CI/CD

GitHub Actions 工作流支持：
- **手动触发** — 可选择版本
- **自动构建** — 上游 DSH 发布新版本时自动触发
- **定时检查** — 每天检查上游更新
- **多平台构建** — macOS、Windows、Linux

## ⚙️ 配置

### Desktop 设置

Desktop 特有的设置存储在：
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

### DSH 设置（API Key、模型、工作目录）

DSH 通过 `http://127.0.0.1:3080` 的 Web UI 自行管理配置，包括：
- API Key（由 DSH 安全存储在 `DSH_HOME` 中）
- 模型选择
- 工作目录
- 所有其他 Agent 设置

DSH 的配置存储在：
- **macOS**: `~/Library/Application Support/DeepSeek Harness/dsh-home/`
- **Windows**: `%APPDATA%/DeepSeek Harness/dsh-home/`
- **Linux**: `~/.config/DeepSeek Harness/dsh-home/`

## 🛠️ 开发

### 项目结构

```
dsh-desktop/
├── src/
│   ├── main/                  # Electron 主进程
│   │   ├── index.ts           # 入口点
│   │   ├── dsh-service.ts     # DSH 后端管理器
│   │   ├── config-store.ts    # Desktop 配置持久化
│   │   ├── tray.ts            # 系统托盘
│   │   ├── menu.ts            # 应用菜单
│   │   ├── auto-update.ts     # 更新管理
│   │   └── ipc-handlers.ts    # IPC 桥接
│   ├── preload/
│   │   └── index.ts           # 上下文桥接
│   ├── renderer/
│   │   └── splash.html        # 加载画面
│   └── shared/
│       ├── types.ts           # TypeScript 类型
│       └── constants.ts       # 共享常量
├── resources/
│   └── icons/                  # 应用和托盘图标
├── scripts/
│   ├── bundle-dsh.js          # DSH 依赖打包器
│   └── resolve-dsh-version.js # 版本解析器
├── build.config.json          # 构建配置
├── electron-builder.yml       # 打包配置
└── package.json
```

### 构建

```bash
# 安装开发依赖
npm install

# 解析 + 打包 DSH
npm run bundle-dsh

# 编译 TypeScript
npm run build

# 为当前平台打包
npm run package
```

### 平台特定构建

```bash
# macOS（需要 Apple 开发者账号进行签名）
npx electron-builder --mac

# Windows
npx electron-builder --win

# Linux
npx electron-builder --linux
```

## 🔐 安全特性

- **上下文隔离**: 渲染进程无法直接访问 Node.js
- **本地绑定**: HTTP 服务器仅绑定到 `127.0.0.1`
- **进程隔离**: DSH 在独立的子进程中运行
- **代码签名**: CI 中进行 macOS Notarization + Windows Code Signing
- **DSH 安全**: API Key 和凭证由 DSH 自行安全管理

## 📦 安装包体积

| 组成部分 | 预估大小 |
|----------|---------|
| Electron 运行时 (Chromium + Node.js) | ~120 MB |
| DSH npm 依赖 (~190 个包) | ~30-50 MB |
| DSH Web 前端 (dist/) | ~5 MB |
| 应用代码 + 资源 | ~2 MB |
| **总计 (压缩前)** | **~160-180 MB** |
| **安装包 (压缩后)** | **~80-100 MB** |

## 🔄 更新机制

DSH Desktop 有两层独立的更新机制：

1. **Desktop 壳更新**（Electron + 原生 UI）
   - 使用 `electron-updater` 自动检测
   - 下载新安装包 → 重启安装
   - 频率：低频（UI 功能迭代）

2. **DSH 引擎更新**（Agent 核心能力）
   - CI 自动跟随上游 → 发布新安装包
   - 用户收到 Desktop 更新 → 内含新版引擎
   - 频率：跟随上游发布

## 📝 常见问题

### Q: 为什么安装包这么大？

A: Electron 包含了完整的 Chromium 浏览器和 Node.js 运行时，加上 DSH 的 190+ 个 npm 依赖包，所以体积较大。但好处是用户无需安装任何运行环境。

### Q: 如何切换到其他 DSH 版本？

A: 修改 `build.config.json` 中的 `versionStrategy` 和对应参数，然后重新运行 `npm run bundle-dsh` 和 `npm run package`。

### Q: 支持哪些模型？

A: 目前支持 DeepSeek 提供的所有模型，包括：
- `deepseek-chat` (DeepSeek-V3) — 通用对话和编码
- `deepseek-reasoner` (DeepSeek-R1) — 高级推理

### Q: 如何查看日志？

A: 
- **应用日志**: 右键系统托盘图标 → "查看日志"
- **Desktop 配置**: `~/Library/Application Support/DeepSeek Harness/desktop-config.json` (macOS)
- **DSH 配置**: `~/Library/Application Support/DeepSeek Harness/dsh-home/` (macOS)

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT — 详见 [LICENSE](LICENSE)

## 🔗 相关链接

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — AI 智能体运行时
- [Electron](https://www.electronjs.org/) — 桌面应用框架
- [electron-builder](https://www.electron.build/) — 应用打包和分发

---

<p align="center">
  <strong>用 ❤️ 构建</strong>
</p>
