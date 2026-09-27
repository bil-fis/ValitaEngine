---
title: startCGSlideshow
description: 以点击翻页方式播放 CG 幻灯片。
---

# startCGSlideshow

::: tip 语法
```ts
function startCGSlideshow(images: string[]): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`startCGSlideshow` 以点击翻页方式逐张展示 CG 图片，用于鉴赏模式。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `images` | `string[]` | CG 图片 URL 数组。 |

## 返回值

无返回值 (`void`)。

## 注解

- 点击覆盖层翻到下一张，最后一张点击后退出幻灯片。
- 通常由 `openCGGallery` 点击已解锁 CG 触发。

## 示例

```js
startCGSlideshow(['cg1.jpg', 'cg2.jpg'])
```

## 另请参阅

- [openCGGallery](./openCGGallery)
- [unlockCG](./unlockCG)
