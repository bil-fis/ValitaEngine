---
title: toggleAutoMode
description: 切换自动模式（当前为预留空操作）。
---

# toggleAutoMode

::: tip 语法
```ts
function toggleAutoMode(on?: boolean): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`toggleAutoMode` 切换自动模式。当前引擎未将其挂载到 `window`，调用时为安全空操作，作为主题/插件的预留契约保留。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `on` | `boolean` | 目标状态，可选。省略时切换当前状态。 |

## 返回值

无返回值 (`void`)。

## 注解

> [!WARNING]
> 该函数当前为占位实现（no-op）。如果主题或插件依赖自动播放行为，请通过 `gameState` 自行实现。

## 示例

```js
toggleAutoMode(true)
```
