---
title: moveCharWithEasing
description: 用 requestAnimationFrame 缓动移动立绘。
---

# moveCharWithEasing

::: tip 语法
```ts
function moveCharWithEasing(name: string, option: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`moveCharWithEasing` 用 `requestAnimationFrame` 逐帧插值 `left/top/width/height`，缓动函数取自 `Easing[effect]`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `option` | `object` | `left`/`top`/`width`/`height` 与目标 `effect`/`time`。 |

## 返回值

无返回值 (`void`)。

## 注解

- 是 `engineMoveChar` 的底层实现，一般不直接调用。
- 缓动函数需在 `Easing` 映射中存在（如 `linear`/`easeIn`/`easeOut`）。

## 示例

```js
moveCharWithEasing('alice', { left: 200, top: 100, time: 500, effect: 'easeOut' })
```

## 另请参阅

- [engineMoveChar](./engineMoveChar)
