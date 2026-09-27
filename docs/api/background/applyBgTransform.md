---
title: applyBgTransform
description: 对背景层应用 translate 变换（叠加镜头）。
---

# applyBgTransform

::: tip 语法
```ts
function applyBgTransform(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`applyBgTransform` 对 `#background` 与 `#background2` 应用 `translate(x, y)`，与镜头变换叠加。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 镜头变换由 `core.applyCamera()` 统一作用于 `.world` 容器（`translate + scale + rotate`），背景平移在此之上附加。
- 背景平移状态变化后调用本函数生效。

## 示例

```js
applyBgTransform()
```

## 另请参阅

- [engineMoveBg](./engineMoveBg)
