---
title: finishSayLine
description: 把当前对白推入历史并点亮推进指示器。
---

# finishSayLine

::: tip 语法
```ts
function finishSayLine(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`finishSayLine` 把当前 `{ name, text, voice, instruction, scene: captureScene() }` 推入 `gameState.history`，并点亮 `▼` 推进指示器。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 历史条目包含场景快照，供 `rewindToHistory` 回看。
- 由 `showSayLine` 在打字结束后自动调用。

## 示例

```js
finishSayLine()
```

## 另请参阅

- [showSayLine](./showSayLine)
- [rewindToHistory](../core/rewindToHistory)
