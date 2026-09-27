---
title: petalEffect
description: 特效画布回调：飘落花瓣粒子。
---

# petalEffect

::: tip 语法
```ts
function petalEffect(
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

`petalEffect` 在特效层绘制飘落花瓣粒子；`initPetalParticles(w, h)` 负责初始化粒子池。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `ctx` | `CanvasRenderingContext2D` | 特效画布上下文。 |
| `w` | `number` | 画布宽。 |
| `h` | `number` | 画布高。 |
| `time` | `number` | 时间（动画相位）。 |
| `options` | `object` | 可选参数（数量、速度、颜色等）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 通过 `effect('petal', {})` 指令触发。
- 粒子池由 `initPetalParticles` 初始化，切换场景时重新生成。

## 示例

```js
// 剧本中
effect petal
```

## 另请参阅

- [snowEffect](./snowEffect)
