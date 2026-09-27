---
title: quitGame
description: 退出游戏（预留，当前未实现）。
---

# quitGame

::: tip 语法
```ts
function quitGame(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`quitGame` 退出游戏。当前为占位实现，预留给宿主（如 Electron）调用以关闭窗口。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

> [!WARNING]
> 该函数当前未实现实际退出逻辑。在 Electron 等宿主中，可重写本函数调用 `window.close()` 或宿主 API。

## 示例

```js
quitGame()
```

## 另请参阅

- [showTitle](./showTitle)
