# API 总览

本文说明 Valita 引擎的模块划分与全局挂载规则，并给出各模块的入口文档链接。所有 API 适用于
用户脚本（`userscripts/main.js`）与主题逻辑（lua/js）。

## 本文内容

- [模块一览](#模块一览)
- [全局挂载规则](#全局挂载规则)
- [状态对象](#状态对象)

## 模块一览

| 模块 | 职责 | 入口文档 |
| --- | --- | --- |
| [core](../api/core.md) | 引擎核心：初始化、自适应舞台、指令注册、控制栏、标题屏、存读档、特效 | `initConfig` `createContent` `fitStage` `registerInstructionHandler` `startGame` `showTitle` `saveGame` `loadGame` … |
| [character](../api/character.md) | 角色立绘：显示/隐藏、位置、表情、分层、动画、缩放 | `setCharacter` `showCharacter` `hideCharacter` `setCharacterCostume` `animateCharacter` `engineMoveChar` |
| [background](../api/background.md) | 背景与背景视频、镜头移动 | `loadBackground` `loadNextBackground` `switchBackgroundImage` `playBgMovie` `engineMoveBg` |
| [canvas-effects](../api/canvas-effects.md) | Canvas 特效：JS/Lua 自定义特效、绘制原语、内置特效 | `canvas.register` `canvas.start` `canvas.stop` `canvas.clear` `canvas.circle` `canvas.image` `canvas.loadScript` |
| [audio](../api/audio.md) | BGM / 语音 / 音效、音量、淡入淡出 | `playBgm` `stopBgm` `playVoice` `stopVoice` `playSnd` `stopSe` `toggleMute` |
| [video](../api/video.md) | 视频播放（原生 + OGV 软解码） | `playVideo` `engineStopVideo` |
| [dialogue](../api/dialogue.md) | 对话框、打字机、说话人、静态文字 | `showSayLine` `finishSayLine` `updateNameTag` `showStaticText` `showDialogBox` |
| [button](../api/button.md) | UI 按钮 / 图片层 / glink | `createButton` `createGlinkButton` `showEngineImage` `clearUiButtons` |
| [context](../api/context.md) | 多脚本上下文 / 页面 | `defineScript` `goScript` `loadPage` `closePage` |
| [font](../api/font.md) | 字体加载 / 切换 | `loadFont` `setCustomFont` |
| [utils](../api/utils.md) | 工具函数 | `resolveResourceUrl` `evalExpr` `evalCondition` `loadCSS` `loadScript` `unlockAudio` |
| [mask](../api/mask.md) | 遮罩与屏幕特效：淡入淡出遮罩、屏幕震动 | `showMask` `hideMask` `quakeScreen` |
| [script](../api/script.md) | 流程控制：标签跳转、返回标题、全屏、跳过 | `jumpToLabel` `backToTitle` `toggleFullscreen` `skipNext` `doNext` |
| [plugin](../api/plugin.md) | 插件系统 | `registerInstructionHandler` |
| [Lua 运行时](../guide/lua.md) | 主题 Lua 沙箱与 themeApi | `api.*`、`api.events` |

## 全局挂载规则

`src/engine/index.ts` 在加载时把下列模块的**函数**批量挂到 `window`：

```
utils / font / context / dialogue / button / mask / audio / video / background / character / script / core
```

主题逻辑（lua/js）不挂 `window`，而是经 `import` 由引擎直接调用。因此：

- 用户脚本可直接调用 `showCharacter(...)`、`playBgm(...)` 等全局函数；
- 主题 Lua 通过 `themeApi`（见 [Lua 运行时](../guide/lua.md)）访问稳定接口；
- Canvas 特效 API 挂到 `window.canvas`（及 `ve.canvas`、主题 Lua 沙箱的 `canvas`），见 [Canvas 特效](../api/canvas-effects.md)；
- 插件（`ksConverter` / `tyranoCompat`）的全局在 `initPlugins()` 之后才可用。

> 注意：`theme` / `state` / `luaRuntime` 三个模块**不**挂到 `window`，仅内部调用。

## 状态对象

以下状态对象也暴露为全局，供读取与覆写：

| 对象 | 说明 |
| --- | --- |
| `cfg` | 运行时配置（设计分辨率、主题、标题、留白）。 |
| `config` | 用户配置（文字速度 `typeSpeed`、跳过未读 `skipUnread`、全局立绘缩放 `globalCharScale` 等）。 |
| `gameState` | 游戏状态（历史、静音、跳过模式、音量、当前行索引等）。 |
| `variables` / `switchesState` | 变量 / 开关（`f.` / `sf.` / `tf.` 前缀）。 |
| `ResourceConfig` | 资源 URL 前缀，用户脚本可覆盖（见 [配置文件](../guide/config.md)）。 |
| `scriptContexts` / `pluginHandlers` / `callStack` / `sleepStack` | 脚本运行内部状态。 |

部分状态通过 getter/setter 暴露（如 `designWidth`、`script`、`currentInstruction`、
`waitingForClick`、`activeContext`、`keyboardEnabled`、`currentBgm`、`currentVoice`），
只读写入会回写到内部状态。
