---
title: shakeCharacter
description: 运行时生成 keyframes 抖动立绘。
---

# shakeCharacter

::: tip 语法
```ts
function shakeCharacter(name: string, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`shakeCharacter` 运行时生成 `@keyframes` 并应用到立绘容器，实现自定义抖动。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名。 |
| `options.direction` | `string` | 抖动方向 `x` / `y`。 |
| `options.count` | `number` | 抖动次数。 |
| `options.swing` | `number` | 抖动幅度 (px)。 |
| `options.time` | `number` | 时长 (ms)。 |

## 返回值

无返回值 (`void`)。

## 注解

- 抖动通过动态注入 `<style>` 实现，结束自动清理。
- 与 `animateCharacter` 的预设动画互补，适合参数化抖动。

## 示例

```js
shakeCharacter('alice', { direction: 'x', count: 3, swing: 8, time: 300 })
```

## 另请参阅

- [engineShakeChar](./engineShakeChar)
- [animateCharacter](./animateCharacter)
