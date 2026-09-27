---
title: stopVoice
description: 停止当前语音播放。
---

# stopVoice

::: tip 语法
```ts
function stopVoice(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`stopVoice` 停止当前语音播放。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 切换对白或快进时通常自动调用，避免语音残留。

## 示例

```js
stopVoice()
```

## 另请参阅

- [playVoice](./playVoice)
