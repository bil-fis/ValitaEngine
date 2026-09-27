---
title: showHistory
description: 打开对话历史面板，支持语音重播。
---

# showHistory

::: tip 语法
```ts
function showHistory(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showHistory` 从 `gameState.history` 渲染历史列表（使用主题 `.history-list` 或内置条目），每条支持「重播语音」按钮。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 历史条目在每次 `showSayLine` 时追加。
- 面板中的语音按钮调用 `replayVoice` 重播对应语句。

## 示例

```js
showHistory()
```

## 另请参阅

- [rewindToHistory](./rewindToHistory)
- [replayVoice](./replayVoice)
