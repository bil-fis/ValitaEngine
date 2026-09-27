---
title: replayVoice
description: 重播当前语音，供历史面板「重播语音」按钮使用。
---

# replayVoice

::: tip 语法
```ts
function replayVoice(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`replayVoice` 重播 `S.currentVoiceUrl`（历史面板「重播语音」按钮调用）。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 仅在有当前语音 URL 时有效。
- 历史回看面板的每条均可触发本函数。

## 示例

```js
replayVoice()
```

## 另请参阅

- [playVoice](./playVoice)
- [showHistory](../core/showHistory)
