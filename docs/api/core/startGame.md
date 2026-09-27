---
title: startGame
description: 从标题屏进入剧本，启动脚本执行。
---

# startGame

::: tip 语法
```ts
function startGame(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`startGame` 移除标题屏、显示对话与控制栏、停止音频、清除打字机定时器，并调用 `executeNext()` 启动剧本。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 标题屏「开始游戏」按钮通常调用本函数。
- 调用前确保所有资源（主题、字体、脚本）已就绪。

## 示例

```js
startGame()
```

## 另请参阅

- [showTitle](./showTitle)
- [goScript](./goScript)
