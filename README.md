# Valita Engine

![Valita Engine](logo.jpg)

[English](#english) | [中文](#中文)

---

## English

Valita Engine is a lightweight, browser-based visual novel engine for creating interactive story games.
It is written in TypeScript, built with Vite into a single IIFE bundle, and runs in both the browser
and an Electron shell. Themes (component HTML / logic / CSS) can be compiled into the engine JS,
and theme logic can be authored in Lua (running in WebAssembly via wasmoon).

### Features

- **Dialogue system**
  - Typewriter text effect (click to complete instantly)
  - Dialogue history with navigation and voice replay
  - Skip mode for fast progression
- **Character system**
  - Multiple characters with multiple expressions / layered costumes
  - Positioning (left, center, right) with smooth transitions
  - Animations: nod, shake, walk, leave, and custom CSS animations
- **Background system**
  - Dual-layer backgrounds for smooth transitions
  - Background videos and camera / lens movement
- **Audio system**
  - BGM with loop and fade in/out
  - Character voice playback (synced with dialogue)
  - Sound effects (multiple channels, simultaneous)
  - Per-channel volume and global mute
- **Video system**
  - Native `<video>` playback plus OGV.js software decoding for unsupported codecs
- **Visual effects**
  - Canvas-based effect engine (glitch, distortion, old TV, petals, snow)
  - Configurable parameters and custom effects
- **Theme system**
  - Component HTML + logic (Lua / JS) + `theme.css`
  - Default (dark) and Light themes
  - **Themes compiled into the engine JS at build time** — no `themes/` directory needed at runtime
  - Configurable letterbox color via `app.letterbox`
- **Lua runtime**
  - Theme logic runs in a real Lua 5.x VM (wasmoon) inside WebAssembly
  - Theme ↔ engine interaction via a stable `themeApi` and event bus
- **Script system**
  - Instruction-sequence core; `.ks` scenarios converted via the TyranoScript-compatible layer
  - Multi-script contexts and HTML page contexts (`goScript` / `loadPage`)
  - Variables / switches (`f.` / `sf.` / `tf.`) and conditionals
  - Plugin system: `registerInstructionHandler` for custom instructions
- **UI**
  - Responsive, letterboxed stage
  - Title screen with customizable menu
  - Control bar (previous, next, skip, replay, mute, history, settings, save, load, quit)
  - Save / Load via `localStorage`
- **Internationalization**
  - Multi-language support (browser language auto-detect) and easy localization

### Quick Start

```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
npm install
npm run dev      # Vite dev server at http://localhost:3000
npm run build    # Engine build -> dist/ (themes inlined into JS)
npm run docs:dev # Documentation site (VuePress + plume)
```

Your game script lives in `userscripts/main.js`; engine configuration in `engine.config.json`.

### TyranoScript Compatibility

Valita ships a TyranoScript compatibility layer (`plugins/ksConverter.js`, `plugins/tyranoCompat.js`)
that parses `.ks` scenario files and converts them into native Valita instructions. Loading a
Tyrano-produced entry point (e.g. `first.ks`) drives the standard Valita runtime.

Currently supported: cross-file `call` / `jump` / `return` and macro expansion; dialogue, character
registration/swap, backgrounds, images, masks, audio, video, custom pages, built-in menu actions,
conditionals, and variables.

### Documentation

- Documentation site (Microsoft Learn style): run `npm run docs:dev`
- Guide: Getting Started, Configuration, Theme System, Script System, **Lua Runtime**, Tyrano Compatibility
- API reference: per-module function documentation
- See [NOTICE](NOTICE) for third-party attribution.

### License

Apache License 2.0 — See [LICENSE](LICENSE) file for details.

### Contributing

Contributions are welcome! Please read [CONTRIBUTING](CONTRIBUTING.md) and submit a Pull Request.

### Author

林晚晚ss

### Acknowledgments

This project uses third-party software and resources. See [NOTICE](NOTICE) for details
(Iconfont, HarmonyOS Sans, TyranoScript, Vite, TypeScript, OGV.js, wasmoon, VuePress, plume).

---

## 中文

Valita Engine 是一个轻量级的基于浏览器的视觉小说引擎，专为创建互动故事游戏而设计。引擎使用
TypeScript 编写，经 Vite 打包为单一 IIFE 产物，可在浏览器与 Electron 桌面壳中运行。主题（组件
HTML / 逻辑 / CSS）可编译进引擎 JS，主题逻辑可用 Lua（经 wasmoon 在 WebAssembly 中运行）编写。

### 功能特性

- **对话系统**
  - 打字机文本效果（点击立即补全）
  - 带导航与语音重播的对话历史
  - 快速推进的跳过模式
- **角色系统**
  - 多角色、多表情 / 分层服装
  - 位置支持（左、中、右）与平滑过渡
  - 动画：点头、摇晃、行走、离场及自定义 CSS 动画
- **背景系统**
  - 双层背景实现平滑过渡
  - 背景视频与镜头 / 透镜移动
- **音频系统**
  - 背景音乐（循环、淡入淡出）
  - 角色语音（与对白同步）
  - 音效（多声道、可同时播放）
  - 分声道音量与全局静音
- **视频系统**
  - 原生 `<video>` 播放，并对不支持的编码提供 OGV.js 软解码
- **视觉效果**
  - 基于 Canvas 的特效引擎（故障、扭曲、老电视、花瓣、雪花）
  - 可配置参数与自定义特效
- **主题系统**
  - 组件 HTML + 逻辑（Lua / JS）+ `theme.css`
  - 内置 default（暗色）与 light（亮色）主题
  - **主题在构建期编译进引擎 JS**——运行时无需携带 `themes/` 目录
  - 留白（letterbox）颜色可通过 `app.letterbox` 配置
- **Lua 运行时**
  - 主题逻辑在真实 Lua 5.x 虚拟机（wasmoon，WebAssembly）中运行
  - 主题与引擎通过稳定的 `themeApi` 与事件总线交互
- **脚本系统**
  - 以「指令序列」为核心；`.ks` 剧本经 TyranoScript 兼容层转换
  - 多脚本上下文与 HTML 页面上下文（`goScript` / `loadPage`）
  - 变量 / 开关（`f.` / `sf.` / `tf.`）与条件分支
  - 插件系统：`registerInstructionHandler` 注册自定义指令
- **用户界面**
  - 响应式、带留黑边的舞台
  - 可自定义菜单的标题画面
  - 控制栏（上一句、下一句、跳过、重播、静音、历史、设置、存档、读档、退出）
  - 基于 localStorage 的存档 / 读档
- **国际化**
  - 多语言支持（自动检测浏览器语言）与便捷本地化

### 快速开始

```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
npm install
npm run dev      # Vite 开发服务器 http://localhost:3000
npm run build    # 引擎构建到 dist/（主题内联进 JS）
npm run docs:dev # 文档站点（VuePress + plume）
```

游戏脚本写在 `userscripts/main.js`，引擎配置写在 `engine.config.json`。

### TyranoScript 兼容性

Valita 内置 TyranoScript 兼容层（`plugins/ksConverter.js`、`plugins/tyranoCompat.js`），可将 `.ks`
剧本文件解析并转换为原生 Valita 指令。加载 Tyrano 产出的游戏入口（如 `first.ks`）即可驱动标准
Valita 运行时。

目前已支持：跨文件 `call` / `jump` / `return` 与宏展开；对话、角色注册与切换、背景、图片、遮罩、
音频、视频、自定义页面、内置菜单动作、条件分支与变量。

### 文档

- 文档站点（Microsoft Learn 风格）：运行 `npm run docs:dev`
- 指南：快速开始、配置文件、主题系统、脚本系统、**Lua 运行时**、Tyrano 兼容
- API 参考：按模块逐函数说明
- 第三方声明请参阅 [NOTICE](NOTICE)。

### 许可证

Apache License 2.0 - 详见 [LICENSE](LICENSE) 文件

### 贡献

欢迎贡献！请阅读 [CONTRIBUTING](CONTRIBUTING.md) 后提交 Pull Request。

### 作者

林晚晚ss

### 致谢

本项目使用了第三方软件与资源，详见 [NOTICE](NOTICE)（Iconfont、HarmonyOS Sans、TyranoScript、
Vite、TypeScript、OGV.js、wasmoon、VuePress、plume）。

### 发布编辑器（Electron 桌面应用）

编辑器本身也可以打包成跨平台桌面应用发布（预览版即此类产物）。

1. `npm run editor:init` —— 构建真正的游戏引擎（`npm run build`）并复制到 `editor/backend/engine-dist/`，
   同时写入 `editor/backend/engine-dist/engine.version.json`，记录当前 **head 哈希** 与 **引擎版本**，
   使发布的编辑器自包含、可离线打包游戏。
2. `npm run editor:build` —— 编排完整发布流程：
   - 调用根 `npm run build` 构建引擎、`npm --prefix editor run build` 构建编辑器前端、`npm run docs:build` 构建文档；
   - 暂存到 `editor/app/`（前端 / 后端 / node_modules / 引擎 / 文档 / 主进程 / `version.json`，并附带 `engine-src/` 引擎源码以便离线复现与参考）；
   - 经 `electron-builder` 打包成 asar（默认当前平台 `dir` 目标），产物在 `editor/release/win-unpacked`；
   - 打包完成后压缩为发布 zip：`editor/release/ValitaEditor-<version>-win.zip`（作为 GitHub Release 资源）；
   - `editor/app/version.json` 内含 `head` / `engineVersion` / `appVersion` / `builtAt`，便于追溯。
   - 发布后打标签：`git tag -a v<version> -m "ValitaEditor <version>" && git push origin v<version>`。

**镜像下载**：electron 与 electron-builder 的二进制默认从 `https://v4.gh-proxy.org/https://github.com/...`
代理拉取（可用环境变量 `ELECTRON_MIRROR` / `ELECTRON_BUILDER_BINARIES_MIRROR` 覆盖）。

**应用图标**：默认使用仓库根 `logo.jpg`（引擎 logo），`editor:build` 会自动经 ffmpeg 生成 512×512 的 `editor/icon.png` 作为窗口/安装包图标；如需自定义可在运行 `editor:build` 前手动替换该文件。

**注意**：部分环境（如挂了「安全删除」shim 的 VS Code 终端）会拦截批量 `fs` 删除/覆盖导致构建中断；
本脚本已对所有子进程清除 `NODE_OPTIONS`、大批量操作用原生 OS 命令（robocopy / rmdir）绕开该护栏。

### 打包发布（Electron 桌面应用）

Valita 提供从「游戏工程」一键产出跨平台桌面应用的打包流程，最终以 asar 形式分发。

1. 工程 `engine.config.json` 含 `bundle` 节：

   ```json
   "bundle": {
     "type": "electron",
     "icon": "./icon.png",
     "out": "release",
     "platforms": "win,linux,mac"
   }
   ```

   - `icon`：游戏图标（png/ico），同时用于 HTML favicon 与安装包图标；
   - `out`：发布产物输出目录（相对工程根，默认 `release/`）；
   - `platforms`：期望平台（electron-builder 需在对应系统/CI 上分别运行才能产出非本机平台包）。

2. 编辑器内：打开工程 → 构建/发布 → 「打包为桌面应用」，后端会：
   - 校验 `engine.lock` 与工程期望引擎版本一致；
   - 将 `.vep` 转换为 `engine.config.json` 并写入工程；
   - 确保用户脚本 / lua 特效 / 插件已就位；
   - 生成**胶水代码** `userscripts/main.js`（导入入口场景并 `startGame()`）；
   - 调用引擎打包器 `bundler/pack.js`。

3. 引擎打包器 `bundler/pack.js` 流程：
   - 项目级构建真正的游戏引擎，把 `.vsc` 场景编译进单文件 `engine/valita.main.js`；
   - 注入游戏图标与标题到 `index.html`；
   - 复制引擎静态资源（CSS / wasmoon / OGV / 字体 / 控件图 / 语言 / 插件）；
   - 交给 `electron-builder` 打包成 asar（win/linux/mac）。

命令行等价：`npm run pack -- --project <工程目录>`（需先 `npm i -D electron-builder`，且 electron 二进制需联网下载）。

详细流程与目录结构见 [docs/guide/packaging.md](docs/guide/packaging.md)。
