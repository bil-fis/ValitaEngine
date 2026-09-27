---
title: toggleSkipMode
description: 切换跳过模式，快进未读对白。
---

# toggleSkipMode

::: tip 语法
```ts
function toggleSkipMode(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`toggleSkipMode` 切换 `gameState.isSkip`。开启后引擎自动快速推进对白，直到遇到未读内容或阻塞指令（如选项、视频）。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 跳过模式仅快进已读文本；遇到分支/视频等阻塞点会停止，避免跳过关键交互。
- 可由控制栏「跳过」按钮或 Tyrano 兼容按键触发。

## 示例

```js
toggleSkipMode()
```

## 另请参阅

- [doNext](./doNext)
- [handleControlButton](./handleControlButton)
