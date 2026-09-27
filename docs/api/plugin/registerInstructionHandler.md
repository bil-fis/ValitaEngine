---
title: registerInstructionHandler
description: 注册自定义剧本指令处理器，优先级高于内置实现（插件系统核心）。
---

# registerInstructionHandler

::: tip 语法
```ts
function registerInstructionHandler(type: string, handler: (ins: object) => void): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`registerInstructionHandler` 注册自定义剧本指令处理器：`pluginHandlers[type] = handler`。`handler` 接收整条指令对象 `ins`。执行顺序上，插件处理器**优先于内置 switch**。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `type` | `string` | 指令类型名，对应指令对象的 `type` 字段。 |
| `handler` | `(ins) => void` | 指令处理函数，接收整条指令对象。 |

## 返回值

无返回值 (`void`)。

## 注解

> [!IMPORTANT]
> 指令解释器 `executeInstruction` 先解析动态引用，再检查 `pluginHandlers[ins.type]`（优先于内置 switch），最后按 `ins.type` 分派到内置实现。因此插件可覆盖或扩展任意指令类型。

## 示例

```js
// 在插件脚本或用户脚本中
registerInstructionHandler('myCmd', function (ins) {
  console.log('自定义指令:', ins.options)
})

// 覆盖内置 flash 行为
registerInstructionHandler('flash', function (ins) {
  effect('flash', ins.options)
})
```

随后剧本中即可使用：

```js
defineScript('game', [
  { type: 'myCmd', options: { foo: 1 } },
])
```

## 另请参阅

- [initPlugins](../core/initPlugins)
- [defineScript](../context/defineScript)
