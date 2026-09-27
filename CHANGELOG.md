# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

[中文](#chinese) | [English](#english)

---

## English

### [0.0.0-alpha.0] - 2026-09-27

#### Added
- **Valita Editor first alpha release**: the editor can be packaged as a cross-platform desktop app; `editor:build` produces a self-contained release (with engine source) and compresses it to `ValitaEditor-<version>-win.zip`. When no game icon is specified, the engine HTML and packaged output now default to the repository-root `logo.jpg`. Docs site and README adopt this logo consistently.
- **Theme compiled into engine JS**: `scripts/inline-themes.mjs` reads every theme's component HTML / logic (Lua | JS) / `theme.css` and generates `src/engine/themes.inline.ts`; the build inlines themes so the runtime needs no `themes/` directory and issues zero `fetch('/themes/...')`.
- **Configurable letterbox color**: new `app.letterbox` in `engine.config.json` (injected as the `--vt-letterbox` CSS variable, always winning over theme styles).
- **Lua runtime docs**: new guide "Lua 运行时" documenting wasmoon + `glue.wasm` integration, the `api` / `root` / `comp` sandbox, the full `themeApi` method reference, and the `onDialog` event bus.
- **Microsoft Learn-style documentation**: guides and API reference rewritten with detailed per-item explanations; added the Lua chapter.
- **Single-line control bar**: the control bar is now a single row; dialog box and control bar dimensions reduced.

#### Changed
- Aligned documentation toolchain to plume requirements: `vue` `^3.5.0`, `engines.node` `>=20.19.0`, `vuepress-theme-plume` `^1.0.0-rc.211`.
- `vite.config.js` now uses a function form with `__INLINE_THEMES__` define (`true` on build, `false` on dev) and an `inline-themes` build plugin.

#### Fixed
- Documentation dev/build: provide a `node:fs`-based `fs` to `@vitejs/plugin-vue` via `vuePluginOptions.script.fs` so SFC `defineProps<ImportedType>()` type resolution works under rolldown-vite (no more "No fs option provided to compileScript in non-Node environment").

### [0.0.1] - 2025-01-18

#### Added
- Initial release of Valita Engine
- Character system with multiple expressions and positions (left, center, right)
- Dialog system with typewriter effect
- Background system with dual-layer support for smooth transitions
- Audio system (BGM, voice, sound effects)
- Character animations (nod, shake, walk, leave)
- Visual effects engine with Canvas rendering
  - Glitch effect
  - Distortion effect
  - Old TV effect
- Control bar with 10 buttons (previous, next, skip, replay, mute, history, settings, save, load, quit)
- Skip mode for auto-playing dialog
- Dialog history with navigation (previous/next)
- Save/Load system using localStorage
- Multi-language support (auto-detect browser language)
- Title screen system with customizable menu
- Responsive UI design
- Full-screen game experience

#### Features
- Typewriter effect with instant completion on click
- Voice playback synchronization with dialog
- Multiple sound effects playing simultaneously
- Character position management with smooth transitions
- Animation system with completion callbacks
- Effect engine with configurable parameters
- History browsing after script completion
- Volume control (BGM, voice, sound effects separately)
- Mute toggle for all audio

#### Technical
- Modular architecture with separated concerns
- Script generation API for easy game creation
- CSS animations with hardware acceleration
- Canvas-based visual effects
- Event-driven system
- Clean and documented codebase
- Apache License 2.0

---

## Chinese

### [0.0.0-alpha.0] - 2026-09-27

#### 新增
- **Valita Editor 首个 alpha 发布**：编辑器可打包为跨平台桌面应用；`editor:build` 产出自包含发布包（含引擎源码）并压缩为 `ValitaEditor-<version>-win.zip`。未指定游戏图标时，引擎 HTML 与打包产物默认使用仓库根 `logo.jpg`；文档站与 README 统一采用该 logo。
- **主题编译进引擎 JS**：`scripts/inline-themes.mjs` 读取每个主题的组件 HTML / 逻辑（Lua | JS）/ `theme.css` 并生成 `src/engine/themes.inline.ts`；构建期内联主题，运行时无需 `themes/` 目录，且不发起任何 `fetch('/themes/...')`。
- **可配置留白颜色**：`engine.config.json` 新增 `app.letterbox`（注入为 `--vt-letterbox` CSS 变量，优先级高于主题样式）。
- **Lua 运行时文档**：新增指南「Lua 运行时」，讲解 wasmoon + `glue.wasm` 集成、`api` / `root` / `comp` 沙箱、完整的 `themeApi` 方法参考与 `onDialog` 事件总线。
- **Microsoft Learn 风格文档**：指南与 API 参考重写为详尽的分条说明，并新增 Lua 章节。
- **控制栏单行化**：控制栏改为单行；对话框与控制栏尺寸缩小。

#### 变更
- 文档工具链对齐 plume 要求：`vue` 升至 `^3.5.0`、`engines.node` 为 `>=20.19.0`、`vuepress-theme-plume` 升至 `^1.0.0-rc.211`。
- `vite.config.js` 改为函数式，新增 `__INLINE_THEMES__` define（构建期 `true`、开发期 `false`）与 `inline-themes` 构建插件。

#### 修复
- 文档开发/构建：经 `vuePluginOptions.script.fs` 向 `@vitejs/plugin-vue` 提供基于 `node:fs` 的 `fs` 实现，使 rolldown-vite 下 SFC 的 `defineProps<导入类型>()` 类型解析可用（不再报 "No fs option provided to compileScript in non-Node environment"）。

### [0.0.1] - 2025-01-18

#### 新增
- Valita Engine 初始版本发布
- 角色系统，支持多表情和位置（左、中、右）
- 对话系统，带打字机效果
- 背景系统，双层支持以实现平滑过渡
- 音频系统（背景音乐、语音、音效）
- 角色动画（点头、摇晃、行走、离场）
- Canvas 渲染的视觉效果引擎
  - 故障效果
  - 扭曲效果
  - 老电视效果
- 带有 10 个按钮的控制栏（上一句、下一句、跳过、重播、静音、历史、设置、存档、读档、退出）
- 自动播放对话的跳过模式
- 带导航的对话历史（上一句/下一句）
- 使用 localStorage 的存档/读档系统
- 多语言支持（自动检测浏览器语言）
- 可自定义菜单的标题画面系统
- 响应式 UI 设计
- 全屏游戏体验

#### 功能特性
- 打字机效果，点击即可立即完成
- 语音与对话同步播放
- 多个音效同时播放
- 带平滑过渡的角色位置管理
- 带完成回调的动画系统
- 可配置参数的效果引擎
- 脚本完成后可浏览历史
- 音量控制（背景音乐、语音、音效分别控制）
- 所有音频的静音切换

#### 技术特性
- 关注点分离的模块化架构
- 脚本生成 API，便于游戏创建
- 带硬件加速的 CSS 动画
- 基于 Canvas 的视觉效果
- 事件驱动系统
- 整洁且有文档的代码库
- Apache License 2.0

---

[0.0.0-alpha.0]: https://github.com/bil-fis/ValitaEngine/releases/tag/v0.0.0-alpha.0
[0.0.1]: https://github.com/bil-fis/ValitaEngine/releases/tag/v0.0.1
[Unreleased]: https://github.com/bil-fis/ValitaEngine/compare/v0.0.0-alpha.0...HEAD