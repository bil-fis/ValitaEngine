---
title: engineMoveChar
description: 移动立绘，支持预设位置、绝对坐标与缓动。
---

# engineMoveChar

::: tip 语法
```ts
function engineMoveChar(name: string, option?: object): void | Promise
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineMoveChar` 移动立绘。`option` 支持预设 `position`、绝对 `x/y`、缩放坐标 `left/top`，以及 `time + effect` 缓动；`wait = true` 返回 Promise。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `option.position` | `string` | 预设位置（`left`/`right`/`center`/`auto`）。 |
| `option.x` / `y` | `number` | 绝对坐标。 |
| `option.left` / `top` | `number` | 按设计分辨率缩放坐标。 |
| `option.time` | `number` | 缓动时长 (ms)。 |
| `option.effect` | `string` | 缓动函数名（取自 `Easing`）。 |
| `option.wait` | `boolean` | 等待完成（返回 Promise）。 |

## 返回值

`void`；`wait = true` 时返回 `Promise`。

## 注解

- 缓动由 `moveCharWithEasing` 实现（rAF 逐帧插值）。

## 示例

```js
// 缓动移动到右侧并阻塞
await engineMoveChar('alice', { position: 'right', time: 500, effect: 'easeOut' })
```

## 另请参阅

- [moveCharWithEasing](./moveCharWithEasing)
- [applyCharTransform](./applyCharTransform)
