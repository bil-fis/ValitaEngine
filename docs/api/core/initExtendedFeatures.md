---
title: initExtendedFeatures
description: 初始化屏幕层、HUD 层，并应用当前镜头与背景变换。
---

# initExtendedFeatures

::: tip 语法
```ts
function initExtendedFeatures(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`initExtendedFeatures` 构建 `#screen-layer` 与 `#hud-layer`，并应用当前镜头（`camera`）与背景（`bg`）变换状态，供特效与自定义页面使用。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 屏幕层用于全屏滤镜/特效叠加，HUD 层用于始终置顶的界面元素（如章节标题、自定义控件）。
- 镜头变换由 `applyCamera()` 统一作用于 `.world` 容器（`translate + scale + rotate`）。

## 示例

```js
initExtendedFeatures()
```
