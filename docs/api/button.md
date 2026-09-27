---
title: 按钮与 UI 层 API
description: button.ts 管理 UI 按钮、图片层与 glink 图文按钮，以及菜单按钮显隐。本页为函数索引。
---

# 按钮与 UI 层（button）

`button.ts` 管理 UI 按钮、图片层与 glink（图文按钮），以及菜单按钮的显隐。下面按类别列出其全部函数，逐一点击查看详细说明。

## 图层

| 函数 | 说明 |
| --- | --- |
| [getOrCreateLayer](./button/getOrCreateLayer) | 创建/获取 UI 层（ui/fix/image），带偏移。 |
| [getOrCreateImageLayer](./button/getOrCreateImageLayer) | 按层名取得/创建图片层。 |
| [appendToLayer](./button/appendToLayer) | 把按钮加入 ui/fix 层并恢复指针事件。 |

## 图片层

| 函数 | 说明 |
| --- | --- |
| [showEngineImage](./button/showEngineImage) | 显示图片层（坐标/可见性）。 |
| [freeEngineImage](./button/freeEngineImage) | 清理指定图片层。 |

## 按钮创建

| 函数 | 说明 |
| --- | --- |
| [createButton](./button/createButton) | 图片按钮（常态/悬停/按下/激活图）。 |
| [createGlinkButton](./button/createGlinkButton) | 图文按钮（文字居中于图形）。 |
| [sizeButtonToGraphics](./button/sizeButtonToGraphics) | 内部：按图形尺寸对齐按钮盒。 |
| [handleButtonAction](./button/handleButtonAction) | 按钮动作分发（存读档/标题/跳过/跳标签）。 |

## 显隐与清理

| 函数 | 说明 |
| --- | --- |
| [clearUiButtons](./button/clearUiButtons) | 清空 ui/fix 层按钮。 |
| [showMenuButton](./button/showMenuButton) | 显示控制栏。 |
| [hideMenuButton](./button/hideMenuButton) | 隐藏控制栏。 |
| [clearFix](./button/clearFix) | 移除所有固定按钮。 |
| [startKeyconfig](./button/startKeyconfig) | 开启键盘输入。 |
| [stopKeyconfig](./button/stopKeyconfig) | 关闭键盘输入。 |
