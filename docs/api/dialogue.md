---
title: 对话系统 API
description: dialogue.ts 管理对话框、打字机、说话人标签与静态文字层。本页为函数索引。
---

# 对话系统（dialogue）

`dialogue.ts` 管理对话框、打字机效果、说话人标签与静态文字层。下面列出其全部函数，逐一点击查看详细说明。

## 对白与打字机

| 函数 | 说明 |
| --- | --- |
| [showSayLine](./dialogue/showSayLine) | 显示对白（打字机 + 语音 + 说话动画）。 |
| [finishSayLine](./dialogue/finishSayLine) | 推入历史并点亮推进指示器。 |

## 说话人

| 函数 | 说明 |
| --- | --- |
| [updateNameTag](./dialogue/updateNameTag) | 设置或隐藏说话人标签。 |

## 对话框显隐

| 函数 | 说明 |
| --- | --- |
| [showDialogBox](./dialogue/showDialogBox) | 显示对话框。 |
| [hideDialogBox](./dialogue/hideDialogBox) | 隐藏对话框。 |
| [toggleDialogBox](./dialogue/toggleDialogBox) | 切换显隐。 |

## 静态文字

| 函数 | 说明 |
| --- | --- |
| [showStaticText](./dialogue/showStaticText) | 静态文字层（支持定位/样式/入场动画）。 |
| [clearStaticText](./dialogue/clearStaticText) | 清空静态文字层。 |

## 分层立绘解析

| 函数 | 说明 |
| --- | --- |
| [resolveLayer](./dialogue/resolveLayer) | 分层立绘资源解析（状态名优先，回退 default）。 |
