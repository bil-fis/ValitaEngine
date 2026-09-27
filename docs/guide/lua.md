---
title: Lua 运行时
description: Valita 如何在主题中通过 wasmoon 运行真实 Lua 5.x 虚拟机执行组件界面逻辑，含 themeApi 方法、事件总线与编写示例。
---

# Lua 运行时

::: tip 一句话概括
主题组件里的 `.lua` 文件，由 [wasmoon](https://github.com/ceifa/wasmoon) 在 WebAssembly 中运行**真实的 Lua 5.x 虚拟机**执行，用于编写 UI 自身的展示特效与交互反馈，**不承担游戏业务逻辑**。
:::

> [!NOTE]
> Lua 运行时**不依赖任何外部网络资源**：wasmoon 的 `glue.wasm` 随引擎一并分发，开发期由 Vite 中间件提供，发布期由构建脚本拷贝到 `dist/engine/glue.wasm`。

## 本文内容

- [概览：游戏逻辑与界面逻辑分离](#概览游戏逻辑与界面逻辑分离)
- [运行时是如何集成的](#运行时是如何集成的)
- [主题里的 Lua 文件放在哪](#主题里的-lua-文件放在哪)
- [Lua 沙箱里的全局变量](#lua-沙箱里的全局变量)
- [themeApi 方法参考](#themeapi-方法参考)
- [事件总线](#事件总线)
- [Lua 的加载与执行流程](#lua-的加载与执行流程)
- [编写主题 Lua](#编写主题-lua)
- [完整示例：自定义历史高亮](#完整示例自定义历史高亮)
- [设计边界与预留契约](#设计边界与预留契约)
- [故障排查](#故障排查)
- [后续步骤](#后续步骤)

## 概览：游戏逻辑与界面逻辑分离

Valita 刻意把两类职责分开，主题作者只需关心第二类：

::: card-grid
  ::: card
  ### 游戏逻辑（JavaScript）
  对话、立绘、背景、音频、跳转、存读档等，由引擎指令驱动，以 JavaScript 实现。主题无法也无需改动这部分。
  :::

  ::: card
  ### 界面逻辑（Lua / JS）
  主题组件在收到交互或事件时的**纯展示反馈**（高亮、动效、面板开关）。可用 Lua（或 JS）实现，无需接触引擎内部。
  :::
:::

主题组件若声明了 `.lua` 逻辑，引擎在组件挂载时通过 wasmoon 运行它。这样主题作者可以用一门简洁的脚本语言描述界面交互。

## 运行时是如何集成的

::: steps
1. **定位运行时 wasm**：`luaRuntime.ts` 中 `glueWasmUrl = '/engine/glue.wasm'`。
   - 开发模式：由 `vite.config.js` 的 `dev-serve` 中间件从 `node_modules/wasmoon/dist/glue.wasm` 提供；
   - 生产模式：由 `copy-static` 拷贝到 `dist/engine/glue.wasm`。
2. **加载并缓存 VM**：`getEngine()` 内部异步加载 wasmoon：
   `import('wasmoon')` → 取 `LuaFactory` → `new LuaFactory(glueWasmUrl)` → `factory.createEngine()`，
   结果缓存为单例 `enginePromise`，开发与发布期共用同一份 Lua VM。
3. **在沙箱中执行**：`runLua(code, sandbox)` 把 `sandbox` 中的对象设为 Lua 全局，再 `lua.doString(code)`。
:::

> 额外提供 `compileLua(code)` 可把 Lua 预编译为字节码，用于「编译模式」嵌入产物，避免运行时重复解析。

## 主题里的 Lua 文件放在哪

每个主题组件由 `html` / `lua` / `js` 三部分组成，Lua 逻辑即 `components/<comp>.lua`：

```tree
themes/
└── default/
    ├── theme.json
    └── components/
        ├── dialog.lua        # 对话框组件的 Lua 逻辑
        ├── dialog.html
        ├── controlbar.lua    # 控制栏组件的 Lua 逻辑
        ├── controlbar.html
        └── ...
```

构建期内联路径下，`themes.inline.ts` 经 `registerInlinedTheme(name, manifest, registry, css)` 注册，`registry[comp].logic` 按扩展名判定 `lua` / `js` 后同样进入 `componentCache`。

## Lua 沙箱里的全局变量

主题 Lua 经 `runLua(code, sandbox)` 执行，沙箱**固定暴露三个全局变量**：

| 全局 | 类型 | 说明 |
| --- | --- | --- |
| `api` | `object` | `themeApi` 实例，主题与引擎交互的稳定接口（见下）。 |
| `root` | `element` | 挂载该组件的 DOM 元素（例如 `.dialog-wrapper`），可用 `root:querySelector('.name-tag')` 操作。 |
| `comp` | `string` | 组件名（如 `'dialog'`、`'controlbar'`）。 |

> [!WARNING]
> 安全约束：沙箱**仅**暴露上述三个全局。Lua 代码无法访问 `window`、引擎内部函数或其他组件，只能通过 `api` 间接触发引擎能力。这保证了主题的隔离性与可替换性。

## themeApi 方法参考

`api` 上的每个方法委托到引擎的对应全局函数。下表逐项说明。

### 对话框与控制

| 调用 | 说明 | 委托的引擎函数 |
| --- | --- | --- |
| `api.showDialog()` | 显示对话框 | `showDialogBox` |
| `api.hideDialog()` | 隐藏对话框 | `hideDialogBox` |
| `api.advance()` | 推进剧情（等价于点击继续） | `doNext` |
| `api.control(id)` | 触发控制栏按钮。`id` ∈ `prev\|next\|skip\|revoice\|mute\|history\|settings\|save\|load\|quit` | `handleControlButton(id)` |

### 跳过 / 静音 / 自动

| 调用 | 说明 | 委托的引擎函数 |
| --- | --- | --- |
| `api.setSkip(on)` | 设置跳过模式开关 | `toggleSkipMode` |
| `api.toggleSkip()` | 切换跳过模式 | `toggleSkipMode` |
| `api.setMute(on)` | 设置静音开关 | `toggleMute` |
| `api.toggleMute()` | 切换静音 | `toggleMute` |
| `api.setAuto(on)` | 设置自动模式 | `toggleAutoMode`（**预留 no-op**） |
| `api.replayVoice()` | 重播当前语音 | `replayVoice` |

### 面板

| 调用 | 说明 | 委托的引擎函数 |
| --- | --- | --- |
| `api.openHistory()` | 打开历史面板 | `showHistory` |
| `api.closeHistory()` | 关闭历史面板 | 隐藏 `#history-panel` |
| `api.openSettings()` | 打开设置面板 | `openSettings` |
| `api.closeSettings()` | 关闭设置面板 | 隐藏 `#settings-panel` |
| `api.openCG()` | 打开 CG 鉴赏 | `openCGGallery` |
| `api.closeCG()` | 关闭 CG 鉴赏 | 移除 `.cg-gallery, .cg-slideshow` |
| `api.playCG(images)` | 播放 CG 幻灯片 | `startCGSlideshow(images)` |

### 存读档

| 调用 | 说明 | 委托的引擎函数 |
| --- | --- | --- |
| `api.save(slot?)` | 存档 | `saveGame` |
| `api.load(slot?)` | 读档 | `loadGame` |
| `api.quickSave()` | 快速存档 | `quickSaveGame`（**预留 no-op**） |
| `api.quickLoad()` | 快速读档 | `quickLoadGame`（**预留 no-op**） |

### 流程

| 调用 | 说明 | 委托的引擎函数 |
| --- | --- | --- |
| `api.startGame()` | 开始游戏 | `startGame` |
| `api.backToTitle()` | 回到标题屏 | `showTitle({ menu: defaultTitleMenu() })`（`defaultTitleMenu` **未定义，为预留 no-op**） |
| `api.quit()` | 退出游戏 | `quitGame` |

### 数据读取（只读）

| 调用 | 返回 | 说明 |
| --- | --- | --- |
| `api.getHistory()` | `array` | 对话历史 `gameState.history` |
| `api.getCGList()` | `object` | CG 解锁列表 `cgList` |
| `api.getVariables()` | `object` | 变量 `variables` |
| `api.getSwitches()` | `object` | 开关 `switchesState` |
| `api.getConfig()` | `object` | 配置 `config` |

## 事件总线

`api.events` 是 `ThemeEventBus` 实例，提供 `on(event, cb)` / `off(event, cb)` / `emit(event, ...)`。引擎→主题的事件已对 Lua 回调做安全包装（捕获异常并返回 `0`，避免 `null` 触发 wasmoon 编组异常）。

当前引擎向主题**唯一发出的事件**是：

| 事件 | 参数 | 触发时机 |
| --- | --- | --- |
| `onDialog` | `(text, name)` | 每次执行 `say` 指令时（`script.ts` 中 `themeApi.events.emit('onDialog', ins.text, ins.name)`）。 |

```lua
api.events.on('onDialog', function(text, name)
  print('[lua-theme]', name, 'says:', text)
end)
```

> 预留事件名（契约，暂未 emit）：`onChoice` / `onHistoryChanged` 等。主题可提前订阅，未来引擎补发时自动生效。

## Lua 的加载与执行流程

`theme.ts` 的执行流程如下：

::: steps
1. **预取组件**：`loadTheme` 把每个组件的 `html` / `lua` / `js` 预取到 `componentCache[comp]`（lua 存源码字符串；js 经 Blob 动态 `import` 取 `init`）。
2. **挂载**：引擎调用 `mountThemeComponent(comp, slot)`：把 `html` 注入 `slot.innerHTML`、执行声明式 `bindActions(slot)`，并把组件逻辑执行一次（去重）。
3. **执行逻辑**：`runLogic(comp, slot)`：若存在 `c.lua` 则 `runLua(c.lua, { api: themeApi, root: slot, comp })`（fire-and-forget，异常仅 `console.error`）；否则若存在 `c.jsInit` 函数则调用 `c.jsInit(themeApi, slot, { comp })`。
4. **对接对白节点**：组件为 `dialog` 时，额外把 `S.nameTag` / `messageBox` / `nextIndicator` 重指到主题 DOM 节点，使引擎对白直接写入主题结构。
:::

## 编写主题 Lua

组件 `dialog.lua` 示例：订阅对白事件，并在说话人名字出现时高亮名字标签。

```lua
-- dialog.lua：纯展示逻辑，仅操作本组件 DOM 与订阅事件
local nameTag = root:querySelector('.name-tag')

api.events.on('onDialog', function(text, name)
  if nameTag then
    nameTag.textContent = name or ''
  end
  print('[lua-theme] onDialog:', name, '->', text)
end)

print('[lua-theme] dialog.lua loaded OK')
```

编写要点：

- 用 `root:querySelector(...)` 获取组件内节点；
- 通过 `api.events.on(...)` 订阅引擎事件；
- **不直接调用** `api.showCharacter()` 之类的业务函数——主题只负责界面反馈；
- Lua 语法为 Lua 5.x（wasmoon），支持 `local`、函数、表等标准特性。

## 完整示例：自定义历史高亮

下面示例演示在 `onDialog` 中累计当前说话人的字数，并在历史面板打开时打印统计——展示「只读数据 + 事件」的组合用法：

```lua
-- controlbar.lua
local stats = { lines = 0, chars = 0 }

api.events.on('onDialog', function(text, name)
  stats.lines = stats.lines + 1
  stats.chars = stats.chars + #(text or '')
end)

api.control('history')   -- 等效于点击「历史」按钮，打开历史面板

print('[lua-theme] dialog lines so far:', stats.lines)
```

> [!TIP]
> 想在对白出现时给对话框加动效？在 `onDialog` 里用 `root:querySelector('.dialog-box')` 增删 CSS 类即可，无需改动引擎。

## 设计边界与预留契约

为保持接口稳定，部分 `api` 方法在引擎当前版本中尚未实现对应函数，调用时为**安全 no-op**（通过 `w('x')?.()` 可选调用，不会抛错）。文档撰写与主题开发时请将其视为「预留契约」：

- `api.setAuto(on)` / `api.quickSave()` / `api.quickLoad()`：依赖 `toggleAutoMode` / `quickSaveGame` / `quickLoadGame`，当前未挂载到 `window`，无实际操作。
- `api.backToTitle()`：依赖 `defaultTitleMenu()`，当前未定义，无实际操作。

其余方法均已接通引擎实现，可正常调用。

## 故障排查

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `glue.wasm` 404 | 发布构建未拷贝 wasm | 确认 `copy-static` 已把 `node_modules/wasmoon/dist/glue.wasm` 拷到 `dist/engine/`。 |
| 主题 Lua 无反应 | 组件名/文件扩展名不匹配 | 确认 `components/<comp>.lua` 与 `theme.json` 的 `components` 键一致。 |
| Lua 抛错仅 `console.error` | 运行时异常被 fire-and-forget 吞掉 | 在 `.lua` 中加 `print` 调试；异常不会中断引擎。 |
| JS 主题正常但 Lua 不执行 | wasm 加载失败降级 | 控制台会有告警；JS 主题不受影响，可临时用 `jsInit` 替代。 |

## 后续步骤

- 主题结构总览：[主题系统](./theme.md)
- 完整配置项：[配置文件](./config.md)
- 引擎全部 API：[API 文档](../api/overview.md)
