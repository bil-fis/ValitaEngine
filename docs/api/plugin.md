---
title: 插件系统 API
description: Valita 允许通过插件扩展剧本指令与运行时行为。本页说明插件机制与 registerInstructionHandler。
---

# 插件系统（plugin）

Valita 允许通过插件扩展剧本指令与运行时行为。插件是普通的 JavaScript 脚本，由 `engine.config.json` 的 `plugins` 列表在引擎初始化后顺序加载。下面说明插件机制与核心 API。

## 插件加载

`core.initPlugins()` 按 `engine.config.json` 的 `plugins` 数组，用 `<script>` 标签依次注入插件脚本，全部 `onload` 后 `Promise` resolve。典型配置：

```json
"plugins": [
  "plugins/ksConverter.js",
  "plugins/tyranoCompat.js"
]
```

插件脚本中暴露的全局（如 `KSConverter`）在 `initPlugins()` 完成后才可用，因此用户脚本应在 `initPlugins().then(...)` 之后调用（引擎 `window.onload` 已为此编排）。

## 注册自定义指令

| 函数 | 说明 |
| --- | --- |
| [registerInstructionHandler](./plugin/registerInstructionHandler) | 注册自定义剧本指令处理器（插件系统核心）。 |

执行顺序：指令解释器 `executeInstruction` 先解析动态引用，再检查 `pluginHandlers[ins.type]`（**优先于内置 switch**），最后按 `ins.type` 分派到内置实现。因此插件可覆盖或扩展任意指令类型。

```js
// 在插件脚本或用户脚本中
registerInstructionHandler('myCmd', function (ins) {
  console.log('自定义指令:', ins.options)
})
```

随后剧本中即可使用：

```js
defineScript('game', [ { type: 'myCmd', options: { foo: 1 } } ])
```

## 内置插件

| 插件 | 作用 |
| --- | --- |
| `plugins/ksConverter.js` | 提供 `KSConverter`，把 `.ks` 文本转换为 Valita 指令数组（`toInstructions` / `registerMacros`）。 |
| `plugins/tyranoCompat.js` | TyranoScript 兼容层，注册 Tyrano 风格配置/按键/宏加载函数（见 [Tyrano 兼容](../guide/tyrano.md)）。 |

## 编写插件示例

插件就是一段在全局暴露函数的脚本：

```js
// my-plugin.js
window.myHelper = function () {
  console.log('hello from plugin')
}

// 注册一条新指令
registerInstructionHandler('flash', function (ins) {
  // 自定义逻辑，可调用任意已挂载的引擎全局函数
  effect('flash', ins.options)
})
```

在 `engine.config.json` 的 `plugins` 中加入 `"plugins/my-plugin.js"` 即可启用。

> 插件可用的引擎能力均为挂到 `window` 的全局函数（见 [API 总览](../api/overview.md)）。
