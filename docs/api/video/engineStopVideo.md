---
title: engineStopVideo
description: 停止原生视频与 OGV 播放器，移除覆盖层。
---

# engineStopVideo

::: tip 语法
```ts
function engineStopVideo(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`engineStopVideo` 停止原生视频与 OGV 播放器，移除 `#video-overlay`。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 在视频结束或脚本提前退出时调用，清理播放器与 DOM。
- 与 `playVideo` 成对使用。

## 示例

```js
engineStopVideo()
```

## 另请参阅

- [playVideo](./playVideo)
