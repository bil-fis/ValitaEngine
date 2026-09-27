---
title: playSnd
description: 播放音效（多声道），支持声道、循环、音量与淡入。
---

# playSnd

::: tip 语法
```ts
function playSnd(url: string, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`playSnd` 播放音效。`options` 支持 `buf`（声道）、`loop`、`volume`、`fadein`、`time`；非 loop 音效推入 `sndAudios` 便于统一管理。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 音效 URL。 |
| `options.buf` | `number` | 声道号（多声道同时播放）。 |
| `options.loop` | `boolean` | 循环。 |
| `options.volume` | `number` | 音量（0–1）。 |
| `options.fadein` | `number` | 淡入时长。 |
| `options.time` | `number` | 时长（同 `fadein`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 非循环音效播放后推入 `sndAudios`，由 `stopSe` / `stopSnd` / `removeSndAudio` 管理。
- 同一 `buf` 再次播放会替换该声道。

## 示例

```js
playSnd('click.ogg', { buf: 1, volume: 0.6 })
```

## 另请参阅

- [stopSe](./stopSe)
- [stopSnd](./stopSnd)
- [removeSndAudio](./removeSndAudio)
