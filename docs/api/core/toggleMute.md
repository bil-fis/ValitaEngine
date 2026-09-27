---
title: toggleMute
description: 切换全局静音状态，统一作用于 BGM/语音/音效。
---

# toggleMute

::: tip 语法
```ts
function toggleMute(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#示例)

## 摘要

`toggleMute` 切换 `gameState.isMuted`，对 `currentBgm`、`currentVoice` 与 `sndAudios` 统一设置 `muted` 属性。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 静音是全局开关；新播放的音频也会读取该状态。
- 该函数在音频模块语义下使用，详见 [音频系统](../../api/audio)。

## 示例

```js
toggleMute()
```

## 另请参阅

- [playBgm](./playBgm)
- [playVoice](./playVoice)
