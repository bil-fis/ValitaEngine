---
title: 视频系统 API
description: video.ts 管理视频播放，支持原生 <video> 与 OGV.js 软解码。本页为函数索引。
---

# 视频系统（video）

`video.ts` 管理视频播放，支持原生 `<video>` 与 OGV.js 软解码（用于不支持原生编解码的浏览器）。下面列出其全部函数。

## 函数

| 函数 | 说明 |
| --- | --- |
| [playVideo](./video/playVideo) | 播放视频（阻塞型指令，支持跳过与回调）。 |
| [engineStopVideo](./video/engineStopVideo) | 停止视频并移除覆盖层。 |

## OGV 软解码

`ensureOgv()`（内部）与 `playOGV(url, option, finish)`（内部）使用 ogv.js 软解码：

- `OGV_BASE = 'ogv/'`，`OGV_LOADER_BASE = 'ogv'`；开发模式由 `vite.config.js` 的 `dev-serve` 中间件从 `node_modules/ogv/dist` 提供，生产模式由 `copy-static` 拷贝到 `dist/ogv`。
- wasmoon 的 `glue.wasm` 与 ogv 的 wasm 均为独立资源，随引擎分发。

> OGV 为可选依赖；仅当剧本使用 `.ogv` 视频时才需要。原生 `.mp4` / `.webm` 优先走浏览器原生播放。
