---
title: fitStage
description: 按窗口尺寸等比缩放并居中舞台（letterbox 模式）。
---

# fitStage

::: tip 语法
```ts
function fitStage(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`fitStage` 以 `min(窗口宽 / 设计宽, 窗口高 / 设计高)` 计算缩放比，将整个舞台 `scale` 后居中，四周留白颜色由 `--vt-letterbox` 控制。所有坐标基于设计分辨率自动换算。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 设计宽高来自 `cfg`（由 `initConfig` 解析）。
- 留白颜色可通过 CSS 变量 `--vt-letterbox` 在主题中覆盖（例如纯黑或指定色）。
- 窗口 resize 时会自动调用本函数，无需手动监听。

## 示例

```js
fitStage()
```
