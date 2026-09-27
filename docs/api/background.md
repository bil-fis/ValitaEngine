---
title: 背景系统 API
description: background.ts 管理背景图片、双缓冲切换、背景视频与镜头移动。本页为函数索引。
---

# 背景系统（background）

`background.ts` 管理背景图片、双缓冲切换、背景视频与镜头移动。下面列出其全部函数，逐一点击查看详细说明。

## 背景图片

| 函数 | 说明 |
| --- | --- |
| [loadBackground](./background/loadBackground) | 加载背景到 `#background`（淡入）。 |
| [loadNextBackground](./background/loadNextBackground) | 预热到 `#background2`（双缓冲）。 |
| [switchBackgroundImage](./background/switchBackgroundImage) | 交换两层 src，无缝过渡。 |

> 双缓冲用于无闪烁平滑过渡：先 `loadNextBackground` 预热，再 `switchBackgroundImage` 切换。

## 背景视频

| 函数 | 说明 |
| --- | --- |
| [playBgMovie](./background/playBgMovie) | 播放背景视频（循环/淡入）。 |
| [stopBgMovie](./background/stopBgMovie) | 停止/淡出背景视频。 |

## 镜头与平移

| 函数 | 说明 |
| --- | --- |
| [engineMoveBg](./background/engineMoveBg) | 平移背景。 |
| [engineLensMoveBg](./background/engineLensMoveBg) | 镜头模式平移背景。 |
| [engineBgMovable](./background/engineBgMovable) | 切换背景是否可拖动。 |
| [applyBgTransform](./background/applyBgTransform) | 应用背景 `translate` 变换。 |

> 镜头变换由 `applyCamera()` 统一作用于 `.world`（`translate + scale + rotate`），背景平移在此基础上附加。
