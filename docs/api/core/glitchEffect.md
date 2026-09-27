---
title: glitchEffect
description: 特效画布回调：在特效层绘制 RGB 错位故障效果。
---

# glitchEffect

::: tip 语法
```ts
function glitchEffect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  options?: object
): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`glitchEffect` 在特效画布上绘制 RGB 错位故障效果，由剧本 `effect` 指令或主题在特效层调用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ctx` | `CanvasRenderingContext2D` | 特效画布上下文。 |
| `w` | `number` | 画布宽。 |
| `h` | `number` | 画布高。 |
| `time` | `number` | 时间（用于动画相位）。 |
| `options` | `object` | 可选参数（强度、频率等）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 通过 `effect('glitch', {})` 指令触发。
- 属于特效引擎回调族，与 `distortionEffect` / `oldTVEffect` 同族。

## 示例

```js
// 剧本中
effect glitch
```

## 另请参阅

- [distortionEffect](./distortionEffect)
- [oldTVEffect](./oldTVEffect)
