---
title: loadTyranoPluginMacros
description: 加载 Tyrano 插件宏 others/plugin/<name>/init.ks。
---

# loadTyranoPluginMacros

::: tip 语法
```ts
function loadTyranoPluginMacros(name: string): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadTyranoPluginMacros` 读取指定 Tyrano 插件的 `init.ks`，并调用 `KSConverter.registerMacros` 注册宏，使其可在 `.ks` 剧本中作为指令使用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 插件名。 |

## 返回值

返回 `Promise<void>`，宏注册完成后 resolve。

## 注解

- 这是 Tyrano 兼容层的一部分，便于复用既有 Tyrano 插件生态。
- 宏注册后作为指令处理器参与脚本解释执行。

## 示例

```js
await loadTyranoPluginMacros('myPlugin')
```

## 另请参阅

- [registerInstructionHandler](./registerInstructionHandler)
