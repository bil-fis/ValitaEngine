---
title: playBgMovie
description: 在 #bg-video 上播放背景视频，支持循环与淡入。
---

# playBgMovie

::: tip 语法
```ts
function playBgMovie(url: string, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`playBgMovie` 在 `#bg-video` 上播放背景视频。`options` 支持 `loop` / `volume` / `time`（淡入）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 视频 URL。 |
| `options.loop` | `boolean` | 循环播放。 |
| `options.volume` | `number` | 音量（0–1）。 |
| `options.time` | `number` | 淡入时长 (ms)。 |

## 返回值

无返回值 (`void`)。

## 注解

- 背景视频位于背景层，其上仍可叠加立绘与对话。
- 与 `stopBgMovie` 成对使用。

## 示例

```js
playBgMovie('bg.mp4', { loop: true, volume: 0.5 })
```

## 另请参阅

- [stopBgMovie](./stopBgMovie)
