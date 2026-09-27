---
title: safePlay
description: 安全 play()，失败回退静音或排队待解锁。
---

# safePlay

::: tip 语法
```ts
function safePlay(el: HTMLAudioElement, mutedFallback?: boolean): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`safePlay` 安全 `play()`：失败回退静音或把音频推入 `pendingAudios` 待首次交互解锁。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `el` | `HTMLAudioElement` | 音频元素。 |
| `mutedFallback` | `boolean` | 是否静音回退。 |

## 返回值

无返回值 (`void`)。

## 注解

- 绕过浏览器自动播放限制：未交互时播放会被拒，此时排队等待 `unlockAudio`。

## 示例

```js
safePlay(voiceEl)
```

## 另请参阅

- [unlockAudio](./unlockAudio)
