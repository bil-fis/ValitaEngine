---
title: stopBgMovie
description: 停止或淡出背景视频。
---

# stopBgMovie

::: tip 语法
```ts
function stopBgMovie(options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`stopBgMovie` 停止背景视频；`options` 控制淡出时长。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `options.fadeout` | `number` | 淡出时长 (ms)。 |
| `options.time` | `number` | 时长（同 `fadeout`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 淡出结束后移除视频元素，避免占用资源。

## 示例

```js
stopBgMovie({ fadeout: 500 })
```

## 另请参阅

- [playBgMovie](./playBgMovie)
