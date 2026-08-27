# Valita Gal-game Engine

[English](#english) | [中文](#中文)

---

## English

Valita Engine is a lightweight, browser-based visual novel engine designed for creating interactive story games. It provides a comprehensive set of features including character display, animations, audio playback, background transitions, and visual effects.

### Features

- Character System
  - Multiple characters with different expressions
  - Positioning support (left, center, right)
  - Character animations (nod, shake, walk, leave)
  
- Dialogue System
  - Typewriter text effect
  - Dialogue history with navigation
  - Skip mode for fast progression
  
- Audio System
  - Background music (BGM) with loop support
  - Character voice playback
  - Sound effects (multiple simultaneous)
  - Volume controls and mute function
  
- Visual Effects
  - Canvas-based effect engine
  - Built-in effects: glitch, distortion, old TV
  - Custom effect support
  
- User Interface
  - Responsive design
  - Title screen system
  - Control bar with game functions
  - Save/Load functionality
  
- Internationalization
  - Multi-language support
  - Easy localization

### Quick Start

1. Clone and install:
```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
npm install
```

2. Development:
```bash
npm run dev     # Vite dev server at http://localhost:3000
```

3. Build:
```bash
npm run build   # Output to dist/
```

4. Documentation:
```bash
npm run docs:dev    # VitePress docs at http://localhost:5173
```
```javascript
reset();

// Set background
bg('background.jpg');

// Register character
regCharacter('Alice', {
    status: [
        { name: 'normal', url: 'alice_normal.png' },
        { name: 'happy', url: 'alice_happy.png' }
    ]
});

// Show character
showChar('Alice', { status: 'normal', position: 'center' });

// Add dialogue
say('Alice', 'Hello, world!');

// Build and execute
const script = build();
window.script = script;
executeNext();
```

### TyranoScript Compatibility

Valita Engine ships a TyranoScript compatibility layer (`plugins/ksConverter.js`)
that parses `.ks` scenario files and converts them into native Valita instructions.
Loading a Tyrano-produced game entry point (e.g. `first.ks`) drives the standard
Valita runtime.

Currently supported:
- Cross-file `call` / `jump` / `return` and macro expansion (including cross-file macros)
- Dialogue (`#speaker`, text, `[p]`/`[l]`/`[r]`), character registration and swaps (`chara_new` / `chara_show` / `chara_mod` / `chara_move`)
- Backgrounds (`bg` / `bgmovie` / `stop_bgmovie`), images and image layers (`image` / `freeimage`), masks (`mask` / `mask_off`)
- Audio (`playbgm` / `stopbgm` / `fadeoutbgm` / `xchgbgm` / `playse` / `stopse` / `playvoice`)
- Video (`movie` / `video`), custom pages via `sleepgame` / `awakegame`
- Built-in menu actions (`showload` / `showsave` / `showmenu`, and button `role`)
- Conditionals (`if` / `elsif` / `else` / `endif`), variables (`eval` / `iscript`, `&expr` runtime evaluation, `mp.*` macro params)

See [NOTICE](NOTICE) for third-party attribution.

### Documentation

- [API Documentation](#) - Complete API reference (Under Construction)
- [Tutorial](#) - Step-by-step tutorial (Under Construction)

### License

Apache License 2.0 - See [LICENSE](LICENSE) file for details

### Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### Author

林晚晚ss

### Acknowledgments

This project uses:
- Iconfont icons
- HarmonyOS Sans font

See [NOTICE](NOTICE) file for details.

---

## 中文

Valita Engine 是一个轻量级的基于浏览器的视觉小说引擎，专为创建互动故事游戏而设计。它提供了全面的功能集，包括角色显示、动画、音频播放、背景转换和视觉效果。

### 功能特性

- 角色系统
  - 支持多个角色和不同表情
  - 位置支持（左、中、右）
  - 角色动画（点头、摇晃、行走、离场）
  
- 对话系统
  - 打字机文本效果
  - 对话历史记录和导航
  - 跳过模式用于快速推进
  
- 音频系统
  - 背景音乐（BGM）支持循环播放
  - 角色语音播放
  - 音效（可同时播放多个）
  - 音量控制和静音功能
  
- 视觉效果
  - 基于 Canvas 的特效引擎
  - 内置特效：故障、扭曲、老电视效果
  - 支持自定义特效
  
- 用户界面
  - 响应式设计
  - 标题画面系统
  - 带有游戏功能的控制栏
  - 存档/读档功能
  
- 国际化
  - 多语言支持
  - 易于本地化

### 快速开始

1. 克隆仓库：
```bash
git clone https://github.com/bil-fis/ValitaEngine.git
```

2. 在浏览器中打开 `index.html`

3. 在 `userscripts/main.js` 中创建你的脚本：
```javascript
reset();

// 设置背景
bg('background.jpg');

// 注册角色
regCharacter('Alice', {
    status: [
        { name: 'normal', url: 'alice_normal.png' },
        { name: 'happy', url: 'alice_happy.png' }
    ]
});

// 显示角色
showChar('Alice', { status: 'normal', position: 'center' });

// 添加对话
say('Alice', '你好，世界！');

// 构建并执行
const script = build();
window.script = script;
executeNext();
```

### TyranoScript 兼容性

Valita Engine 内置 TyranoScript 兼容层（`plugins/ksConverter.js`），可将 `.ks`
剧本文件解析并转换为原生 Valita 指令。加载 Tyrano 产出的游戏入口（如 `first.ks`）
即可驱动标准 Valita 运行时。

目前已支持：
- 跨文件 `call` / `jump` / `return` 与宏展开（含跨文件宏）
- 对话（`#说话人`、文本、`[p]`/`[l]`/`[r]`）、角色注册与切换（`chara_new` / `chara_show` / `chara_mod` / `chara_move`）
- 背景（`bg` / `bgmovie` / `stop_bgmovie`）、图片与图层（`image` / `freeimage`）、遮罩（`mask` / `mask_off`）
- 音频（`playbgm` / `stopbgm` / `fadeoutbgm` / `xchgbgm` / `playse` / `stopse` / `playvoice`）
- 视频（`movie` / `video`）、通过 `sleepgame` / `awakegame` 实现的自定义页面
- 内置菜单动作（`showload` / `showsave` / `showmenu` 与按钮 `role`）
- 条件分支（`if` / `elsif` / `else` / `endif`）、变量（`eval` / `iscript`、`&expr` 运行时求值、`mp.*` 宏参数）

第三方声明请参阅 [NOTICE](NOTICE)。

### 文档

- [API 文档](#) - 完整的 API 参考（建设中）
- [教程](#) - 分步教程（建设中）

### 许可证

Apache License 2.0 - 详见 [LICENSE](LICENSE) 文件

### 贡献

欢迎贡献！请随时提交 Pull Request。

### 作者

林晚晚ss

### 致谢

本项目使用了：
- Iconfont 图标
- HarmonyOS Sans 字体

详细信息请参阅 [NOTICE](NOTICE) 文件。