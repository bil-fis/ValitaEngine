---
title: engineMoveBg
description: 平移背景，并记录状态后应用变换。
---

# engineMoveBg

::: tip 语法
```ts
function engineMoveBg(option: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineMoveBg` 更新 `engineBgMovableState.x/y` 并对 `#background` / `#background2` 应用 `translate`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `option.x` | `number` | X 平移量。 |
| `option.y` | `number` | Y 平移量。 |

## 返回值

无返回值 (`void`)。

## 注解

- 平移叠加在镜头变换（`applyCamera`）之上，作用于背景层自身。
- 实际变换由 `applyBgTransform` 应用。

## 示例

```js
engineMoveBg({ x: 50, y: 0 })
```

## 另请参阅

- [applyBgTransform](./applyBgTransform)
- [engineBgMovable](./engineBgMovable)
