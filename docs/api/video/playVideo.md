---
title: playVideo
description: 播放视频，支持原生 <video> 与 OGV.js 软解码，为阻塞型指令。
---

# playVideo

::: tip 语法
```ts
function playVideo(option: object, onComplete?: () => void): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`playVideo` 播放视频。`option` 支持 `url` / `volume` / `loop` / `muted` / `skip`（默认可点击跳过）。`.ogv` 走 `playOGV`，否则用原生 `<video>`（`#video-overlay`）。播放结束 / 出错 / 点击跳过均触发 `onComplete` 回调继续脚本。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `option.url` | `string` | 视频 URL（`.ogv` 软解码，否则原生）。 |
| `option.volume` | `number` | 音量（0–1）。 |
| `option.loop` | `boolean` | 循环。 |
| `option.muted` | `boolean` | 静音。 |
| `option.skip` | `boolean` | 可点击跳过（默认 `true`）。 |
| `onComplete` | `function` | 结束/跳过/出错回调。 |

## 返回值

无返回值 (`void`)。

## 注解

> [!IMPORTANT]
> `playVideo` 在脚本中是**阻塞型指令**：未点击跳过且未结束时，脚本不会继续。`onComplete` 必须调用 `doNext()` 以推进。

- OGV 为可选依赖，仅 `.ogv` 需要；原生 `.mp4`/`.webm` 优先走浏览器原生播放。

## 示例

```js
playVideo({ url: 'op.mp4', volume: 0.8 }, () => doNext())
```

## 另请参阅

- [engineStopVideo](./engineStopVideo)
