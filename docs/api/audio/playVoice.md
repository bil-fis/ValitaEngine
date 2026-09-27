---
title: playVoice
description: 播放语音（单例），复用 voicePrefix。
---

# playVoice

::: tip 语法
```ts
function playVoice(url: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`playVoice` 播放语音（单例 `S.currentVoice`，复用 `voicePrefix`）。`showSayLine` 在显示对白时自动调用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 语音 URL。 |

## 返回值

无返回值 (`void`)。

## 注解

- 复用单例，避免多条语音叠加。
- 受静音状态影响；首次交互前通过 `utils.unlockAudio()` 解锁。

## 示例

```js
playVoice('a_01.ogg')
```

## 另请参阅

- [stopVoice](./stopVoice)
- [replayVoice](./replayVoice)
- [showSayLine](../dialogue/showSayLine)
