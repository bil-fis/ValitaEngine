# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

[中文](#chinese) | [English](#english)

---

## English

### [Unreleased]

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

### [未发布]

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

[Unreleased]: https://github.com/yourusername/ValitaEngine/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/yourusername/ValitaEngine/releases/tag/v0.0.1