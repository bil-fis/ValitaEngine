---
title: removeSndAudio
description: 从音效列表清理指定音频元素。
---

# removeSndAudio

::: tip 语法
```ts
function removeSndAudio(audio: HTMLAudioElement): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`removeSndAudio` 在音效播放结束或停止时，从 `sndAudios` 移除对应引用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `audio` | `HTMLAudioElement` | 音效元素。 |

## 返回值

无返回值 (`void`)。

## 注解

- 内部维护列表长度，避免内存泄漏。
- 一般无需业务代码直接调用。

## 示例

```js
removeSndAudio(audioEl)
```

## 另请参阅

- [playSnd](./playSnd)
- [stopSnd](./stopSnd)
