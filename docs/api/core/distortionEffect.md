---
title: distortionEffect
description: 特效画布回调：在特效层绘制波纹扭曲效果。
---

# distortionEffect

::: tip 语法
```ts
function distortionEffect(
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

`distortionEffect` 在特效层绘制波纹扭曲效果，由剧本 `effect` 指令或主题在特效层调用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ctx` | `CanvasRenderingContext2D` | 特效画布上下文。 |
| `w` | `number` | 画布宽。 |
| `h` | `number` | 画布高。 |
| `time` | `number` | 时间（动画相位）。 |
| `options` | `object` | 可选参数（幅度、频率等）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 通过 `effect('distortion', {})` 指令触发。

## 示例

```js
// 剧本中
effect distortion
```

## 另请参阅

- [glitchEffect](./glitchEffect)
- [oldTVEffect](./oldTVEffect)
