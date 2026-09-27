---
title: 引擎核心 API
description: core.ts 负责初始化、自适应舞台、指令注册、控制栏、标题屏、存读档与特效。本页为函数索引。
---

# 引擎核心（core）

`core.ts` 负责引擎的初始化、自适应舞台、指令注册、控制栏与标题屏、存读档、特效等。下面按职责分组列出其全部函数，逐一点击查看详细说明。

> [!NOTE]
> 下述每个函数均为独立页面，包含语法、参数、返回值、注解与示例。

## 初始化

| 函数 | 说明 |
| --- | --- |
| [initConfig](./core/initConfig) | 读取 `engine.config.json`，写入运行时配置 `cfg`。 |
| [useDefaultUI](./core/useDefaultUI) | 注入默认 UI 样式 `valita.main.css`。 |
| [createContent](./core/createContent) | 创建自适应舞台与各容器层，绑定全局交互。 |
| [fitStage](./core/fitStage) | 按窗口等比缩放并居中舞台（letterbox）。 |
| [initExtendedFeatures](./core/initExtendedFeatures) | 初始化屏幕层/HUD 层，应用镜头与背景变换。 |
| [loadLanguage](./core/loadLanguage) | 按浏览器语言加载界面语言包。 |
| [initPlugins](./core/initPlugins) | 按顺序加载插件脚本。 |

## 指令与交互

| 函数 | 说明 |
| --- | --- |
| [registerInstructionHandler](./plugin/registerInstructionHandler) | 注册自定义剧本指令处理器（插件系统核心）。 |
| [handleControlButton](./core/handleControlButton) | 控制栏按钮统一入口。 |
| [toggleControlBar](./core/toggleControlBar) | 显隐控制栏。 |
| [toggleSkipMode](./core/toggleSkipMode) | 切换跳过模式。 |
| [toggleMute](./core/toggleMute) | 切换全局静音。 |
| [toggleAutoMode](./core/toggleAutoMode) | 切换自动模式（预留 no-op）。 |
| [doNext](./core/doNext) | 推进到下一条对白。 |
| [bindTyranoKeys](./core/bindTyranoKeys) | 绑定 Tyrano keyConfig。 |
| [loadTyranoConfig](./core/loadTyranoConfig) | 加载 Tyrano `system/Config.tjs`。 |
| [loadTyranoKeyConfig](./core/loadTyranoKeyConfig) | 加载 Tyrano `system/KeyConfig.js`。 |
| [loadTyranoPluginMacros](./core/loadTyranoPluginMacros) | 加载 Tyrano 插件宏。 |

## 流程与界面

| 函数 | 说明 |
| --- | --- |
| [startGame](./core/startGame) | 从标题屏进入剧本。 |
| [showTitle](./core/showTitle) | 显示标题屏（背景 + 菜单）。 |
| [quitGame](./core/quitGame) | 退出游戏（预留）。 |
| [showHistory](./core/showHistory) | 打开对话历史面板。 |
| [openSettings](./core/openSettings) | 打开设置面板。 |
| [openCGGallery](./core/openCGGallery) | 打开 CG 鉴赏画廊。 |
| [startCGSlideshow](./core/startCGSlideshow) | CG 点击翻页幻灯片。 |
| [unlockCG](./core/unlockCG) | 解锁 CG 并写入存档。 |
| [showInputModal](./core/showInputModal) | 文本输入弹窗。 |
| [startQTE](./core/startQTE) | QTE 点击挑战。 |
| [regCharacter](./core/regCharacter) | 注册角色（薄封装到 `setCharacter`）。 |

## 存读档

| 函数 | 说明 |
| --- | --- |
| [saveGame](./core/saveGame) | 存档到 `localStorage`。 |
| [loadGame](./core/loadGame) | 读档并恢复状态。 |
| [quickSaveGame](./core/quickSaveGame) | 快速存档（预留 no-op）。 |
| [quickLoadGame](./core/quickLoadGame) | 快速读档（预留 no-op）。 |
| [rewindToHistory](./core/rewindToHistory) | 回看历史。 |

## 特效

下列为特效画布回调，由剧本 `effect` / `stopEffect` 指令或主题在特效层调用：

| 函数 | 说明 |
| --- | --- |
| [glitchEffect](./core/glitchEffect) | 故障特效（RGB 错位）。 |
| [distortionEffect](./core/distortionEffect) | 扭曲特效。 |
| [oldTVEffect](./core/oldTVEffect) | 老电视特效（扫描线/噪点）。 |
| [petalEffect](./core/petalEffect) | 花瓣粒子（配 `initPetalParticles`）。 |
| [snowEffect](./core/snowEffect) | 雪花粒子（配 `initSnowParticles`）。 |

## 变量与开关

| 函数 | 说明 |
| --- | --- |
| `getValue(k)` | 读取变量（对应 `f.` 前缀）。 |
| `getSwitch(k)` | 读取开关（对应 `sf.` 前缀）。 |
| `engineSetValue(k, v)` | 写入变量；`ve.setValue` 为其别名。 |
| `engineSetSwitch(k, v)` | 写入开关；`ve.setSwitch` 为其别名。 |
| `enginePushValue(k, v)` | 推入变量数组；`ve.pushValue` 为其别名。 |

## 镜头

| 函数 | 说明 |
| --- | --- |
| `applyCamera()` | 应用镜头变换（translate/scale/rotate）到 `.world`。 |
| `engineCameraMove(option)` | 移动镜头（平移/缩放/旋转）。 |
| `lensReset()` | 复位镜头到默认。 |

## 自定义界面与页面

| 函数 | 说明 |
| --- | --- |
| `engineSetCustomUI(html, option)` | 注入自定义 UI（覆盖层）。 |
| `registerPage(name, builder)` | 注册命名页面（`ve.registerPage`）。 |
| `engineOpenScreen(name)` | 打开屏幕（`ve.openScreen`）。 |
| `engineCloseScreen()` | 关闭当前屏幕（`ve.closeScreen`）。 |
| `isScreenOpen()` | 查询屏幕是否打开。 |

## 预加载

| 函数 | 说明 |
| --- | --- |
| `preloadAsset(url)` | 预加载单张图片。 |
| `startPreload(urls)` | 批量预加载图片。 |
| `preload(first, rest)` | 预加载入口（首张 + 其余）。 |

## 语言

| 函数 | 说明 |
| --- | --- |
| `loadLanguageViaScript(langCode)` | 按语言码加载界面语言包脚本。 |
| `tryLoadScript(langCode)` | 尝试加载语言脚本（失败不抛错）。 |

## 预留接口

| 函数 | 说明 |
| --- | --- |
| `toggleAutoMode(on)` | 切换自动模式（预留 no-op）。 |
| `quickSaveGame()` | 快速存档（预留 no-op）。 |
| `quickLoadGame()` | 快速读档（预留 no-op）。 |

## 效果初始化

| 函数 | 说明 |
| --- | --- |
| `initPetalParticles(w, h)` | 初始化花瓣粒子（供内置 `petal` 特效）。 |
| `initSnowParticles(w, h)` | 初始化雪花粒子（供内置 `snow` 特效）。 |
