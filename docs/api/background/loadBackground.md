---
title: loadBackground
description: 加载背景到 #background，先置透明再淡入，避免闪白。
---

# loadBackground

::: tip 语法
```ts
function loadBackground(url: string, method?: string, time?: number): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadBackground` 加载背景图到 `#background`：先 `opacity:0`，半时后换 `src` 再淡入。`method` 名保留备用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 背景图 URL。 |
| `method` | `string` | 过渡方式名（预留，如 `'fadeIn'`）。 |
| `time` | `number` | 淡入时长 (ms)，默认 `1000`。 |

## 返回值

无返回值 (`void`)。

## 注解

- 先透明后换图的策略避免换图瞬间闪白。
- 如需无闪烁平滑过渡，推荐配合 `loadNextBackground` + `switchBackgroundImage`。

## 示例

```js
loadBackground('bg.jpg')
loadBackground('bg2.jpg', 'fadeIn', 800)
```

## 另请参阅

- [loadNextBackground](./loadNextBackground)
- [switchBackgroundImage](./switchBackgroundImage)
