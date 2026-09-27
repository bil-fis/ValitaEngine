---
title: toggleControlBar
description: 显隐默认控制栏。
---

# toggleControlBar

::: tip 语法
```ts
function toggleControlBar(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`toggleControlBar` 切换 `.control-bar` 的显示状态，用于全屏欣赏或自定义界面时隐藏默认控制栏。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 隐藏后用户仍可通过键盘快捷键（如 Ctrl 快进）操作，仅移除可视控件。
- 配合自定义主题可实现「沉浸模式」。

## 示例

```js
toggleControlBar()
```
